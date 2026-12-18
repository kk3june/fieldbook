import { searchHospitals } from "@/lib/search.server";

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 50);
  if (q.replace(/\s/g, "").length < 2) {
    return Response.json({ error: "검색어를 2글자 이상 입력하세요." }, { status: 400 });
  }
  const page = Math.max(1, Math.floor(Number(p.get("page")) || 1));
  const result = await searchHospitals({ q, sido: p.get("sido") || null, sggu: p.get("sggu") || null, page });
  return Response.json(result, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
