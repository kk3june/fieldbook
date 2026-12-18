import { expect, test } from "@playwright/test";

const hospital = {
  hiraId: "H1", name: "서울대학교병원", kind: "상급종합", depts: "내과, 외과", sido: "서울", sggu: "종로구",
  address: "서울특별시 종로구 대학로 101", phone: "1588-5700", bizno: "2088201633", matchMethod: "이름+우편번호",
  status: "open", closedOn: null, suspendedFrom: null, suspendedTo: null,
};

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/api/regions", (r) => r.fulfill({ json: { 서울: ["강남구", "종로구"] } }));
  await page.route("**/api/hospitals/search?**", (r) => {
    const p = Number(new URL(r.request().url()).searchParams.get("page"));
    r.fulfill({ json: { total: 25, page: p, pageSize: 20, items: [{ ...hospital, hiraId: `H${p}`, name: p === 1 ? hospital.name : "두번째쪽병원" }] } });
  });
});

test("첫 화면이 한국어 문서로 열리고 서비스 이름이 보인다", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/필드북/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  await expect(page.getByRole("link", { name: "필드북" })).toBeVisible();
});

test("검색 → 결과 → 번호 복사 → 펼쳐 보기 → 다음 쪽", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox", { name: "병의원 이름" }).fill("서울대학교병원");
  const card = page.getByRole("article", { name: "서울대학교병원" });
  await expect(card.getByText("208-82-01633")).toBeVisible();
  await card.getByRole("button", { name: "사업자번호 복사" }).click();
  await expect(card.getByText("복사됨")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("2088201633");
  await card.getByRole("button", { name: "서울대학교병원 자세히" }).click();
  await expect(card.getByText("영업 중")).toBeVisible();
  await page.getByRole("button", { name: "다음 쪽" }).click();
  await expect(page.getByRole("article", { name: "두번째쪽병원" })).toBeVisible();
  await expect(page.getByText("2 / 2쪽")).toBeVisible();
});

test("바닥글에서 안내·개인정보처리방침·이용약관으로 간다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "개인정보처리방침" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "개인정보처리방침" })).toBeVisible();
  await expect(page).toHaveTitle("개인정보처리방침 · 필드북");
  await page.getByRole("contentinfo").getByRole("link", { name: "이용약관" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "이용약관" })).toBeVisible();
  await page.getByRole("contentinfo").getByRole("link", { name: "서비스 안내" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "서비스 안내" })).toBeVisible();
});

test("robots.txt는 API만 막는다", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Allow: /");
  expect(body).toContain("Disallow: /api/");
});
