-- 병의원 검색 함수 search_hospitals 테스트 (pgTAP). 실행: supabase test db
begin;
select plan(18);

-- 실제 데이터가 들어 있어도 테스트 기관만 보이게 비운다. 끝에서 rollback하므로 데이터는 남는다
delete from public.hospitals;

insert into public.hospitals (hira_id, name, kind, depts, specialist_depts, bizno, match_method, sido, sggu, address, phone)
values
  ('h1', '연세내과의원',        '의원',   '내과',      '내과', '1234567891', '이름+우편번호',       '서울', '강남구', '서울특별시 강남구 테헤란로 152', '02-1'),
  ('h2', '연세내과의원',        '의원',   '내과',      '',     '2234567890', '이름+우편번호',       '부산', '해운대구', '부산광역시 해운대구 센텀로 1', '051-1'),
  ('h3', '강남연세내과의원',    '의원',   '내과',      '',     null,         '',                    '서울', '서초구', '서울특별시 서초구 강남대로 1', '02-2'),
  ('h4', '(VOM)봄안과의원',     '의원',   '안과',      '안과', '5029264994', '이름+우편번호',       '대구', '동구',   '대구광역시 동구 안심로 58', '053-1'),
  ('h5', '테헤란치과의원',      '치과의원', '치과',    '',     null,         '',                    '서울', '강남구', '서울특별시 강남구 테헤란로 200', '02-3'),
  ('h6', '선릉정형외과의원',    '의원',   '정형외과',  '',     null,         '',                    '서울', '강남구', '서울특별시 강남구 테헤란로 300', '02-4'),
  ('h7', '연세',                '의원',   '내과',      '',     null,         '',                    '서울', '종로구', '서울특별시 종로구 연세로 1', '02-5'),
  ('h8', '가의원',              '의원',   '내과',      '',     null,         '',                    '서울', '강남구', '서울특별시 강남구 도산대로 1 연세내과빌딩', '02-6'),
  ('h9', '유디치과의원',        '치과의원', '치과',    '',     null,         '',                    '경기', '성남분당구', '경기도 성남시 분당구 야탑로 95', '031-1'),
  ('h10', '(의)하나의원',       '의원',   '내과',      '',     null,         '',                    '서울', '강남구', '서울특별시 강남구 테헤란로 400', '02-7');

-- 띄어쓰기·괄호와 상관없이 찾는다
select ok(exists(select 1 from public.search_hospitals('연세 내과') where hira_id = 'h1'), '띄어쓰기가 달라도 찾는다');
select ok(exists(select 1 from public.search_hospitals('vom봄안과') where hira_id = 'h4'), '괄호와 영문 대소문자를 무시한다');
select ok(exists(select 1 from public.search_hospitals('(VOM) 봄안과') where hira_id = 'h4'), '검색어의 괄호도 무시한다');

-- 지역 필터
select set_eq($$select hira_id from public.search_hospitals('연세내과', '부산')$$, array['h2'], '시도로 좁힌다');
select set_eq($$select hira_id from public.search_hospitals('내과', '서울', '강남구')$$, array['h1', 'h8'], '시군구로 좁힌다');

-- 낱말마다 기관명이나 주소에 있어야 한다
select set_eq($$select hira_id from public.search_hospitals('강남 연세')$$, array['h1', 'h3', 'h8'], '여러 낱말은 모두 기관명이나 주소에 있어야 한다');
select set_eq($$select hira_id from public.search_hospitals('테헤란로')$$, array['h1', 'h5', 'h6', 'h10'], '주소로도 찾는다');

-- 심평원 시군구명(성남분당구)은 주소(성남시 분당구)와 모양이 달라도 찾는다
select set_eq($$select hira_id from public.search_hospitals('성남분당구 유디치과')$$, array['h9'], '붙여 쓴 시군구명으로도 찾는다');
select set_eq($$select hira_id from public.search_hospitals('분당 유디치과')$$, array['h9'], '주소의 시군구로도 찾는다');

-- 순서: 기관명 일치 → 기관명 앞부분 → 기관명에 포함 → 주소만 일치
select results_eq(
  $$select hira_id from public.search_hospitals('연세', null, '종로구')$$,
  array['h7'], '기관명이 정확히 같으면 결과에 나온다');
select results_eq(
  $$select hira_id from public.search_hospitals('연세내과의원', '서울')$$,
  array['h1', 'h3'], '기관명이 정확히 같은 곳이 이름에 포함된 곳보다 먼저 나온다');
select results_eq(
  $$select hira_id from public.search_hospitals('테헤란')$$,
  array['h5', 'h6', 'h1', 'h10'], '기관명에 들어 있는 곳이 주소만 맞는 곳보다 먼저 나오고, 같은 순위는 괄호·기호를 뺀 이름의 가나다순이다');

-- 검색어의 지역 낱말은 주소에서 찾고, 순위는 나머지 낱말과 기관명으로 정한다
select results_eq(
  $$select hira_id from public.search_hospitals('강남 연세내과', '서울', '강남구')$$,
  array['h1', 'h8'], '지역 낱말을 빼고 기관명이 맞는 곳이 주소에만 맞는 곳보다 먼저 나온다');

-- 결과 수와 전체 건수
select is((select count(*)::int from public.search_hospitals('의원', max_rows => 2)), 2, '최대 건수만큼만 돌려준다');
select is((select distinct total::int from public.search_hospitals('의원', max_rows => 2)), 9, '전체 건수는 자르기 전 기준이다');

-- 페이지 나누기
select is(
  (select array_agg(hira_id) from public.search_hospitals('의원', max_rows => 2, page_offset => 2)),
  (select (array_agg(hira_id))[3:4] from public.search_hospitals('의원', max_rows => 10)),
  '두 번째 페이지는 전체 순서의 3~4번째다');
select is((select distinct total::int from public.search_hospitals('의원', max_rows => 2, page_offset => 2)), 9, '페이지를 넘겨도 전체 건수는 같다');

-- 너무 짧은 검색어
select is_empty($$select * from public.search_hospitals('연')$$, '두 글자 미만 검색어는 결과가 없다');

select * from finish();
rollback;
