import { expect, test } from "@playwright/test";

test("첫 화면이 한국어 문서로 열리고 서비스 이름이 보인다", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/필드북/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  await expect(page.getByRole("heading", { level: 1, name: "필드북" })).toBeVisible();
});
