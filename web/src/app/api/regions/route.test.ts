import { expect, test, vi } from "vitest";

const listRegions = vi.fn();
vi.mock("@/lib/search.server", () => ({ listRegions }));
vi.mock("next/server", () => ({ connection: async () => {} }));
const { GET } = await import("./route");

test("시도별 시군구 목록을 돌려준다", async () => {
  listRegions.mockResolvedValue({ 서울: ["강남구", "종로구"] });
  const res = await GET();
  expect(await res.json()).toEqual({ 서울: ["강남구", "종로구"] });
});
