import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { HOSPITAL_SITEMAP_IDS, HOSPITAL_SITEMAP_SIZE } from "@/lib/site";
import { getHospitalPageIds } from "@/lib/search.server";

export const SITEMAP_SIZE = HOSPITAL_SITEMAP_SIZE;

export async function generateSitemaps() {
  return HOSPITAL_SITEMAP_IDS.map((id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  await connection(); // 빌드 때 DB 없이도 되도록 요청 때 만든다(결과는 getHospitalPageIds가 하루 저장)
  const id = Number(await props.id);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const ids = await getHospitalPageIds(id * SITEMAP_SIZE, SITEMAP_SIZE);
  return ids.map((pageId) => ({ url: `${site}/hospital/${pageId}` }));
}
