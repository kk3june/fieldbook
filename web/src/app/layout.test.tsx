import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "font" }) }));
vi.mock("next/script", () => ({ default: "script" }));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function layout(id: string) {
  vi.stubEnv("NEXT_PUBLIC_GTM_ID", id);
  const { default: RootLayout } = await import("./layout");
  return renderToStaticMarkup(<RootLayout params={Promise.resolve({})}>{null}</RootLayout>);
}

test("컨테이너 ID가 없거나 잘못되면 GTM을 로드하지 않는다", async () => {
  expect(await layout("")).not.toContain("googletagmanager.com");
  vi.resetModules();
  expect(await layout("invalid")).not.toContain("googletagmanager.com");
});

test("데이터 레이어를 초기화하고 GTM 컨테이너를 한 번 로드한다", async () => {
  const html = await layout("GTM-12345678");
  expect(html.match(/googletagmanager.com\/gtm\.js\?id=GTM-12345678/g)).toHaveLength(1);
  expect(html).toContain("window.dataLayer.push");
});
