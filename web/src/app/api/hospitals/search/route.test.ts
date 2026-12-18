import { beforeEach, describe, expect, test, vi } from "vitest";

const searchHospitals = vi.fn();
vi.mock("@/lib/search.server", () => ({ searchHospitals, PAGE_SIZE: 20 }));

const { GET } = await import("./route");

function get(query: string) {
  return GET(new Request(`http://localhost/api/hospitals/search?${query}`));
}

beforeEach(() => {
  searchHospitals.mockReset();
  searchHospitals.mockResolvedValue({ total: 0, page: 1, pageSize: 20, items: [] });
});

describe("GET /api/hospitals/search", () => {
  test("검색어와 지역, 페이지를 넘긴다", async () => {
    const res = await get("q=연세내과&sido=서울&sggu=강남구&page=3");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(searchHospitals).toHaveBeenCalledWith({ q: "연세내과", sido: "서울", sggu: "강남구", page: 3 });
  });

  test("지역과 페이지가 없으면 전국 첫 페이지", async () => {
    await get("q=연세내과");
    expect(searchHospitals).toHaveBeenCalledWith({ q: "연세내과", sido: null, sggu: null, page: 1 });
  });

  test("두 글자 미만 검색어는 400", async () => {
    const res = await get("q=%20연%20");
    expect(res.status).toBe(400);
    expect(searchHospitals).not.toHaveBeenCalled();
  });

  test("이상한 페이지 번호는 1로 본다", async () => {
    await get("q=연세내과&page=-2");
    expect(searchHospitals).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
    await get("q=연세내과&page=abc");
    expect(searchHospitals).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
  });

  test("검색어는 50자까지만 쓴다", async () => {
    await get(`q=${"가".repeat(80)}`);
    expect(searchHospitals.mock.calls[0][0].q).toHaveLength(50);
  });

  test("결과를 그대로 돌려준다", async () => {
    const result = { total: 1, page: 1, pageSize: 20, items: [{ hiraId: "H1", name: "연세내과의원" }] };
    searchHospitals.mockResolvedValue(result);
    const res = await get("q=연세내과");
    expect(await res.json()).toEqual(result);
  });
});
