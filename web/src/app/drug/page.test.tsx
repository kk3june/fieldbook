import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import DrugPage, { metadata } from "./page";

vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({}) })));

test("제품 검색 화면에 제목과 검색창이 있다", () => {
  render(<DrugPage />);
  expect(screen.getByRole("heading", { level: 1, name: "의약품 제품 검색" })).toBeInTheDocument();
  expect(screen.getByRole("searchbox", { name: "제품명, 성분명, 제약사" })).toBeInTheDocument();
});

test("의약품 화면은 검색 엔진 색인을 막는다(전문의약품 대중광고 금지 대응)", () => {
  expect(metadata.robots).toEqual({ index: false, follow: false });
  expect(metadata.title).toBe("의약품 제품 검색");
});
