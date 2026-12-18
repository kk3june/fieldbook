export type HospitalStatus = "open" | "suspended" | "closed";

export type Hospital = {
  hiraId: string;
  pageId: string;
  name: string;
  kind: string;
  depts: string;
  sido: string;
  sggu: string;
  address: string;
  phone: string | null;
  bizno: string | null;
  matchMethod: string | null;
  status: HospitalStatus | null;
  closedOn: string | null;
  suspendedFrom: string | null;
  suspendedTo: string | null;
};

export type HospitalPage = Omit<Hospital, "hiraId"> & {
  sameName: { pageId: string; address: string; bizno: string | null }[];
};

export type SearchResult = { total: number; page: number; pageSize: number; items: Hospital[] };

export function formatBizno(bizno: string | null) {
  return bizno ? `${bizno.slice(0, 3)}-${bizno.slice(3, 5)}-${bizno.slice(5)}` : null;
}

export function statusLabel(h: Pick<Hospital, "status" | "closedOn" | "suspendedTo">) {
  switch (h.status) {
    case "open":
      return { text: "인허가상 영업", tone: "ok" as const };
    case "suspended":
      return { text: h.suspendedTo ? `인허가상 휴업 ~${h.suspendedTo}` : "인허가상 휴업", tone: "warn" as const };
    case "closed":
      return { text: h.closedOn ? `인허가상 폐업 ${h.closedOn}` : "인허가상 폐업", tone: "danger" as const };
    default:
      return null;
  }
}

export function matchNote(matchMethod: string | null, bizno: string | null) {
  if (!bizno && matchMethod === "운영자 확인") return "번호의 정확성을 확인 중이어서 공개하지 않습니다.";
  if (!bizno && (matchMethod === "이름+시군구" || matchMethod === "도로명주소+이름일부")) return "연결 근거가 충분하지 않아 사업자번호를 공개하지 않습니다. 병의원에 직접 확인하세요.";
  if (!bizno) return "공공데이터에서 사업자번호를 찾지 못했습니다. 직원이 없는 의원이거나 최근 개원한 곳일 수 있습니다.";
  if (matchMethod === "운영자 확인") return "운영자가 근거 자료로 확인한 번호입니다. 거래처 등록 전 병의원에 다시 확인하세요.";
  if (matchMethod === "도로명주소+이름일부") return "주소 기준으로 연결된 번호입니다.";
  if (matchMethod === "이름+시군구") return "기관명과 시군구만으로 연결된 번호입니다. 등록 전에 확인하세요.";
  return null;
}

export function shortDepts(depts: string, max = 6) {
  const list = depts ? depts.split(", ") : [];
  return list.length > max ? `${list.slice(0, max).join(", ")} 외 ${list.length - max}개 과` : depts;
}
