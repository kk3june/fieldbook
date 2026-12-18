import { describe, expect, test } from "vitest";
import { formatBizno, matchNote, shortDepts, statusLabel } from "./hospital";

describe("formatBizno", () => {
  test("10자리를 3-2-5로 끊는다", () => {
    expect(formatBizno("2088201633")).toBe("208-82-01633");
  });
  test("번호가 없으면 null", () => {
    expect(formatBizno(null)).toBeNull();
  });
});

describe("statusLabel", () => {
  test("영업 중", () => {
    expect(statusLabel({ status: "open", closedOn: null, suspendedTo: null })).toEqual({ text: "인허가상 영업", tone: "ok" });
  });
  test("폐업은 날짜와 함께 경고로 보인다", () => {
    expect(statusLabel({ status: "closed", closedOn: "2026-11-30", suspendedTo: null })).toEqual({
      text: "인허가상 폐업 2026-11-30",
      tone: "danger",
    });
  });
  test("휴업은 끝나는 날을 함께 보인다", () => {
    expect(statusLabel({ status: "suspended", closedOn: null, suspendedTo: "2026-12-31" })).toEqual({
      text: "인허가상 휴업 ~2026-12-31",
      tone: "warn",
    });
  });
  test("상태를 모르면 표시하지 않는다", () => {
    expect(statusLabel({ status: null, closedOn: null, suspendedTo: null })).toBeNull();
  });
});

describe("matchNote", () => {
  test("기관명+우편번호로 연결된 번호는 안내가 없다", () => {
    expect(matchNote("이름+우편번호", "1234567891")).toBeNull();
  });
  test("주소 기준 연결은 알려준다", () => {
    expect(matchNote("도로명주소+이름일부", "1234567891")).toMatch(/주소/);
  });
  test("시군구만으로 연결된 번호는 확인을 권한다", () => {
    expect(matchNote("이름+시군구", "1234567891")).toMatch(/확인/);
  });
  test("번호가 없으면 이유를 알려준다", () => {
    expect(matchNote(null, null)).toMatch(/찾지 못했습니다/);
  });
});

describe("shortDepts", () => {
  test("여섯 개까지만 보이고 나머지는 개수로", () => {
    expect(shortDepts("내과, 외과, 안과, 피부과, 소아청소년과, 정형외과, 신경과, 비뇨의학과")).toBe(
      "내과, 외과, 안과, 피부과, 소아청소년과, 정형외과 외 2개 과",
    );
  });
  test("짧으면 그대로", () => {
    expect(shortDepts("내과")).toBe("내과");
    expect(shortDepts("")).toBe("");
  });
});
