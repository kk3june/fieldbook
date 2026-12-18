-- 병의원과 사업자등록번호. pipeline이 심평원·근로복지공단 데이터를 매칭해 채운다.
create extension if not exists pg_trgm with schema extensions;

-- 검색용 키: 영문 소문자·숫자·한글만 남긴다. 띄어쓰기·괄호·기호와 상관없이 찾기 위해서다.
create function public.search_key(value text) returns text
language sql immutable parallel safe
as $$ select lower(regexp_replace(coalesce(value, ''), '[^0-9A-Za-z가-힣]', '', 'g')) $$;

create table public.hospitals (
  hira_id text primary key,            -- 심평원 암호화요양기호
  name text not null,
  kind text not null,                  -- 종별: 의원, 병원, 상급종합 ...
  depts text not null default '',      -- 진료과목
  specialist_depts text not null default '',
  bizno text check (bizno ~ '^[0-9]{10}$'),
  match_method text,                   -- 이름+우편번호, 도로명주소+이름일부, 이름+시군구
  sido text not null,
  sggu text not null,
  address text not null,
  phone text,
  opened_on date,
  kcomwel_name text,                   -- 번호를 가져온 근로복지공단 사업장명
  search_name text generated always as (public.search_key(name)) stored,
  search_text text generated always as (public.search_key(name || address)) stored
);

create index hospitals_search_text_trgm on public.hospitals using gin (search_text extensions.gin_trgm_ops);
create index hospitals_region on public.hospitals (sido, sggu);

-- 누구나 읽을 수 있고, 쓰기는 pipeline(서비스 키)만 한다.
alter table public.hospitals enable row level security;
create policy "hospitals are public" on public.hospitals for select using (true);

-- 검색: 낱말마다 기관명이나 주소에 있어야 한다.
-- 순서: 기관명 일치 → 기관명이 첫 낱말로 시작 → 기관명에 모든 낱말 포함 → 주소로만 일치, 같은 순위는 짧은 이름 먼저.
create function public.search_hospitals(
  q text,
  region_sido text default null,
  region_sggu text default null,
  max_rows int default 30
)
returns table (
  hira_id text, name text, kind text, depts text, specialist_depts text, bizno text, match_method text,
  sido text, sggu text, address text, phone text, total bigint
)
language sql stable
set search_path = ''
as $$
  with tok as (
    select array_agg(k) as keys, string_agg(k, '') as whole
    from (select public.search_key(t) as k from regexp_split_to_table(coalesce(q, ''), '\s+') as t) s
    where k <> ''
  ),
  hits as (
    select h.*,
      case
        when h.search_name = tok.whole then 0
        when h.search_name like tok.keys[1] || '%' then 1
        when (select bool_and(h.search_name like '%' || k || '%') from unnest(tok.keys) k) then 2
        else 3
      end as rank
    from public.hospitals h, tok
    where length(tok.whole) >= 2
      and (region_sido is null or h.sido = region_sido)
      and (region_sggu is null or h.sggu = region_sggu)
      and h.search_text like all (select '%' || k || '%' from unnest(tok.keys) k)
  )
  select hira_id, name, kind, depts, specialist_depts, bizno, match_method, sido, sggu, address, phone,
         count(*) over () as total
  from hits
  order by rank, length(name), name
  limit max_rows
$$;

grant execute on function public.search_hospitals(text, text, text, int) to anon, authenticated;
