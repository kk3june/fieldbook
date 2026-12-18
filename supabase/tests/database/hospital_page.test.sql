-- 병의원별 페이지: 짧은 ID(page_id), hospital_page, hospital_page_ids (pgTAP)
begin;
select plan(14);

delete from public.hospital_status;
delete from public.hospitals;

insert into public.hospitals (hira_id, name, kind, depts, bizno, match_method, sido, sggu, address, phone) values
  ('h1', '연세내과의원', '의원', '내과', '1234567891', '이름+우편번호', '서울', '강남구', '서울특별시 강남구 테헤란로 152', '02-1'),
  ('h2', '연세내과의원', '의원', '내과', '2234567890', '이름+우편번호', '서울', '강남구', '서울특별시 강남구 역삼로 1', '02-2'),
  ('h3', '연세내과의원', '의원', '내과', null, '', '서울', '강남구', '서울특별시 강남구 논현로 1', '02-3'),
  ('h4', '연세내과의원', '의원', '내과', '3234567899', '이름+우편번호', '부산', '해운대구', '부산광역시 해운대구 센텀로 1', '051-1');
insert into public.hospital_status (hira_id, status, closed_on, mng_nos, matched_by)
values ('h2', 'closed', '2026-11-30', '{m1}', '이름+도로명주소');

-- 짧은 ID는 심평원 기관 코드에서 계산한다. 다시 적재해도 같은 값이 나온다
select is((select page_id from public.hospitals where hira_id = 'h1'), '33112ee14e', 'page_id는 기관 코드 sha256 앞 10자리');
delete from public.hospitals where hira_id = 'h1';
insert into public.hospitals (hira_id, name, kind, depts, bizno, match_method, sido, sggu, address, phone)
values ('h1', '연세내과의원', '의원', '내과', '1234567891', '이름+우편번호', '서울', '강남구', '서울특별시 강남구 테헤란로 152', '02-1');
select is((select page_id from public.hospitals where hira_id = 'h1'), '33112ee14e', '다시 넣어도 page_id가 같다');
select has_index('public', 'hospitals', 'hospitals_page_id_key', 'page_id는 고유 인덱스가 있다');

-- hospital_page: 한 곳과 영업상태
select is((select name from public.hospital_page('33112ee14e')), '연세내과의원', 'page_id로 기관을 찾는다');
select is((select bizno from public.hospital_page('33112ee14e')), '1234567891', '사업자번호를 돌려준다');
select is((select status from public.hospital_page('f998fe06af')), 'closed', '영업상태를 함께 돌려준다');
select is((select closed_on from public.hospital_page('f998fe06af')), '2026-11-30'::date, '폐업일을 함께 돌려준다');
select is((select count(*)::int from public.hospital_page('0000000000')), 0, '없는 ID는 행이 없다');

-- 같은 시군구의 같은 이름 병의원(자기 자신과 다른 시군구는 빼고, 주소순)
select is(
  (select jsonb_path_query_array(same_name, '$[*].address') from public.hospital_page('33112ee14e')),
  '["서울특별시 강남구 논현로 1", "서울특별시 강남구 역삼로 1"]'::jsonb,
  '같은 시군구의 같은 이름 병의원을 주소순으로 돌려준다');
select ok(
  (select same_name -> 0 ? 'page_id' and same_name -> 0 ? 'bizno' from public.hospital_page('33112ee14e')),
  '같은 이름 병의원에는 page_id와 사업자번호가 있다');

-- hospital_page_ids: 사이트맵용. 번호가 있는 곳만, page_id 순으로 나눠 가져온다
select is(cardinality(public.hospital_page_ids(0, 100)), 3, '번호가 있는 곳만 돌려준다');
select is(
  public.hospital_page_ids(1, 1),
  (select array_agg(page_id) from (select page_id from public.hospitals where bizno is not null order by page_id offset 1 limit 1) t),
  'page_id 순으로 나눠 배열 하나로 돌려준다(API 1,000행 제한을 피한다)');

select ok(has_function_privilege('anon', 'public.hospital_page(text)', 'execute'), '누구나 hospital_page를 부를 수 있다');
select ok(has_function_privilege('anon', 'public.hospital_page_ids(int, int)', 'execute'), '누구나 hospital_page_ids를 부를 수 있다');

select * from finish();
rollback;
