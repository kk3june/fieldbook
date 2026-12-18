-- 검색 화면의 시도·시군구 선택 목록.
create function public.list_regions()
returns table (sido text, sggu text, hospitals bigint)
language sql stable
set search_path = ''
as $$
  select h.sido, h.sggu, count(*) as hospitals
  from public.hospitals h
  group by h.sido, h.sggu
  order by h.sido collate "ko-KR-x-icu", h.sggu collate "ko-KR-x-icu"
$$;

grant execute on function public.list_regions() to anon, authenticated;
