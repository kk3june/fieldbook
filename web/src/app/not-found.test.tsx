import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import NotFound from "./not-found";

test("없는 페이지는 한국어로 알리고 검색으로 돌아가게 한다", () => {
  render(<NotFound />);
  expect(screen.getByRole("heading", { level: 1, name: "페이지를 찾을 수 없습니다" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "병의원 사업자등록번호 조회로 가기" })).toHaveAttribute("href", "/");
});
