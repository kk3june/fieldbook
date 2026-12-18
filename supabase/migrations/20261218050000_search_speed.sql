-- 검색 속도 개선. 결과와 순위 규칙은 바꾸지 않는다(tests/database/search_hospitals.test.sql).
-- 1) 검색어 낱말을 값으로 박은 쿼리를 실행해 플래너가 pg_trgm 인덱스를 쓸 수 있게 한다.
-- 2) 기관명에 든 낱말(name_keys)을 행마다 한 번만 계산한다.
-- 3) 이 함수에서는 JIT를 끈다(짧은 쿼리에서 컴파일 시간이 실행 시간보다 길다).
drop function public.search_hospitals(text, text, text, int, int);

create function public.search_hospitals(
  q text,
  region_sido text default null,
  region_sggu text default null,
  max_rows int default 30,
  page_offset int default 0
)
returns table (
  hira_id text, name text, kind text, depts text, specialist_depts text, bizno text, match_method text,
  sido text, sggu text, address text, phone text,
  status text, closed_on date, suspended_from date, suspended_to date,
  total bigint
)
language plpgsql stable
set search_path = ''
set jit = off
as $$
declare
  keys text[];
  likes text;
begin
  select array_agg(k order by i) into keys
  from (
    select public.search_key(t) as k, i
    from regexp_split_to_table(coalesce(q, ''), '\s+') with ordinality as s(t, i)
  ) s
  where k <> '';

  if keys is null or length(array_to_string(keys, '')) < 2 then
    return;
  end if;

  select string_agg(format('h.search_text like %L', '%' || k || '%'), ' and ') into likes from unnest(keys) k;

  return query execute format($q$
    with hits as (
      select h.hira_id, h.name, h.kind, h.depts, h.specialist_depts, h.bizno, h.match_method, h.sido, h.sggu,
             h.address, h.phone, h.search_name,
             (select array_agg(k order by i) from unnest($1) with ordinality as u(k, i)
               where h.search_name like '%%' || k || '%%') as name_keys
      from public.hospitals h
      where %s
        and ($2::text is null or h.sido = $2)
        and ($3::text is null or h.sggu = $3)
    ),
    ranked as (
      select hits.*,
        case
          when name_keys is null then 3
          when search_name = array_to_string(name_keys, '') then 0
          when search_name like name_keys[1] || '%%' then 1
          else 2
        end as rank,
        count(*) over () as total
      from hits
      order by rank, search_name collate "ko-KR-x-icu", sido, sggu, hira_id
      limit $4 offset $5
    )
    select r.hira_id, r.name, r.kind, r.depts, r.specialist_depts, r.bizno, r.match_method, r.sido, r.sggu,
           r.address, r.phone, s.status, s.closed_on, s.suspended_from, s.suspended_to, r.total
    from ranked r
    left join public.hospital_status s on s.hira_id = r.hira_id
    order by r.rank, r.search_name collate "ko-KR-x-icu", r.sido, r.sggu, r.hira_id
  $q$, likes)
  using keys, region_sido, region_sggu, max_rows, page_offset;
end
$$;

grant execute on function public.search_hospitals(text, text, text, int, int) to anon, authenticated;
