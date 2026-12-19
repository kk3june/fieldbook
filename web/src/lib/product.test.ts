import { describe, expect, test } from "vitest";
import { eeNotice, payLabel, priceRange, strengthsLabel, type ProductGroup } from "./product";

const item = (strength: string | null, maxPrice: number | null, payType: string | null = "급여") => ({
  itemSeq: `I${strength}`, name: `뉴스타틴알정${strength}밀리그램`, strength, strengthUnit: strength ? "mg" : null,
  payType, maxPrice, priceUnit: maxPrice ? "정" : null, ediCode: maxPrice ? "647803940" : null,
});

const group = (items: ProductGroup["items"], eeDiffers: string[] = []): ProductGroup => ({
  company: "삼진제약(주)", baseName: "뉴스타틴알정", ingredients: ["로수바스타틴칼슘"], otc: "전문", className: "동맥경화용제",
  items, eeDiffers,
});

describe("제품 묶음 표시", () => {
  test("함량은 단위를 한 번만 붙여 나열한다", () => {
    expect(strengthsLabel(group([item("2.5", 217), item("5", 318), item("10", 585), item("20", 677)]))).toBe("2.5 · 5 · 10 · 20mg");
  });

  test("함량이 없으면 빈 글자다", () => {
    expect(strengthsLabel(group([item(null, null, null)]))).toBe("");
  });

  test("상한가는 최저~최고, 하나면 한 값이다", () => {
    expect(priceRange(group([item("2.5", 217), item("20", 677)]))).toBe("217~677원/정");
    expect(priceRange(group([item("10", 1087)]))).toBe("1,087원/정");
  });

  test("상한가가 없으면 줄표다", () => {
    expect(priceRange(group([item(null, null, null)]))).toBe("—");
  });

  test("급여 구분이 모두 같으면 그 값, 섞이면 일부 급여다", () => {
    expect(payLabel(group([item("5", 318), item("10", 585)]))).toBe("급여");
    expect(payLabel(group([item("5", 318), item("10", null, "비급여")]))).toBe("일부 급여");
    expect(payLabel(group([item(null, null, null)]))).toBe("보험코드 없음");
  });

  test("효능효과가 다른 함량을 알린다", () => {
    expect(eeNotice(group([item("2.5", 217), item("5", 318)], ["2.5"]))).toBe("2.5mg은 효능효과가 다른 함량과 다릅니다.");
    expect(eeNotice(group([item("5", 318)]))).toBeNull();
  });
});
