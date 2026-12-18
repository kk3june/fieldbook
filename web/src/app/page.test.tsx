import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import Home, { metadata } from "./page";

vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({}) })));

test("첫 화면은 병원·의원 사업자등록번호 검색이다", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { level: 1, name: "병원·의원 사업자등록번호 조회" })).toBeInTheDocument();
  expect(screen.getByRole("searchbox", { name: "병의원 이름" })).toBeInTheDocument();
});

test("검색 엔진이 읽을 수 있는 사용법과 자주 묻는 질문이 화면에 있다", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { level: 2, name: "자주 묻는 질문" })).toBeInTheDocument();
  for (const q of [
    "병원·의원 사업자등록번호는 어떻게 조회하나요?",
    "사업자번호가 “확인 불가”로 나와요.",
    "휴업·폐업한 병원도 알 수 있나요?",
    "약국 사업자번호도 조회되나요?",
  ]) {
    expect(screen.getByRole("heading", { level: 3, name: q })).toBeInTheDocument();
  }
});

test("검색 결과와 공유 미리보기에 쓰일 제목·설명", () => {
  expect(metadata.title).toEqual({ absolute: "병원·의원 사업자등록번호 조회 - 필드북" });
  expect(metadata.description).toMatch(/병원·의원.*사업자등록번호.*휴·폐업/);
  expect(metadata.alternates).toEqual({ canonical: "/" });
  expect(metadata.openGraph).toMatchObject({
    type: "website",
    locale: "ko_KR",
    siteName: "필드북",
    url: "/",
    title: "병원·의원 사업자등록번호 조회 - 필드북",
  });
});

test("검색 결과에 사이트 이름이 필드북으로 나오도록 구조화 데이터를 넣는다", () => {
  const { container } = render(<Home />);
  const ld = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
  expect(ld).toMatchObject({ "@context": "https://schema.org", "@type": "WebSite", name: "필드북", url: "https://fieldbook.co.kr/" });
});
