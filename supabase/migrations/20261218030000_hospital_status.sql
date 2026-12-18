-- 행정안전부 인허가 기록과, 이를 심평원 병의원에 연결해 정한 영업상태.
create table public.medical_licenses (
  mng_no text primary key,             -- 인허가 관리번호
  source text not null check (source in ('clinics', 'hospitals')),
  name text not null,
  kind text not null default '',
  status text not null check (status in ('open', 'suspended', 'closed', 'moved')),
  status_detail text not null default '',
  licensed_on date,
  closed_on date,
  suspended_from date,
  suspended_to date,
  road_address text not null default '',
  lot_address text not null default '',
  zip text not null default '',
  phone text not null default '',
  updated_at timestamp not null        -- 원본 데이터갱신시점
);
create index medical_licenses_licensed_on on public.medical_licenses (licensed_on);

-- hospitals는 적재 때 통째로 바뀌므로 외래키를 걸지 않는다.
create table public.hospital_status (
  hira_id text primary key,
  status text not null check (status in ('open', 'suspended', 'closed')),
  closed_on date,
  suspended_from date,
  suspended_to date,
  mng_nos text[] not null,
  matched_by text not null,
  linked_at timestamptz not null default now()
);

alter table public.medical_licenses enable row level security;
create policy "medical licenses are public" on public.medical_licenses for select using (true);
alter table public.hospital_status enable row level security;
create policy "hospital status is public" on public.hospital_status for select using (true);

-- 검색 결과에 영업상태를 더한다. 순위 규칙은 이전과 같다.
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
      end as rank,
      count(*) over () as total
    from hits
    order by rank, search_name collate "ko-KR-x-icu", sido, sggu, hira_id
    limit max_rows offset page_offset
  )
  select r.hira_id, r.name, r.kind, r.depts, r.specialist_depts, r.bizno, r.match_method, r.sido, r.sggu,
         r.address, r.phone, s.status, s.closed_on, s.suspended_from, s.suspended_to, r.total
  from ranked r
  left join public.hospital_status s on s.hira_id = r.hira_id
  order by r.rank, r.search_name collate "ko-KR-x-icu", r.sido, r.sggu, r.hira_id
$$;

grant execute on function public.search_hospitals(text, text, text, int, int) to anon, authenticated;
