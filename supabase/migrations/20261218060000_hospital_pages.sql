-- 병의원별 페이지(/hospital/page_id).
-- page_id: 심평원 기관 코드(hira_id)의 sha256 앞 10자리. 다시 적재해도 같은 기관은 같은 주소를 가진다.
alter table public.hospitals
  add column page_id text generated always as (left(encode(sha256(hira_id::bytea), 'hex'), 10)) stored;
alter table public.hospitals add constraint hospitals_page_id_key unique (page_id);

-- 한 곳의 정보, 영업상태, 같은 시군구의 같은 이름 병의원
create function public.hospital_page(p_page_id text)
returns table (
  page_id text, name text, kind text, depts text, bizno text, match_method text,
  sido text, sggu text, address text, phone text,
  status text, closed_on date, suspended_from date, suspended_to date,
  same_name jsonb
)
language sql stable
set search_path = ''
as $$
  select h.page_id, h.name, h.kind, h.depts, h.bizno, h.match_method, h.sido, h.sggu, h.address, h.phone,
         s.status, s.closed_on, s.suspended_from, s.suspended_to,
         coalesce((
           select jsonb_agg(jsonb_build_object('page_id', o.page_id, 'address', o.address, 'bizno', o.bizno) order by o.address)
           from public.hospitals o
           where o.name = h.name and o.sido = h.sido and o.sggu = h.sggu and o.hira_id <> h.hira_id
         ), '[]'::jsonb)
  from public.hospitals h
  left join public.hospital_status s on s.hira_id = h.hira_id
  where h.page_id = p_page_id
$$;

-- 사이트맵: 사업자번호가 있는 곳만 page_id 순으로 나눠 가져온다.
-- API는 한 번에 1,000행까지만 돌려주므로 행 대신 배열 하나로 돌려준다
create function public.hospital_page_ids(p_offset int, p_limit int)
returns text[]
language sql stable
set search_path = ''
as $$
  select coalesce(array_agg(page_id order by page_id), '{}')
  from (select h.page_id from public.hospitals h where h.bizno is not null order by h.page_id offset p_offset limit p_limit) t
$$;

grant execute on function public.hospital_page(text) to anon, authenticated;
grant execute on function public.hospital_page_ids(int, int) to anon, authenticated;

-- 검색 결과에도 page_id를 돌려줘 목록에서 페이지로 이어지게 한다
drop function public.search_hospitals(text, text, text, int, int);

create function public.search_hospitals(
  q text,
  region_sido text default null,
  region_sggu text default null,
  max_rows int default 30,
  page_offset int default 0
)
returns table (
  hira_id text, page_id text, name text, kind text, depts text, specialist_depts text, bizno text, match_method text,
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
      select h.hira_id, h.page_id, h.name, h.kind, h.depts, h.specialist_depts, h.bizno, h.match_method, h.sido, h.sggu,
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
    select r.hira_id, r.page_id, r.name, r.kind, r.depts, r.specialist_depts, r.bizno, r.match_method, r.sido, r.sggu,
           r.address, r.phone, s.status, s.closed_on, s.suspended_from, s.suspended_to, r.total
    from ranked r
    left join public.hospital_status s on s.hira_id = r.hira_id
    order by r.rank, r.search_name collate "ko-KR-x-icu", r.sido, r.sggu, r.hira_id
  $q$, likes)
  using keys, region_sido, region_sggu, max_rows, page_offset;
end
$$;

grant execute on function public.search_hospitals(text, text, text, int, int) to anon, authenticated;
