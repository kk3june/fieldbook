import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
const { SiteNav } = await import("./site-nav");

test("병의원 사업자번호와 제품 검색 사이를 오가고 지금 화면을 표시한다", () => {
  pathname = "/drug";
  render(<SiteNav />);
  expect(screen.getByRole("link", { name: "병의원 사업자번호" })).toHaveAttribute("href", "/");
  expect(screen.getByRole("link", { name: "제품 검색" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "병의원 사업자번호" })).not.toHaveAttribute("aria-current");
});

test("병의원 페이지에서는 병의원 사업자번호가 지금 화면이다", () => {
  pathname = "/hospital/33112ee14e";
  render(<SiteNav />);
  expect(screen.getByRole("link", { name: "병의원 사업자번호" })).toHaveAttribute("aria-current", "page");
});
