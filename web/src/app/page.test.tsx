import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import Home from "./page";

vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({}) })));

test("첫 화면은 병의원 사업자번호 검색이다", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { level: 1, name: "병의원 사업자등록번호 조회" })).toBeInTheDocument();
  expect(screen.getByRole("searchbox", { name: "병의원 이름" })).toBeInTheDocument();
});
