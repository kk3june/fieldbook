begin;
select plan(7);

select has_table('public', 'products', '제품 테이블이 있다');
select has_table('public', 'drug_prices', '약가 테이블이 있다');
select has_table('private', 'product_publication', '제품 보정 기록은 private에 있다');

select ok(not has_table_privilege('anon', 'public.products', 'select'), '익명 사용자는 제품 원본을 직접 읽지 못한다');
select ok(not has_table_privilege('anon', 'public.drug_prices', 'select'), '익명 사용자는 약가 원본을 직접 읽지 못한다');
select ok(not has_table_privilege('authenticated', 'public.products', 'select'), '로그인 사용자도 제품 원본을 직접 읽지 못한다');
select ok(not has_schema_privilege('anon', 'private', 'usage'), '익명 사용자는 private 스키마를 쓰지 못한다');

select * from finish();
rollback;
