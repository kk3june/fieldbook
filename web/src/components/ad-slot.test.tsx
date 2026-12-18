import { render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { AdSlot } from "./ad-slot";

afterEach(() => vi.unstubAllEnvs());

test("AdSense 설정이 없으면 아무것도 그리지 않는다", () => {
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "");
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_SLOT", "");
  const { container } = render(<AdSlot />);
  expect(container).toBeEmptyDOMElement();
});

test("설정이 있으면 광고 단위를 그린다", () => {
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "ca-pub-1234567890123456");
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_SLOT", "9876543210");
  const { container } = render(<AdSlot />);
  const ins = container.querySelector("ins.adsbygoogle");
  expect(ins).toHaveAttribute("data-ad-client", "ca-pub-1234567890123456");
  expect(ins).toHaveAttribute("data-ad-slot", "9876543210");
});
