begin;
select plan(14);

delete from public.products;
delete from public.drug_prices;

insert into public.products (item_seq, name, company, company_key, otc, status, ingredients, edi_codes,
                             base_name, strength, strength_unit, strength_sort, ee_key, search_source) values
  ('A10', '뉴스타틴알정10밀리그램(로수바스타틴칼슘)', '삼진제약(주)', '삼진제약', '전문', '정상', '{로수바스타틴칼슘}', '{647803940}',
   '뉴스타틴알정', '10', 'mg', '{10}', 'full', '뉴스타틴알정10밀리그램 로수바스타틴칼슘 삼진제약'),
  ('A2', '뉴스타틴알정2.5밀리그램(로수바스타틴칼슘)', '삼진제약(주)', '삼진제약', '전문', '정상', '{로수바스타틴칼슘}', '{647805560}',
   '뉴스타틴알정', '2.5', 'mg', '{2.5}', 'short', '뉴스타틴알정2.5밀리그램 로수바스타틴칼슘 삼진제약'),
  ('A5', '뉴스타틴알정5밀리그램(로수바스타틴칼슘)', '삼진제약(주)', '삼진제약', '전문', '정상', '{로수바스타틴칼슘}', '{647803950}',
   '뉴스타틴알정', '5', 'mg', '{5}', 'full', '뉴스타틴알정5밀리그램 로수바스타틴칼슘 삼진제약'),
  ('B10', '대웅로수바스타틴정10밀리그램', '(주)대웅제약', '대웅제약', '전문', '정상', '{로수바스타틴칼슘}', '{111111111}',
   '대웅로수바스타틴정', '10', 'mg', '{10}', 'x', '대웅로수바스타틴정10밀리그램 로수바스타틴칼슘 대웅제약'),
  ('C1', '로수바정', '가나제약(주)', '가나제약', '일반', '정상', '{로수바스타틴칼슘}', '{}',
   '로수바정', null, null, '{}', 'y', '로수바정 로수바스타틴칼슘 가나제약'),
  ('D1', '뉴스타틴알정40밀리그램(로수바스타틴칼슘)', '삼진제약(주)', '삼진제약', '전문', '취하', '{로수바스타틴칼슘}', '{}',
   '뉴스타틴알정', '40', 'mg', '{40}', 'full', '뉴스타틴알정40밀리그램 로수바스타틴칼슘 삼진제약'),
  ('E1', '숨긴로수바스타틴정', '가나제약(주)', '가나제약', '전문', '정상', '{로수바스타틴칼슘}', '{}',
   '숨긴로수바스타틴정', null, null, '{}', 'z', '숨긴로수바스타틴정 로수바스타틴칼슘 가나제약');

insert into public.drug_prices (edi_code, ingredient_code, item_name, company, pay_type, max_price, unit) values
  ('647803940', '454001ATB', '뉴스타틴알정10', '삼진제약(주)', '급여', 585, '정'),
  ('647805560', '454003ATB', '뉴스타틴알정2.5', '삼진제약(주)', '급여', 217, '정'),
  ('647803950', '454004ATB', '뉴스타틴알정5', '삼진제약(주)', '급여', 318, '정'),
  ('111111111', '454001ATB', '대웅로수바스타틴정10', '(주)대웅제약', '비급여', null, '정');

insert into private.product_publication (item_seq, hidden, reason) values ('E1', true, '테스트');

set local role anon;

select is((select count(*) from public.search_products('뉴스타틴알')), 1::bigint, '같은 제약사·같은 이름의 함량은 한 줄로 묶는다');
select is((select jsonb_path_query_array(items, '$[*].strength') from public.search_products('뉴스타틴알')),
          '["2.5", "5", "10"]'::jsonb, '함량은 숫자 순서다');
select is((select items->0->>'maxPrice' from public.search_products('뉴스타틴알')), '217', '함량별 상한가를 담는다');
select is((select items->0->>'priceUnit' from public.search_products('뉴스타틴알')), '정', '상한가 단위를 담는다');
select is((select ee_differs from public.search_products('뉴스타틴알')), '{2.5}'::text[], '효능효과가 다른 함량을 알린다');
select is((select ee_differs from public.search_products('대웅로수바스타틴')), '{}'::text[], '함량이 하나면 다른 효능효과가 없다');

select is(array(select base_name from public.search_products('로수바')),
          array['로수바정', '대웅로수바스타틴정', '뉴스타틴알정'], '제품명이 검색어로 시작 → 제품명에 포함 → 성분만 일치 순서다');
select is((select total from public.search_products('로수바') limit 1), 3::bigint, '전체 제품 수(묶음 기준)');
select is((select total_items from public.search_products('로수바') limit 1), 5::bigint, '전체 함량별 품목 수');
select is(array(select base_name from public.search_products('로수바', otc_filter => '일반')), array['로수바정'], '전문·일반으로 거른다');
select is(array(select base_name from public.search_products('로수바', pay_filter => '비급여')),
          array['로수바정', '대웅로수바스타틴정'], '비급여는 급여가 아닌 것(보험코드 없음 포함)이다');
select is((select count(*) from public.search_products('숨긴로수바스타틴')), 0::bigint, '숨긴 제품은 나오지 않는다');
select is((select count(*) from public.search_products('로')), 0::bigint, '검색어가 2글자보다 짧으면 결과가 없다');
select is((select count(*) from public.search_products('삼진 뉴스타틴')), 1::bigint, '제약사와 제품명을 함께 찾는다');

select * from finish();
rollback;
