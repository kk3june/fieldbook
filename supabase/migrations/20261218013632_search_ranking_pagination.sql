-- 검색 순위를 설명 가능한 규칙으로 바꾸고 페이지 나누기를 더한다.
-- 검색어 낱말 중 기관명에 없는 낱말(예: "강남", "역삼동")은 지역 낱말로 보고 주소에서만 찾는다.
-- 순위: 기관명 = 기관명 낱말 → 기관명이 첫 기관명 낱말로 시작 → 기관명에 포함 → 주소로만 일치.
-- 같은 순위는 괄호·기호를 뺀 이름(search_name)의 가나다순.
-- 검색용 텍스트에 시도·시군구명을 넣는다. 심평원 시군구명(성남분당구)이 주소(성남시 분당구)와 모양이 달라서다.
drop function public.search_hospitals(text, text, text, int);
alter table public.hospitals drop column search_text;
alter table public.hospitals
  add column search_text text generated always as (public.search_key(name || address || sido || sggu)) stored;
create index hospitals_search_text_trgm on public.hospitals using gin (search_text extensions.gin_trgm_ops);

create function public.search_hospitals(
  q text,
  region_sido text default null,
  region_sggu text default null,
  max_rows int default 30,
  page_offset int default 0
)
returns table (
  hira_id text, name text, kind text, depts text, specialist_depts text, bizno text, match_method text,
  sido text, sggu text, address text, phone text, total bigint
)
language sql stable
set search_path = ''
as $$
  with tok as (
    select array_agg(k order by i) as keys, string_agg(k, '' order by i) as whole
    from (
      select public.search_key(t) as k, i
      from regexp_split_to_table(coalesce(q, ''), '\s+') with ordinality as s(t, i)
    ) s
    where k <> ''
  ),
  hits as (
    select h.*,
      (select array_agg(k order by i) from unnest(tok.keys) with ordinality as u(k, i)
        where h.search_name like '%' || k || '%') as name_keys
    from public.hospitals h, tok
    where length(tok.whole) >= 2
      and (region_sido is null or h.sido = region_sido)
      and (region_sggu is null or h.sggu = region_sggu)
      and h.search_text like all (select '%' || k || '%' from unnest(tok.keys) k)
  ),
  ranked as (
    select hits.*,
      case
        when name_keys is null then 3
        when search_name = array_to_string(name_keys, '') then 0
        when search_name like name_keys[1] || '%' then 1
        else 2
      end as rank
    from hits
  )
  select hira_id, name, kind, depts, specialist_depts, bizno, match_method, sido, sggu, address, phone,
         count(*) over () as total
  from ranked
  order by rank, search_name collate "ko-KR-x-icu", sido, sggu, hira_id
  limit max_rows offset page_offset
$$;

grant execute on function public.search_hospitals(text, text, text, int, int) to anon, authenticated;
