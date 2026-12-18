import { afterEach, expect, test, vi } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";

afterEach(() => vi.unstubAllEnvs());

test("검색 엔진은 화면을 보고 API는 보지 않는다", () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://fieldbook.co.kr");
  expect(robots()).toEqual({
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: [
      "https://fieldbook.co.kr/sitemap.xml",
      "https://fieldbook.co.kr/hospital/sitemap/0.xml",
      "https://fieldbook.co.kr/hospital/sitemap/1.xml",
    ],
  });
});

test("사이트맵에는 공개 화면만", () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://fieldbook.co.kr");
  expect(sitemap().map((e) => e.url)).toEqual([
    "https://fieldbook.co.kr/",
    "https://fieldbook.co.kr/about",
    "https://fieldbook.co.kr/privacy",
    "https://fieldbook.co.kr/terms",
  ]);
});
