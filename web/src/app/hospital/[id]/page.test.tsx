import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { HospitalPage } from "@/lib/hospital";

const getHospitalPage = vi.fn();
vi.mock("@/lib/search.server", () => ({ getHospitalPage: (id: string) => getHospitalPage(id) }));
const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({ notFound: () => notFound() }));

const { default: Page, generateMetadata } = await import("./page");

const base: HospitalPage = {
  pageId: "33112ee14e", name: "연세내과의원", kind: "의원", depts: "내과, 소아청소년과", sido: "서울", sggu: "강남구",
  address: "서울특별시 강남구 테헤란로 152", phone: "02-555-0000", bizno: "1234567891", matchMethod: "이름+우편번호",
  status: "open", closedOn: null, suspendedFrom: null, suspendedTo: null,
  sameName: [{ pageId: "f998fe06af", address: "서울특별시 강남구 역삼로 1", bizno: "2234567890" }],
};

const props = (id: string) => ({ params: Promise.resolve({ id }) }) as PageProps<"/hospital/[id]">;

async function renderPage(h: HospitalPage | null, id = "33112ee14e") {
  getHospitalPage.mockResolvedValue(h);
  render(await Page(props(id)));
}

beforeEach(() => {
  getHospitalPage.mockReset();
  notFound.mockClear();
});

describe("병의원 페이지", () => {
  test("기관명, 사업자번호와 복사, 영업상태, 주소·전화·진료과가 보인다", async () => {
    await renderPage(base);
    expect(screen.getByRole("heading", { level: 1, name: "연세내과의원" })).toBeInTheDocument();
    expect(screen.getByText("123-45-67891")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "사업자번호 복사" })).toBeInTheDocument();
    expect(screen.getByText("인허가상 영업")).toBeInTheDocument();
    expect(screen.getByText("서울특별시 강남구 테헤란로 152")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "02-555-0000" })).toHaveAttribute("href", "tel:02-555-0000");
    expect(screen.getByText("내과, 소아청소년과")).toBeInTheDocument();
  });

  test("오류 신고와 검색으로 돌아가기(출처·기준일·홈택스 안내는 모든 화면 바닥글에 있다)", async () => {
    await renderPage(base);
    expect(screen.queryByText(/근로복지공단/)).toBeNull();
    expect(screen.getByRole("link", { name: "정보가 틀렸나요? 신고하기" }).getAttribute("href")).toMatch(/^mailto:/);
    expect(screen.getByRole("link", { name: "다른 병의원 찾기" })).toHaveAttribute("href", "/");
  });

  test("같은 시군구의 같은 이름 병의원으로 이어진다", async () => {
    await renderPage(base);
    const section = screen.getByRole("region", { name: "서울 강남구의 다른 연세내과의원" });
    const link = within(section).getByRole("link", { name: /역삼로 1/ });
    expect(link).toHaveAttribute("href", "/hospital/f998fe06af");
    expect(within(section).getByText("223-45-67890")).toBeInTheDocument();
  });

  test("같은 이름이 없으면 그 칸을 보이지 않는다", async () => {
    await renderPage({ ...base, sameName: [] });
    expect(screen.queryByRole("region", { name: /다른 연세내과의원/ })).toBeNull();
  });

  test("번호가 없으면 확인 불가와 이유를 보인다", async () => {
    await renderPage({ ...base, bizno: null, matchMethod: null });
    expect(screen.getByText("확인 불가")).toBeInTheDocument();
    expect(screen.getByText(/찾지 못했습니다/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "사업자번호 복사" })).toBeNull();
  });

  test("폐업은 날짜와 함께 보인다", async () => {
    await renderPage({ ...base, status: "closed", closedOn: "2026-11-30" });
    expect(screen.getByText("인허가상 폐업 2026-11-30")).toBeInTheDocument();
  });

  test("없는 기관은 404", async () => {
    getHospitalPage.mockResolvedValue(null);
    await expect(Page(props("0000000000"))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("검색 엔진용 제목·설명", () => {
  test("제목은 기관명 사업자등록번호 - 지역, 대표 주소는 이 페이지", async () => {
    getHospitalPage.mockResolvedValue(base);
    const m = await generateMetadata(props("33112ee14e"));
    expect(m.title).toBe("연세내과의원 사업자등록번호 - 서울 강남구");
    expect(m.description).toBe(
      "연세내과의원(서울특별시 강남구 테헤란로 152)의 사업자등록번호 연결 결과와 의료기관 인허가 정보를 확인하세요. 공공데이터를 연결한 정보로 실제와 다를 수 있습니다.",
    );
    expect(m.alternates).toEqual({ canonical: "/hospital/33112ee14e" });
    expect(m.description).not.toContain("123-45-67891");
    expect(m.description).not.toContain("폐업");
  });

  test("번호가 없는 곳은 검색 엔진에 올리지 않는다", async () => {
    getHospitalPage.mockResolvedValue({ ...base, bizno: null });
    const m = await generateMetadata(props("33112ee14e"));
    expect(m.robots).toEqual({ index: false, follow: true });
  });

  test("없는 기관도 404", async () => {
    getHospitalPage.mockResolvedValue(null);
    await expect(generateMetadata(props("0000000000"))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
