-- 영업상태(행정안전부 인허가 기록 연결 결과)가 검색 결과에 나오는지 (pgTAP)
begin;
select plan(7);

delete from public.hospitals;
delete from public.hospital_status;

insert into public.hospitals (hira_id, name, kind, sido, sggu, address)
values
  ('h1', '연세내과의원', '의원', '서울', '강남구', '서울특별시 강남구 테헤란로 152'),
  ('h2', '연세내과의원', '의원', '부산', '해운대구', '부산광역시 해운대구 센텀로 1'),
  ('h3', '연세내과의원', '의원', '대구', '수성구', '대구광역시 수성구 달구벌대로 1'),
  ('h4', '연세내과의원', '의원', '광주', '북구', '광주광역시 북구 무등로 1');

insert into public.hospital_status (hira_id, status, closed_on, suspended_from, suspended_to, mng_nos, matched_by)
values
  ('h1', 'open', null, null, null, array['M1'], '이름+도로명주소'),
  ('h2', 'closed', '2026-11-30', null, null, array['M2'], '이름+도로명주소'),
  ('h3', 'suspended', null, '2026-10-14', '2026-12-31', array['M3'], '이름+시군구');

select is((select status from public.search_hospitals('연세내과', '서울')), 'open', '영업 중');
select is((select status from public.search_hospitals('연세내과', '부산')), 'closed', '폐업');
select is((select closed_on from public.search_hospitals('연세내과', '부산')), '2026-11-30'::date, '폐업일');
select is((select status from public.search_hospitals('연세내과', '대구')), 'suspended', '휴업');
select is((select suspended_to from public.search_hospitals('연세내과', '대구')), '2026-12-31'::date, '휴업 끝나는 날');
select is((select status from public.search_hospitals('연세내과', '광주')), null, '연결된 인허가 기록이 없으면 상태를 모른다');

select throws_ok(
  $$insert into public.hospital_status (hira_id, status, mng_nos, matched_by) values ('h9', 'moved', '{}', 'x')$$,
  '23514', null, '상태는 open, suspended, closed만 쓴다');

select * from finish();
rollback;
