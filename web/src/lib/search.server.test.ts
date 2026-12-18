import { describe, expect, test } from "vitest";
import { isPageId, toHospital, toHospitalPage } from "./search.server";

describe("toHospital", () => {
  test("DB 행을 화면용 형식으로 바꾼다", () => {
    expect(
      toHospital({
        hira_id: "H1", page_id: "33112ee14e", name: "연세내과의원", kind: "의원", depts: "내과", specialist_depts: "", bizno: "1234567891",
        match_method: "이름+우편번호", sido: "서울", sggu: "강남구", address: "서울특별시 강남구 테헤란로 152",
        phone: "02-1", status: "closed", closed_on: "2026-11-30", suspended_from: null, suspended_to: null, total: 3,
      }),
    ).toEqual({
      hiraId: "H1", pageId: "33112ee14e", name: "연세내과의원", kind: "의원", depts: "내과", sido: "서울", sggu: "강남구",
      address: "서울특별시 강남구 테헤란로 152", phone: "02-1", bizno: "1234567891", matchMethod: "이름+우편번호",
      status: "closed", closedOn: "2026-11-30", suspendedFrom: null, suspendedTo: null,
    });
  });
});

describe("toHospitalPage", () => {
  test("페이지용 행을 화면 형식으로 바꾸고 같은 이름 병의원을 함께 담는다", () => {
    expect(
      toHospitalPage({
        page_id: "33112ee14e", name: "연세내과의원", kind: "의원", depts: "내과", bizno: "1234567891",
        match_method: "이름+우편번호", sido: "서울", sggu: "강남구", address: "서울특별시 강남구 테헤란로 152",
        phone: "02-1", status: null, closed_on: null, suspended_from: null, suspended_to: null,
        same_name: [{ page_id: "f998fe06af", address: "서울특별시 강남구 역삼로 1", bizno: null }],
      }),
    ).toEqual({
      pageId: "33112ee14e", name: "연세내과의원", kind: "의원", depts: "내과", sido: "서울", sggu: "강남구",
      address: "서울특별시 강남구 테헤란로 152", phone: "02-1", bizno: "1234567891", matchMethod: "이름+우편번호",
      status: null, closedOn: null, suspendedFrom: null, suspendedTo: null,
      sameName: [{ pageId: "f998fe06af", address: "서울특별시 강남구 역삼로 1", bizno: null }],
    });
  });
});

describe("isPageId", () => {
  test("소문자 16진수 10자리만 받는다", () => {
    expect(isPageId("33112ee14e")).toBe(true);
    expect(isPageId("33112EE14E")).toBe(false);
    expect(isPageId("33112ee14")).toBe(false);
    expect(isPageId("../etc/pas")).toBe(false);
  });
});
