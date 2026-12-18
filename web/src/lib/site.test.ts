import { describe, expect, test } from "vitest";
import { CONTACT_EMAIL, OPERATOR, reportMailto, SOURCES } from "./site";

describe("site", () => {
  test("운영자와 문의처", () => {
    expect(OPERATOR).toBe("3jun");
    expect(CONTACT_EMAIL).toBe("kk3june@gmail.com");
  });

  test("데이터 출처마다 기준일이 있다", () => {
    expect(SOURCES.map((s) => s.name)).toEqual([
      "근로복지공단 고용·산재보험 가입 현황",
      "건강보험심사평가원 전국 병의원 현황",
      "행정안전부 의원·병원 인허가 정보",
    ]);
    expect(SOURCES.every((s) => s.asOf && s.url.startsWith("https://www.data.go.kr/"))).toBe(true);
  });

  test("영업상태는 실제로 받은 날짜를 기준일로 적는다(자동 갱신 전까지 '매일 갱신'이라고 쓰지 않는다)", () => {
    const status = SOURCES.find((s) => s.use === "영업·휴업·폐업 상태");
    expect(status?.asOf).toBe("2026-12-17 기준");
  });

  test("오류 신고 메일에 기관 정보를 채운다", () => {
    const url = reportMailto({ name: "연세내과의원", address: "서울특별시 강남구 테헤란로 152", bizno: "1234567891" });
    expect(url.startsWith("mailto:kk3june@gmail.com?")).toBe(true);
    const p = new URLSearchParams(url.split("?")[1]);
    expect(p.get("subject")).toBe("[필드북 오류 신고] 연세내과의원");
    expect(p.get("body")).toContain("서울특별시 강남구 테헤란로 152");
    expect(p.get("body")).toContain("123-45-67891");
  });

  test("번호가 없으면 없음으로 적는다", () => {
    const p = new URLSearchParams(reportMailto({ name: "가", address: "나", bizno: null }).split("?")[1]);
    expect(p.get("body")).toContain("표시된 사업자번호: 없음");
  });
});
