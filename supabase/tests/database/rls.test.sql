-- public 스키마의 모든 테이블은 RLS가 켜져 있어야 한다 (pgTAP).
-- 클라우드 프로젝트는 "새 테이블 RLS 자동 켜기"가 켜져 있지만 로컬에는 그 설정이 없어 테스트로 지킨다.
begin;
select plan(2);

select is_empty(
  $$select tablename from pg_tables where schemaname = 'public' and not rowsecurity$$,
  'public 스키마에 RLS가 꺼진 테이블이 없다');

select set_eq(
  $$select tablename::text from pg_tables where schemaname = 'public'$$,
  array['hospitals', 'medical_licenses', 'hospital_status', 'products', 'drug_prices', 'source_loads'],
  'public 테이블 목록이 바뀌면 이 테스트와 RLS 정책을 함께 확인한다');

select * from finish();
rollback;
