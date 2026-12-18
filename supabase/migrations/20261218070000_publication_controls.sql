-- 원천과 분리한 보정·공개 제외 기록. 전체 재적재 후에도 유지한다.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.hospital_publication (
  hira_id text primary key,
  hidden boolean not null default false,
  hide_status boolean not null default false,
  bizno_reviewed boolean not null default false,
  bizno text check (bizno ~ '^[0-9]{10}$'),
  reason text not null check (length(trim(reason)) > 0),
  reviewed_at timestamptz not null default now()
);
alter table private.hospital_publication enable row level security;

-- 모든 공개 응답은 이 뷰를 쓴다. 불확실한 매칭 번호는 공개하지 않는다.
create view private.published_hospitals as
select h.hira_id, h.page_id, h.name, h.kind, h.depts, h.specialist_depts,
       case when p.bizno_reviewed then p.bizno
            when h.match_method = '이름+우편번호' then h.bizno end as bizno,
       case when p.bizno_reviewed then '운영자 확인' else h.match_method end as match_method,
       h.sido, h.sggu, h.address, h.phone, h.search_name, h.search_text,
       case when not coalesce(p.hide_status, false) then s.status end as status,
       case when not coalesce(p.hide_status, false) then s.closed_on end as closed_on,
       case when not coalesce(p.hide_status, false) then s.suspended_from end as suspended_from,
       case when not coalesce(p.hide_status, false) then s.suspended_to end as suspended_to
from public.hospitals h
left join public.hospital_status s on s.hira_id = h.hira_id
left join private.hospital_publication p on p.hira_id = h.hira_id
where not coalesce(p.hidden, false);

-- 원본 직접 조회로 비공개 번호/상태/기관이 다시 노출되지 않도록 RPC만 연다.
revoke select on public.hospitals, public.hospital_status, public.medical_licenses from public, anon, authenticated;
drop policy "hospitals are public" on public.hospitals;
drop policy "hospital status is public" on public.hospital_status;
drop policy "medical licenses are public" on public.medical_licenses;

create or replace function public.hospital_page(p_page_id text)
returns table (
  page_id text, name text, kind text, depts text, bizno text, match_method text,
  sido text, sggu text, address text, phone text,
  status text, closed_on date, suspended_from date, suspended_to date,
  same_name jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select h.page_id, h.name, h.kind, h.depts, h.bizno, h.match_method, h.sido, h.sggu, h.address, h.phone,
         h.status, h.closed_on, h.suspended_from, h.suspended_to,
         coalesce((
           select jsonb_agg(jsonb_build_object('page_id', o.page_id, 'address', o.address, 'bizno', o.bizno) order by o.address)
           from private.published_hospitals o
           where o.name = h.name and o.sido = h.sido and o.sggu = h.sggu and o.hira_id <> h.hira_id
         ), '[]'::jsonb)
  from private.published_hospitals h
  where h.page_id = p_page_id
$$;

-- 사이트맵: 사업자번호가 있는 곳만 page_id 순으로 나눠 가져온다.
-- API는 한 번에 1,000행까지만 돌려주므로 행 대신 배열 하나로 돌려준다
create or replace function public.hospital_page_ids(p_offset int, p_limit int)
returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(page_id order by page_id), '{}')
  from (select h.page_id from private.published_hospitals h where h.bizno is not null order by h.page_id offset p_offset limit p_limit) t
$$;

grant execute on function public.hospital_page(text) to anon, authenticated;
grant execute on function public.hospital_page_ids(int, int) to anon, authenticated;


create or replace function public.search_hospitals(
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
language plpgsql stable security definer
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
             h.address, h.phone, h.search_name, h.status, h.closed_on, h.suspended_from, h.suspended_to,
             (select array_agg(k order by i) from unnest($1) with ordinality as u(k, i)
               where h.search_name like '%%' || k || '%%') as name_keys
      from private.published_hospitals h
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
           r.address, r.phone, r.status, r.closed_on, r.suspended_from, r.suspended_to, r.total
    from ranked r
    order by r.rank, r.search_name collate "ko-KR-x-icu", r.sido, r.sggu, r.hira_id
  $q$, likes)
  using keys, region_sido, region_sggu, max_rows, page_offset;
end
$$;

grant execute on function public.search_hospitals(text, text, text, int, int) to anon, authenticated;

-- 검색 화면의 시도·시군구 선택 목록.
create or replace function public.list_regions()
returns table (sido text, sggu text, hospitals bigint)
language sql stable security definer
set search_path = ''
as $$
  select h.sido, h.sggu, count(*) as hospitals
  from private.published_hospitals h
  group by h.sido, h.sggu
  order by h.sido collate "ko-KR-x-icu", h.sggu collate "ko-KR-x-icu"
$$;

grant execute on function public.list_regions() to anon, authenticated;

-- SECURITY DEFINER 함수는 공개할 읽기 RPC만 명시적으로 허용한다.
revoke all on function public.hospital_page(text), public.hospital_page_ids(int, int),
  public.search_hospitals(text, text, text, int, int), public.list_regions() from public;
grant execute on function public.hospital_page(text), public.hospital_page_ids(int, int),
  public.search_hospitals(text, text, text, int, int), public.list_regions() to anon, authenticated;
