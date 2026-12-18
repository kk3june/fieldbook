import { beforeEach, expect, test, vi } from "vitest";

const getHospitalPageIds = vi.fn();
vi.mock("@/lib/search.server", () => ({
  getHospitalPageIds: (offset: number, limit: number) => getHospitalPageIds(offset, limit),
}));

vi.mock("next/server", () => ({ connection: async () => {} }));

const { default: sitemap, generateSitemaps, SITEMAP_SIZE } = await import("./sitemap");

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://fieldbook.co.kr");
  getHospitalPageIds.mockReset();
});

test("병의원 사이트맵은 두 개로 나눈다(한 개에 5만 개까지)", async () => {
  expect(SITEMAP_SIZE).toBeLessThanOrEqual(50000);
  expect(await generateSitemaps()).toEqual([{ id: 0 }, { id: 1 }]);
});

test("각 사이트맵은 자기 몫의 병의원 페이지 주소를 담는다", async () => {
  getHospitalPageIds.mockResolvedValue(["33112ee14e", "f998fe06af"]);
  const entries = await sitemap({ id: Promise.resolve("1") });
  expect(getHospitalPageIds).toHaveBeenCalledWith(SITEMAP_SIZE, SITEMAP_SIZE);
  expect(entries.map((e) => e.url)).toEqual([
    "https://fieldbook.co.kr/hospital/33112ee14e",
    "https://fieldbook.co.kr/hospital/f998fe06af",
  ]);
});
