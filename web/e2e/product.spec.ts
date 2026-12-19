import { expect, test } from "@playwright/test";

const item = (strength: string, maxPrice: number, ediCode: string) => ({
  itemSeq: `I${strength}`, name: `뉴스타틴알정${strength}밀리그램(로수바스타틴칼슘)`, strength, strengthUnit: "mg",
  payType: "급여", maxPrice, priceUnit: "정", ediCode,
});
const group = {
  company: "삼진제약(주)", baseName: "뉴스타틴알정", ingredients: ["로수바스타틴칼슘"], otc: "전문", className: "동맥경화용제",
  items: [item("2.5", 217, "647805560"), item("5", 318, "647803950"), item("10", 585, "647803940"), item("20", 677, "647803960")],
  eeDiffers: ["2.5"],
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/regions", (r) => r.fulfill({ json: {} }));
  await page.route("**/api/products/search?**", (r) => {
    const p = Number(new URL(r.request().url()).searchParams.get("page"));
    r.fulfill({ json: { total: 25, totalItems: 80, page: p, pageSize: 20, items: [p === 1 ? group : { ...group, baseName: "두번째쪽정" }] } });
  });
});

test("위쪽 메뉴로 제품 검색에 가서 찾고, 펼쳐 함량별 상한가를 보고, 다음 쪽으로 간다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "제품 검색" }).click();
  await expect(page).toHaveURL(/\/drug$/);
  await expect(page.getByRole("link", { name: "제품 검색" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("searchbox", { name: "제품명, 성분명, 제약사" }).fill("뉴스타틴알");
  const row = page.getByRole("article", { name: "뉴스타틴알정" });
  await expect(row.getByText("217~677원/정").filter({ visible: true })).toBeVisible();
  await row.getByRole("button", { name: "뉴스타틴알정 함량별 보기" }).click();
  await expect(row.getByRole("row", { name: /2.5mg 급여 217원/ })).toBeVisible();
  await expect(row.getByText(/2.5mg은 효능효과가 다른 함량과 다릅니다/)).toBeVisible();
  await page.getByRole("button", { name: "다음 쪽" }).click();
  await expect(page.getByRole("article", { name: "두번째쪽정" })).toBeVisible();
});

test("제품 검색 화면은 검색 엔진 색인을 막는다", async ({ page }) => {
  await page.goto("/drug");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("PC에서는 제품 하나가 한 줄, 휴대폰에서는 두 줄이다", async ({ page, isMobile }) => {
  await page.goto("/drug");
  await page.getByRole("searchbox", { name: "제품명, 성분명, 제약사" }).fill("뉴스타틴알");
  const button = page.getByRole("button", { name: "뉴스타틴알정 함량별 보기" });
  await expect(button).toBeVisible();
  const height = (await button.boundingBox())!.height;
  if (isMobile) expect(height).toBeGreaterThan(36);
  else expect(height).toBeLessThan(32);
});
