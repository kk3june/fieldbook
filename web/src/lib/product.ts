export type ProductItem = {
  itemSeq: string;
  name: string; // 허가 제품명 원문
  strength: string | null;
  strengthUnit: string | null;
  payType: string | null;
  maxPrice: number | null;
  priceUnit: string | null;
  ediCode: string | null;
};

// 같은 제약사·같은 제품명(함량을 뗀 이름)의 함량 묶음
export type ProductGroup = {
  company: string;
  baseName: string;
  ingredients: string[];
  otc: string | null;
  className: string | null;
  items: ProductItem[]; // 함량 숫자 순
  eeDiffers: string[]; // 효능효과가 묶음의 다른 함량과 다른 함량
};

export type ProductSearchResult = { total: number; totalItems: number; page: number; pageSize: number; items: ProductGroup[] };

const won = (n: number) => n.toLocaleString("ko-KR");

export function strengthsLabel(g: ProductGroup) {
  const withStrength = g.items.filter((i) => i.strength);
  if (!withStrength.length) return "";
  return `${withStrength.map((i) => i.strength).join(" · ")}${withStrength[0].strengthUnit ?? ""}`;
}

export function priceRange(g: ProductGroup) {
  const priced = g.items.filter((i): i is ProductItem & { maxPrice: number } => i.maxPrice != null);
  if (!priced.length) return "—";
  const prices = priced.map((i) => i.maxPrice);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  return `${lo === hi ? won(lo) : `${won(lo)}~${won(hi)}`}원/${priced[0].priceUnit ?? ""}`;
}

export function payLabel(g: ProductGroup) {
  const kinds = new Set(g.items.map((i) => i.payType ?? "보험코드 없음"));
  return kinds.size === 1 ? [...kinds][0] : "일부 급여";
}

export function eeNotice(g: ProductGroup) {
  if (!g.eeDiffers.length) return null;
  const unit = g.items.find((i) => i.strengthUnit)?.strengthUnit ?? "";
  return `${g.eeDiffers.map((s) => `${s}${unit}`).join(", ")}은 효능효과가 다른 함량과 다릅니다.`;
}

export function formatPrice(i: ProductItem) {
  return i.maxPrice == null ? "—" : `${won(i.maxPrice)}원`;
}
