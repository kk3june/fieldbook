import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ProductGroup } from "@/lib/product";
import { ProductSearch } from "./product-search";

const item = (strength: string, maxPrice: number, ediCode: string) => ({
  itemSeq: `I${strength}`, name: `뉴스타틴알정${strength}밀리그램(로수바스타틴칼슘)`, strength, strengthUnit: "mg",
  payType: "급여", maxPrice, priceUnit: "정", ediCode,
});

const group: ProductGroup = {
  company: "삼진제약(주)", baseName: "뉴스타틴알정", ingredients: ["로수바스타틴칼슘"], otc: "전문", className: "동맥경화용제",
  items: [item("2.5", 217, "647805560"), item("5", 318, "647803950"), item("10", 585, "647803940"), item("20", 677, "647803960")],
  eeDiffers: ["2.5"],
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ total: 41, totalItems: 120, page: 1, pageSize: 20, items: [group] }) }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const calls = () => fetchMock.mock.calls.map((c) => decodeURIComponent(String(c[0])));

async function search(text: string) {
  const user = userEvent.setup();
  render(<ProductSearch />);
  await user.type(screen.getByRole("searchbox", { name: "제품명, 성분명, 제약사" }), text);
  return user;
}

describe("ProductSearch", () => {
  test("두 글자 미만이면 검색하지 않고 안내한다", async () => {
    await search("로");
    expect(screen.getByText(/2글자 이상/)).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 400));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("같은 제품의 함량을 한 줄에 묶고 상한가 범위를 보인다", async () => {
    await search("뉴스타틴알");
    const row = await screen.findByRole("article", { name: "뉴스타틴알정" });
    expect(within(row).getAllByText("2.5 · 5 · 10 · 20mg").length).toBeGreaterThan(0);
    expect(within(row).getAllByText("217~677원/정").length).toBeGreaterThan(0);
    expect(within(row).getAllByText(/삼진제약\(주\)/).length).toBeGreaterThan(0);
    expect(screen.getByText(/제품 41개\(함량별 120개\)/)).toBeInTheDocument();
    expect(calls().at(-1)).toBe("/api/products/search?q=뉴스타틴알&page=1");
  });

  test("펼치면 함량별 급여·상한가·보험코드와 효능효과 차이를 보인다", async () => {
    const user = await search("뉴스타틴알");
    const row = await screen.findByRole("article", { name: "뉴스타틴알정" });
    const toggle = within(row).getByRole("button", { name: "뉴스타틴알정 함량별 보기" });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const table = within(row).getByRole("table");
    const lines = within(table).getAllByRole("row").map((r) => r.textContent);
    expect(lines.slice(1)).toEqual(["2.5mg급여217원647805560", "5mg급여318원647803950", "10mg급여585원647803940", "20mg급여677원647803960"]);
    expect(within(row).getByText(/2.5mg은 효능효과가 다른 함량과 다릅니다/)).toBeInTheDocument();
    expect(within(row).getByText("뉴스타틴알정2.5밀리그램(로수바스타틴칼슘)", { exact: false })).toBeInTheDocument();
  });

  test("전문·일반과 급여로 거른다", async () => {
    const user = await search("뉴스타틴알");
    await screen.findByRole("article", { name: "뉴스타틴알정" });
    await user.selectOptions(screen.getByRole("combobox", { name: "전문·일반" }), "일반");
    await user.selectOptions(screen.getByRole("combobox", { name: "급여" }), "비급여");
    await vi.waitFor(() => expect(calls().at(-1)).toBe("/api/products/search?q=뉴스타틴알&page=1&otc=일반&pay=비급여"));
  });

  test("결과가 없으면 안내한다", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ total: 0, totalItems: 0, page: 1, pageSize: 20, items: [] }) });
    await search("없는제품");
    expect(await screen.findByText(/검색 결과가 없습니다/)).toBeInTheDocument();
  });
});
