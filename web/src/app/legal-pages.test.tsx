import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import About from "./about/page";
import Privacy from "./privacy/page";
import Terms from "./terms/page";

describe("안내·약관 페이지", () => {
  test("서비스 안내: 출처와 한계, 확인 방법", () => {
    render(<About />);
    expect(screen.getByRole("heading", { level: 1, name: "서비스 안내" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "데이터 출처" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "번호가 없는 경우" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "영업 상태" })).toBeInTheDocument();
    expect(screen.getByText(/국세청 홈택스/)).toBeInTheDocument();
    expect(screen.queryByText(/매일 반영/)).toBeNull();
  });

  test("서비스 안내: 병의원이 페이지 삭제를 요청하는 방법", () => {
    render(<About />);
    expect(screen.getByRole("heading", { name: "병의원 페이지 삭제 요청" })).toBeInTheDocument();
    expect(screen.getByText(/검색·상세 페이지·관련 목록·사이트맵에서 제외/)).toBeInTheDocument();
    expect(screen.getByText(/10일 이내/)).toBeInTheDocument();
  });

  test("개인정보처리방침: 운영자, 문의처, 광고 쿠키", () => {
    render(<Privacy />);
    expect(screen.getByRole("heading", { level: 1, name: "개인정보처리방침" })).toBeInTheDocument();
    expect(screen.getAllByText(/3jun/).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "kk3june@gmail.com" })).toBeInTheDocument();
    expect(screen.getByText(/Google AdSense/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Google 광고 설정" })).toHaveAttribute("href", "https://adssettings.google.com");
    expect(screen.getByRole("heading", { name: "열람·정정·삭제·처리정지 요청" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "공공데이터로 제공하는 병의원 정보" })).toBeInTheDocument();
  });

  test("이용약관: 정확성과 대량 수집 금지", () => {
    render(<Terms />);
    expect(screen.getByRole("heading", { level: 1, name: "이용약관" })).toBeInTheDocument();
    expect(screen.getByText(/정확성을 보증하지 않습니다/)).toBeInTheDocument();
    expect(screen.getByText(/자동화된 방법으로 대량/)).toBeInTheDocument();
  });
});
