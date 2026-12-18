import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Hospital } from "@/lib/hospital";
import { HospitalSearch } from "./hospital-search";

const base: Hospital = {
  hiraId: "H1", pageId: "33112ee14e", name: "서울대학교병원", kind: "상급종합", depts: "내과, 외과", sido: "서울", sggu: "종로구",
  address: "서울특별시 종로구 대학로 101", phone: "1588-5700", bizno: "2088201633", matchMethod: "이름+우편번호",
  status: "open", closedOn: null, suspendedFrom: null, suspendedTo: null,
};

let fetchMock: ReturnType<typeof vi.fn>;

function respond(items: Hospital[], total = items.length, page = 1) {
  return { ok: true, json: async () => ({ total, page, pageSize: 20, items }) };
}

beforeEach(() => {
  fetchMock = vi.fn(async (url: string) => {
    if (url.startsWith("/api/regions")) return { ok: true, json: async () => ({ 서울: ["강남구", "종로구"], 부산: ["해운대구"] }) };
    return respond([base]);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function searchCalls() {
  return fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.startsWith("/api/hospitals/search"));
}

async function typeQuery(text: string) {
  const user = userEvent.setup();
  render(<HospitalSearch />);
  await user.type(screen.getByRole("searchbox", { name: "병의원 이름" }), text);
  return user;
}

describe("HospitalSearch", () => {
  test("두 글자 미만이면 검색하지 않고 안내한다", async () => {
    await typeQuery("서");
    expect(screen.getByText(/2글자 이상/)).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 400));
    expect(searchCalls()).toHaveLength(0);
  });

  test("검색하면 목록 한 줄에 이름·주소·사업자번호가 보인다", async () => {
    await typeQuery("서울대학교병원");
    const row = await screen.findByRole("article", { name: "서울대학교병원" });
    expect(within(row).getByText("208-82-01633")).toBeInTheDocument();
    expect(within(row).getByText("서울특별시 종로구 대학로 101")).toBeInTheDocument();
    expect(within(row).queryByText("내과, 외과")).toBeNull();
    expect(searchCalls().at(-1)).toBe("/api/hospitals/search?q=%EC%84%9C%EC%9A%B8%EB%8C%80%ED%95%99%EA%B5%90%EB%B3%91%EC%9B%90&page=1");
  });

  test("줄을 누르면 영업상태·진료과·전화·오류 신고가 펼쳐진다", async () => {
    const user = await typeQuery("서울대학교병원");
    const row = await screen.findByRole("article", { name: "서울대학교병원" });
    const toggle = within(row).getByRole("button", { name: "서울대학교병원 자세히" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(within(row).getByText("인허가상 영업")).toBeInTheDocument();
    expect(within(row).getByText("내과, 외과")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "1588-5700" })).toHaveAttribute("href", "tel:1588-5700");
    expect(within(row).getByRole("link", { name: "서울대학교병원 페이지" })).toHaveAttribute("href", "/hospital/33112ee14e");
    const link = within(row).getByRole("link", { name: "정보가 틀렸나요? 신고하기" });
    expect(link.getAttribute("href")).toMatch(/^mailto:kk3june@gmail\.com\?subject=/);
  });

  test("복사 버튼은 펼치지 않아도 하이픈 없는 번호를 복사한다", async () => {
    const user = await typeQuery("서울대학교병원");
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    const row = await screen.findByRole("article", { name: "서울대학교병원" });
    await user.click(within(row).getByRole("button", { name: "사업자번호 복사" }));
    expect(writeText).toHaveBeenCalledWith("2088201633");
    expect(await within(row).findByText("복사됨")).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "서울대학교병원 자세히" })).toHaveAttribute("aria-expanded", "false");
  });

  test("휴·폐업은 펼치지 않아도 보이고, 번호가 없으면 이유는 펼쳐서 본다", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith("/api/regions")
        ? { ok: true, json: async () => ({}) }
        : respond([{ ...base, bizno: null, matchMethod: null, status: "closed", closedOn: "2026-11-30" }]),
    );
    const user = await typeQuery("서울대학교병원");
    const row = await screen.findByRole("article", { name: "서울대학교병원" });
    expect(within(row).getByText("확인 불가")).toBeInTheDocument();
    expect(within(row).getByText("인허가상 폐업 2026-11-30")).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "사업자번호 복사" })).toBeNull();
    await user.click(within(row).getByRole("button", { name: "서울대학교병원 자세히" }));
    expect(within(row).getByText(/찾지 못했습니다/)).toBeInTheDocument();
  });

  test("공개 보류된 번호는 복사할 수 없고 연결 한계를 안내한다", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith("/api/regions") ? { ok: true, json: async () => ({}) } : respond([{ ...base, bizno: null, matchMethod: "이름+시군구" }]),
    );
    const user = await typeQuery("서울대학교병원");
    const row = await screen.findByRole("article", { name: "서울대학교병원" });
    expect(within(row).getByText("확인 불가")).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "사업자번호 복사" })).toBeNull();
    await user.click(within(row).getByRole("button", { name: "서울대학교병원 자세히" }));
    expect(within(row).getByText(/연결 근거가 충분하지 않아/)).toBeInTheDocument();
  });

  test("지역을 고르면 그 지역으로 검색한다", async () => {
    const user = await typeQuery("연세내과");
    await screen.findByRole("article", { name: "서울대학교병원" });
    await user.selectOptions(await screen.findByRole("combobox", { name: "시도" }), "서울");
    await user.selectOptions(screen.getByRole("combobox", { name: "시군구" }), "강남구");
    await waitFor(() =>
      expect(searchCalls().at(-1)).toBe(
        "/api/hospitals/search?q=%EC%97%B0%EC%84%B8%EB%82%B4%EA%B3%BC&page=1&sido=%EC%84%9C%EC%9A%B8&sggu=%EA%B0%95%EB%82%A8%EA%B5%AC",
      ),
    );
  });

  test("결과가 많으면 페이지를 넘긴다", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith("/api/regions")) return { ok: true, json: async () => ({}) };
      const page = Number(new URL(url, "http://x").searchParams.get("page"));
      return respond([{ ...base, hiraId: `H${page}`, name: `${page}쪽 병원` }], 45, page);
    });
    const user = await typeQuery("병원");
    await screen.findByRole("article", { name: "1쪽 병원" });
    expect(screen.getByText("45곳")).toBeInTheDocument();
    expect(screen.getByText("1 / 3쪽")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이전 쪽" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "다음 쪽" }));
    await screen.findByRole("article", { name: "2쪽 병원" });
    expect(screen.getByText("2 / 3쪽")).toBeInTheDocument();
  });

  test("검색어를 바꾸면 첫 쪽부터 다시 찾는다", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith("/api/regions")) return { ok: true, json: async () => ({}) };
      const page = Number(new URL(url, "http://x").searchParams.get("page"));
      return respond([{ ...base, name: `${page}쪽 병원` }], 45, page);
    });
    const user = await typeQuery("병원");
    await screen.findByRole("article", { name: "1쪽 병원" });
    await user.click(screen.getByRole("button", { name: "다음 쪽" }));
    await screen.findByRole("article", { name: "2쪽 병원" });
    await user.type(screen.getByRole("searchbox", { name: "병의원 이름" }), "치과");
    await waitFor(() => expect(searchCalls().at(-1)).toContain("page=1"));
  });

  test("결과가 없으면 알려준다", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith("/api/regions") ? { ok: true, json: async () => ({}) } : respond([], 0),
    );
    await typeQuery("없는병원이름");
    expect(await screen.findByText(/검색 결과가 없습니다/)).toBeInTheDocument();
  });

  test("API 오류는 메시지로 보인다", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith("/api/regions")
        ? { ok: true, json: async () => ({}) }
        : { ok: false, json: async () => ({ error: "검색에 실패했습니다." }) },
    );
    await typeQuery("서울대학교병원");
    expect(await screen.findByText("검색에 실패했습니다.")).toBeInTheDocument();
  });
});

// act 경고를 피하려고 타이머가 남지 않게 한다
afterEach(async () => {
  await act(async () => {});
});
