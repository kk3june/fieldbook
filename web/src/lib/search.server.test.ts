import { describe, expect, test } from "vitest";
import { toHospital } from "./search.server";

describe("toHospital", () => {
  test("DB 행을 화면용 형식으로 바꾼다", () => {
    expect(
      toHospital({
        hira_id: "H1", name: "연세내과의원", kind: "의원", depts: "내과", specialist_depts: "", bizno: "1234567891",
        match_method: "이름+우편번호", sido: "서울", sggu: "강남구", address: "서울특별시 강남구 테헤란로 152",
        phone: "02-1", status: "closed", closed_on: "2026-11-30", suspended_from: null, suspended_to: null, total: 3,
      }),
    ).toEqual({
      hiraId: "H1", name: "연세내과의원", kind: "의원", depts: "내과", sido: "서울", sggu: "강남구",
      address: "서울특별시 강남구 테헤란로 152", phone: "02-1", bizno: "1234567891", matchMethod: "이름+우편번호",
      status: "closed", closedOn: "2026-11-30", suspendedFrom: null, suspendedTo: null,
    });
  });
});
