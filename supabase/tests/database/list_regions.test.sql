-- 시도·시군구 목록 list_regions (pgTAP)
begin;
select plan(3);

delete from public.hospitals;
insert into public.hospitals (hira_id, name, kind, sido, sggu, address) values
  ('a', '가의원', '의원', '서울', '강남구', '서울 강남구'),
  ('b', '나의원', '의원', '서울', '강남구', '서울 강남구'),
  ('c', '다의원', '의원', '서울', '종로구', '서울 종로구'),
  ('d', '라의원', '의원', '경기', '성남분당구', '경기 성남시 분당구');

select results_eq(
  $$select sido, sggu, hospitals::int from public.list_regions()$$,
  $$values ('경기', '성남분당구', 1), ('서울', '강남구', 2), ('서울', '종로구', 1)$$,
  '시도·시군구별 기관 수를 가나다순으로 돌려준다');
select ok(has_function_privilege('anon', 'public.list_regions()', 'execute'), '누구나 부를 수 있다');
select is((select count(*)::int from public.list_regions() where sido = '서울'), 2, '서울의 시군구는 둘');

select * from finish();
rollback;
