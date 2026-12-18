import { expect, test } from "@playwright/test";

const hospital = {
  hiraId: "H1", pageId: "33112ee14e", name: "서울대학교병원", kind: "상급종합", depts: "내과, 외과", sido: "서울", sggu: "종로구",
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
  await expect(card.getByText("인허가상 영업")).toBeVisible();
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

test("PC에서는 한 곳이 한 줄이고 열 이름이 있다, 휴대폰에서는 주소가 아랫줄이다", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("searchbox", { name: "병의원 이름" }).fill("서울대학교병원");
  const row = page.getByRole("article", { name: "서울대학교병원" });
  const name = await row.getByText("서울대학교병원", { exact: true }).boundingBox();
  const address = await row.getByText("서울특별시 종로구 대학로 101").boundingBox();
  const bizno = await row.getByText("208-82-01633").boundingBox();
  const mid = (b: { y: number; height: number } | null) => b!.y + b!.height / 2;
  if (info.project.name === "desktop") {
    await expect(page.getByText("사업자번호", { exact: true })).toBeVisible();
    expect(Math.abs(mid(address) - mid(name))).toBeLessThan(4);
    expect(Math.abs(mid(bizno) - mid(name))).toBeLessThan(4);
    const search = await page.getByRole("searchbox", { name: "병의원 이름" }).boundingBox();
    const sido = await page.getByRole("combobox", { name: "시도" }).boundingBox();
    expect(Math.abs(mid(sido) - mid(search))).toBeLessThan(4);
  } else {
    await expect(page.getByText("사업자번호", { exact: true })).toBeHidden();
    expect(address!.y).toBeGreaterThan(name!.y + name!.height - 1);
  }
});

test("PC에서 자주 묻는 질문은 검색창과 같은 폭으로 두 단, 휴대폰은 한 단", async ({ page }, info) => {
  await page.goto("/");
  const form = await page.getByRole("search").boundingBox();
  const faq = await page.getByRole("region", { name: "자주 묻는 질문" }).boundingBox();
  expect(Math.abs(faq!.width - form!.width)).toBeLessThan(2);
  const q1 = await page.getByRole("heading", { level: 3, name: "병원·의원 사업자등록번호는 어떻게 조회하나요?" }).boundingBox();
  const q2 = await page.getByRole("heading", { level: 3, name: /확인 불가/ }).boundingBox();
  if (info.project.name === "desktop") expect(Math.abs(q2!.y - q1!.y)).toBeLessThan(2);
  else expect(q2!.y).toBeGreaterThan(q1!.y);
});

test("안내 페이지와 없는 페이지의 본문은 PC에서도 로고와 같은 왼쪽 선에서 시작한다", async ({ page }) => {
  for (const path of ["/about", "/hospital/not-a-page"]) {
    await page.goto(path);
    const logo = await page.getByRole("link", { name: "필드북" }).boundingBox();
    const h1 = await page.getByRole("heading", { level: 1 }).boundingBox();
    expect(Math.abs(h1!.x - logo!.x)).toBeLessThan(2);
  }
});
