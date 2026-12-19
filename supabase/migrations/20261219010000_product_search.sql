-- 제품 검색: 같은 제약사·같은 제품명(함량을 뗀 이름)의 함량을 한 줄로 묶어 돌려준다.
-- 함량 떼기·효능효과 비교 키는 pipeline(fieldbook_pipeline.drug.name)이 만든다.
alter table public.products
  add column base_name text,
  add column strength text,
  add column strength_unit text,
  add column strength_sort numeric[] not null default '{}',
  add column ee_key text,                -- 효능효과 원문 비교 키(번호 매김·띄어쓰기 차이는 같게 본다)
  add column search_source text not null default '',
  add column search_text text generated always as (public.search_key(search_source)) stored;
create index products_search_text_trgm on public.products using gin (search_text extensions.gin_trgm_ops);

-- 공개 대상: 정상 품목 중 운영자가 숨기지 않은 것
create view private.published_products as
select p.*
from public.products p
left join private.product_publication x on x.item_seq = p.item_seq
where p.status = '정상' and not coalesce(x.hidden, false);

create function public.search_products(
  q text,
  otc_filter text default null,   -- 전문 | 일반
  pay_filter text default null,   -- 급여 | 비급여(급여가 아닌 것, 보험코드 없음 포함)
  max_rows int default 20,
  page_offset int default 0
)
returns table (
  company text, base_name text, ingredients text[], otc text, class_name text,
  items jsonb, ee_differs text[], total bigint, total_items bigint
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

  -- 낱말을 값으로 박아야 플래너가 pg_trgm 인덱스를 쓴다(search_hospitals와 같은 방식)
  select string_agg(format('p.search_text like %L', '%' || k || '%'), ' and ') into likes from unnest(keys) k;

  return query execute format($q$
    with hits as (
      select p.item_seq, p.name, p.company, p.company_key, p.base_name, p.strength, p.strength_unit, p.strength_sort,
             p.ingredients, p.otc, p.class_name, p.ee_key, pr.pay_type, pr.max_price, pr.unit as price_unit, pr.edi_code,
             case
               when public.search_key(p.base_name) = $1 then 0
               when public.search_key(p.base_name) like $2 || '%%' then 1
               when public.search_key(p.base_name) like all (select '%%' || k || '%%' from unnest($3) k) then 2
               else 3
             end as rank
      from private.published_products p
      left join lateral (
        select d.pay_type, d.max_price, d.unit, d.edi_code from public.drug_prices d
        where d.edi_code = any(p.edi_codes)
        order by (d.pay_type = '급여') desc, d.edi_code
        limit 1
      ) pr on true
      where %s
        and ($4::text is null or p.otc = $4)
        and ($5::text is null or ($5 = '급여' and pr.pay_type = '급여') or ($5 = '비급여' and coalesce(pr.pay_type, '') <> '급여'))
    ),
    main as (
      select h.company_key, h.base_name, mode() within group (order by h.ee_key) as ee_key
      from hits h group by h.company_key, h.base_name
    ),
    grouped as (
      select min(h.company) as company, h.base_name, min(h.ingredients) as ingredients,
             min(h.otc) as otc, min(h.class_name) as class_name, min(h.rank) as rank,
             jsonb_agg(jsonb_build_object(
               'itemSeq', h.item_seq, 'name', h.name, 'strength', h.strength, 'strengthUnit', h.strength_unit,
               'payType', h.pay_type, 'maxPrice', h.max_price, 'priceUnit', h.price_unit, 'ediCode', h.edi_code
             ) order by h.strength_sort, h.name) as items,
             coalesce(array_agg(h.strength order by h.strength_sort)
                        filter (where h.strength is not null and h.ee_key is distinct from m.ee_key), '{}') as ee_differs,
             count(*) as n
      from hits h join main m using (company_key, base_name)
      group by h.company_key, h.base_name
    )
    select g.company, g.base_name, g.ingredients, g.otc, g.class_name, g.items, g.ee_differs,
           count(*) over () as total, sum(g.n) over ()::bigint as total_items
    from grouped g
    order by g.rank, g.base_name collate "ko-KR-x-icu", g.company
    limit $6 offset $7
  $q$, likes)
  using array_to_string(keys, ''), keys[1], keys, otc_filter, pay_filter, max_rows, page_offset;
end
$$;

revoke all on function public.search_products(text, text, text, int, int) from public;
grant execute on function public.search_products(text, text, text, int, int) to anon, authenticated;
