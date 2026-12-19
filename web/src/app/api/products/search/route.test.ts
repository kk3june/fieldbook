import { beforeEach, describe, expect, test, vi } from "vitest";

const searchProducts = vi.fn();
vi.mock("@/lib/search.server", () => ({ searchProducts }));

const { GET } = await import("./route");

function get(query: string) {
  return GET(new Request(`http://localhost/api/products/search?${query}`));
}

beforeEach(() => {
  searchProducts.mockReset();
  searchProducts.mockResolvedValue({ total: 0, totalItems: 0, page: 1, pageSize: 20, items: [] });
});

describe("GET /api/products/search", () => {
  test("검색어와 필터, 페이지를 넘기고 캐시하지 않는다", async () => {
    const res = await get("q=로수바스타틴&otc=전문&pay=급여&page=2");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(searchProducts).toHaveBeenCalledWith({ q: "로수바스타틴", otc: "전문", pay: "급여", page: 2 });
  });

  test("필터가 없거나 정해진 값이 아니면 전체로 본다", async () => {
    await get("q=로수바스타틴&otc=아무거나&pay=");
    expect(searchProducts).toHaveBeenCalledWith({ q: "로수바스타틴", otc: null, pay: null, page: 1 });
  });

  test("두 글자 미만 검색어는 400", async () => {
    const res = await get("q=%20로%20");
    expect(res.status).toBe(400);
    expect(searchProducts).not.toHaveBeenCalled();
  });
});
