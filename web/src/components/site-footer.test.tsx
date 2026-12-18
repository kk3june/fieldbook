import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { SiteFooter } from "./site-footer";

test("바닥글에 출처·기준일과 안내 링크가 있다", () => {
  render(<SiteFooter />);
  expect(screen.getByText(/근로복지공단 고용·산재보험 가입 현황 \(2025-12-31 기준\)/)).toBeInTheDocument();
  expect(screen.getByText(/국세청 홈택스/)).toBeInTheDocument();
  for (const [name, href] of [["서비스 안내", "/about"], ["개인정보처리방침", "/privacy"], ["이용약관", "/terms"]]) {
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  }
  expect(screen.getByRole("link", { name: "kk3june@gmail.com" })).toHaveAttribute("href", "mailto:kk3june@gmail.com");
});
