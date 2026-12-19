import { formatBizno } from "./hospital";

export const SERVICE_NAME = "필드북";
export const SITE_URL = "https://fieldbook.co.kr/";

// 병의원 페이지 사이트맵: 한 개에 4만 곳씩 두 개(번호가 있는 곳 약 6.9만, 8만까지 담는다)
export const HOSPITAL_SITEMAP_SIZE = 40000;
export const HOSPITAL_SITEMAP_IDS = [0, 1];
export const OPERATOR = "3jun";
export const CONTACT_EMAIL = "kk3june@gmail.com";

export const SOURCES = [
  {
    name: "근로복지공단 고용·산재보험 가입 현황",
    use: "사업자등록번호",
    asOf: "2025-12-31 기준",
    url: "https://www.data.go.kr/data/15002150/fileData.do",
  },
  {
    name: "건강보험심사평가원 전국 병의원 현황",
    use: "기관명·종별·진료과목·주소·전화번호",
    asOf: "2026년 9월 기준",
    url: "https://www.data.go.kr/data/15051059/fileData.do",
  },
  {
    name: "행정안전부 의원·병원 인허가 정보",
    use: "영업·휴업·폐업 상태",
    asOf: "2026-12-17 기준",
    url: "https://www.data.go.kr/data/15045024/fileData.do",
  },
] as const;

// 제품 검색 출처. 기준일은 마지막 수집일이다
export const PRODUCT_SOURCES = [
  { name: "식품의약품안전처 의약품 제품 허가정보", use: "제품명·제약사·성분·전문/일반·효능효과·용법용량", asOf: "2026-12-18 수집" },
  { name: "건강보험심사평가원 약가기준정보", use: "급여 여부·상한가·보험코드", asOf: "2026-12-19 수집" },
] as const;

export const PRODUCT_NOTICE = `출처: ${PRODUCT_SOURCES.map((s) => `${s.name}(${s.asOf})`).join(", ")}. 허가사항 원문과 다를 경우 원문을 따르세요.`;

export function productReportMailto(g: { company: string; baseName: string }) {
  const p = new URLSearchParams({
    subject: `[필드북 오류 신고] ${g.baseName}`,
    body: `제품: ${g.baseName}\n제약사: ${g.company}\n\n틀린 내용과 올바른 정보:\n`,
  });
  return `mailto:${CONTACT_EMAIL}?${p.toString().replace(/\+/g, "%20")}`;
}

export const STATUS_NOTICE = `행정안전부 의료기관 인허가 정보 · ${SOURCES[2].asOf}. 국세청 사업자등록 상태와 다를 수 있습니다.`;

export function reportMailto(h: { name: string; address: string; bizno: string | null }) {
  const p = new URLSearchParams({
    subject: `[필드북 오류 신고] ${h.name}`,
    body: `기관명: ${h.name}\n주소: ${h.address}\n표시된 사업자번호: ${formatBizno(h.bizno) ?? "없음"}\n\n틀린 내용과 올바른 정보:\n`,
  });
  return `mailto:${CONTACT_EMAIL}?${p.toString().replace(/\+/g, "%20")}`;
}
