begin;
select plan(22);

delete from public.hospitals;
delete from public.hospital_status;
delete from private.hospital_publication;

insert into public.hospitals (hira_id, name, kind, bizno, match_method, sido, sggu, address) values
  ('h1', '검토의원', '의원', '1234567891', '이름+우편번호', '서울', '강남구', '주소1'),
  ('h2', '검토의원', '의원', '2234567890', '이름+시군구', '서울', '강남구', '주소2'),
  ('h3', '검토의원', '의원', '3234567899', '도로명주소+이름일부', '서울', '강남구', '주소3'),
  ('h4', '제외의원', '의원', '4234567898', '이름+우편번호', '부산', '북구', '주소4'),
  ('h5', '검토의원', '의원', '4234567898', '이름+우편번호', '서울', '강남구', '주소5');
insert into public.hospital_status (hira_id, status, closed_on, mng_nos, matched_by)
values ('h1', 'closed', '2026-11-30', '{}', '이름+도로명주소');
insert into private.hospital_publication (hira_id, hidden, hide_status, bizno_reviewed, bizno, reason) values
  ('h1', false, true, true, '2088201633', '번호 확인, 상태 조사 중'),
  ('h4', true, false, false, null, '공개 제외 요청'),
  ('h5', true, false, false, null, '공개 제외 요청');

set local role anon;
select is((select bizno from public.search_hospitals('검토', max_rows => 10) where hira_id = 'h2'), null, '시군구 매칭 번호는 API에서도 숨긴다');
select is((select bizno from public.hospital_page(left(encode(sha256('h3'::bytea), 'hex'), 10))), null, '도로명 일부 매칭 번호는 상세에서도 숨긴다');
select is(cardinality(public.hospital_page_ids(0, 100)), 1, '사이트맵은 공개 가능한 번호만 포함한다');
select is((select bizno from public.hospital_page('33112ee14e')), '2088201633', '확인된 보정 번호를 제공한다');
select is((select match_method from public.hospital_page('33112ee14e')), '운영자 확인', '보정 번호의 근거를 구별한다');
select is((select status from public.hospital_page('33112ee14e')), null, '조사 중인 상태는 숨긴다');
select is((select closed_on from public.hospital_page('33112ee14e')), null::date, '숨긴 상태의 폐업일도 공개하지 않는다');
select is_empty($$select * from public.search_hospitals('제외')$$, '공개 제외 기관은 검색되지 않는다');
select is_empty($$select * from public.hospital_page(left(encode(sha256('h4'::bytea), 'hex'), 10))$$, '공개 제외 기관은 직접 URL로도 조회되지 않는다');
select is((select jsonb_array_length(same_name) from public.hospital_page('33112ee14e')), 2, '관련 기관 목록도 동일한 공개 정책을 쓴다');
select is((select jsonb_path_query_array(same_name, '$[*].bizno') from public.hospital_page('33112ee14e')), '[null, null]'::jsonb, '관련 목록으로 불확실한 번호가 유출되지 않는다');
select is_empty($$select * from public.list_regions() where sido = '부산'$$, '지역 집계에서도 제외한다');
select throws_ok('select * from public.hospitals', '42501', null, '원천 테이블로 공개 정책을 우회하지 못한다');
select throws_ok('select * from public.hospital_status', '42501', null, '원천 상태를 직접 읽지 못한다');
select throws_ok('select * from private.hospital_publication', '42501', null, '처리 사유를 공개하지 않는다');
reset role;

-- 적재 함수와 같은 삭제/재삽입 후에도 보정과 제외 기록이 남는다.
create temporary table reload as select hira_id, name, kind, bizno, match_method, sido, sggu, address from public.hospitals;
delete from public.hospitals;
insert into public.hospitals (hira_id, name, kind, bizno, match_method, sido, sggu, address) select * from reload;
select is((select bizno from public.search_hospitals('검토') where hira_id = 'h1'), '2088201633', '재적재 후에도 번호 보정이 유지된다');
select is_empty($$select * from public.search_hospitals('제외')$$, '재적재 후에도 제외가 유지된다');
update private.hospital_publication set bizno = null where hira_id = 'h1';
select is((select bizno from public.hospital_page('33112ee14e')), null, '번호만 별도로 비공개 처리할 수 있다');
select is((select count(*)::int from public.search_hospitals('검토')), 3, '번호 공개 보류는 기관 자체를 숨기지 않는다');
set local role authenticated;
select is_empty($$select * from public.search_hospitals('제외')$$, '로그인 역할도 공개 제외를 우회하지 못한다');
select throws_ok('select * from public.hospitals', '42501', null, '로그인 역할도 원천 테이블을 읽지 못한다');
select throws_ok('select * from public.medical_licenses', '42501', null, '원천 인허가 자료로 제외를 우회하지 못한다');
reset role;

select * from finish();
rollback;
