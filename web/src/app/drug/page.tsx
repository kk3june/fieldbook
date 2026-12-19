import type { Metadata } from "next";
import { ProductSearch } from "@/components/product-search";

// 의약품 정보 화면은 검색 엔진에 노출하지 않는다(결정기록 2026-12-18, 약사법 제68조 제6항 대응)
export const metadata: Metadata = {
  title: "의약품 제품 검색",
  description: "제약 영업사원을 위한 의약품 제품·성분·제약사 검색. 함량별 급여 여부와 상한가를 함께 봅니다.",
  robots: { index: false, follow: false },
};

export default function DrugPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl lg:max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <section className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">의약품 제품 검색</h1>
        <p className="text-muted-foreground">제품명·성분명·제약사로 찾고, 함량별 급여 여부와 상한가를 봅니다.</p>
      </section>
      <ProductSearch />
    </main>
  );
}
