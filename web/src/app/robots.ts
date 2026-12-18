import type { MetadataRoute } from "next";
import { HOSPITAL_SITEMAP_IDS } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    ...(site && {
      sitemap: [`${site}/sitemap.xml`, ...HOSPITAL_SITEMAP_IDS.map((id) => `${site}/hospital/sitemap/${id}.xml`)],
    }),
  };
}
