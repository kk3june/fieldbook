import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Home from "./page";

test("첫 화면에 서비스 이름과 한 줄 소개가 보인다", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { level: 1, name: "필드북" })).toBeInTheDocument();
  expect(screen.getByText("제약 영업을 위한 현장 업무 도구")).toBeInTheDocument();
});
