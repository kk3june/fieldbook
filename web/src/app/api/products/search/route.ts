import { searchProducts } from "@/lib/search.server";

const OTC = ["전문", "일반"];
const PAY = ["급여", "비급여"];

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 50);
  if (q.replace(/\s/g, "").length < 2) {
    return Response.json({ error: "검색어를 2글자 이상 입력하세요." }, { status: 400 });
  }
  const otc = OTC.includes(p.get("otc") ?? "") ? p.get("otc") : null;
  const pay = PAY.includes(p.get("pay") ?? "") ? p.get("pay") : null;
  const page = Math.max(1, Math.floor(Number(p.get("page")) || 1));
  const result = await searchProducts({ q, otc, pay, page });
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
