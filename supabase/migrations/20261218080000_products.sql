-- 의약품 제품(식약처 허가정보)과 보험코드별 약가(심평원 약가기준정보).
-- 매번 통째로 다시 적재한다. 숨김·보정은 private.product_publication에 따로 둔다.
create table public.products (
  item_seq text primary key,          -- 식약처 품목기준코드
  name text not null,
  name_eng text,
  company text not null,
  company_key text not null,          -- 법인 표기를 뺀 제약사 이름
  otc text,                           -- 전문 | 일반
  status text not null,               -- 정상 | 취하 | 유효기간만료 | ...
  permitted_on date,
  cancelled_on date,
  atc_code text,
  class_no text,                      -- 식약처 분류번호(예: 02180)
  class_name text,
  ingredients text[] not null default '{}',
  ingredients_eng text,
  material text,                      -- 원료약품 및 분량(원문)
  chart text,                         -- 성상
  storage text,
  pack_unit text,
  edi_codes text[] not null default '{}',
  ee_doc text,                        -- 효능효과 원문(XML)
  ud_doc text,                        -- 용법용량 원문(XML)
  changed_on date,
  image_url text
);
create index products_edi_codes on public.products using gin (edi_codes);

create table public.drug_prices (
  edi_code text primary key,          -- 보험코드(9자리)
  ingredient_code text,               -- 심평원 성분코드(9자리)
  item_name text not null,
  company text not null,
  pay_type text not null,             -- 급여 | 비급여 | 임의불가 | ...
  max_price integer,                  -- 상한가(원)
  unit text,
  route text,
  applied_on date
);
create index drug_prices_ingredient on public.drug_prices (left(ingredient_code, 4));

-- 출처·기준일 표시용: 자료별 마지막 적재 시각과 행 수
create table public.source_loads (
  source text primary key,
  loaded_at timestamptz not null default now(),
  rows integer not null
);

create table private.product_publication (
  item_seq text primary key,
  hidden boolean not null default false,
  reason text not null check (length(trim(reason)) > 0),
  reviewed_at timestamptz not null default now()
);

alter table public.products enable row level security;
alter table public.drug_prices enable row level security;
alter table public.source_loads enable row level security;
alter table private.product_publication enable row level security;

-- 공개 조회는 이후 단계에서 공개 정책을 적용한 RPC로만 연다.
revoke all on public.products, public.drug_prices, public.source_loads from public, anon, authenticated;
