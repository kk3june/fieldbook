import { connection } from "next/server";
import { listRegions } from "@/lib/search.server";

export async function GET() {
  await connection(); // 빌드 때 미리 만들지 않고 요청 때 DB에서 읽는다
  return Response.json(await listRegions(), {
    headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
