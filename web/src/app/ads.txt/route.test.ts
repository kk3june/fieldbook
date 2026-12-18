import { afterEach, expect, test, vi } from "vitest";
import { GET } from "./route";

afterEach(() => vi.unstubAllEnvs());

test("AdSense 게시자 ID로 ads.txt 줄을 만든다", async () => {
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "ca-pub-1234567890123456");
  expect(await (await GET()).text()).toBe("google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n");
});

test("설정이 없으면 비어 있다", async () => {
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "");
  expect(await (await GET()).text()).toBe("");
});
