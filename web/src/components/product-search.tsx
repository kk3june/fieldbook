"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  eeNotice,
  formatPrice,
  payLabel,
  priceRange,
  strengthsLabel,
  type ProductGroup,
  type ProductSearchResult,
} from "@/lib/product";
import { PRODUCT_NOTICE, productReportMailto } from "@/lib/site";

// PC(lg 이상)에서 목록 열 너비. 열 이름 줄과 각 줄이 같이 쓴다
const rowColumns = "lg:grid lg:grid-cols-[minmax(0,1fr)_9rem_minmax(0,12rem)_3.5rem_5rem_8rem] lg:items-center lg:gap-x-4";

const selectClass =
  "h-10 w-full rounded-lg lg:h-12 border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring";

export function ProductSearch() {
  const [q, setQ] = useState("");
  const [otc, setOtc] = useState("");
  const [pay, setPay] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ProductSearchResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const reqId = useRef(0);

  const query = q.trim();
  const tooShort = query.replace(/\s/g, "").length < 2;

  useEffect(() => {
    if (tooShort) return;
    const id = ++reqId.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const p = new URLSearchParams({ q: query, page: String(page) });
        if (otc) p.set("otc", otc);
        if (pay) p.set("pay", pay);
        const res = await fetch(`/api/products/search?${p}`, { cache: "no-store" });
        const body = await res.json();
        if (id !== reqId.current) return;
        if (!res.ok) throw new Error(body.error ?? "검색에 실패했습니다.");
        setResult(body);
        setError("");
      } catch (e) {
        if (id === reqId.current) setError(e instanceof Error ? e.message : "검색에 실패했습니다.");
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query, tooShort, otc, pay, page]);

  const shown = tooShort ? null : result;
  const shownError = tooShort ? "" : error;
  const pages = shown ? Math.max(1, Math.ceil(shown.total / shown.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <form role="search" className="flex flex-col gap-2 lg:flex-row" onSubmit={(e) => e.preventDefault()}>
        <Input
          type="search"
          aria-label="제품명, 성분명, 제약사"
          placeholder="제품명, 성분명, 제약사 (예: 로수바스타틴)"
          className="h-12 text-base"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          autoComplete="off"
          autoFocus
        />
        <div className="grid grid-cols-2 gap-2 lg:w-80 lg:shrink-0">
          <select
            aria-label="전문·일반"
            className={selectClass}
            value={otc}
            onChange={(e) => {
              setOtc(e.target.value);
              setPage(1);
            }}
          >
            <option value="">전문·일반 전체</option>
            <option value="전문">전문의약품</option>
            <option value="일반">일반의약품</option>
          </select>
          <select
            aria-label="급여"
            className={selectClass}
            value={pay}
            onChange={(e) => {
              setPay(e.target.value);
              setPage(1);
            }}
          >
            <option value="">급여 전체</option>
            <option value="급여">급여</option>
            <option value="비급여">비급여·보험코드 없음</option>
          </select>
        </div>
      </form>

      <p className="text-xs text-muted-foreground">{PRODUCT_NOTICE}</p>

      <section aria-live="polite" aria-busy={loading} className="flex flex-col gap-3">
        {shownError && <p className="py-6 text-center text-muted-foreground">{shownError}</p>}
        {!shownError && !shown && (
          <p className="py-6 text-center text-muted-foreground">제품명, 성분명, 제약사를 2글자 이상 입력하세요.</p>
        )}
        {!shownError && shown && shown.total === 0 && (
          <p className="py-6 text-center text-muted-foreground">검색 결과가 없습니다. 검색어를 줄이거나 필터를 바꿔 보세요.</p>
        )}
        {!shownError && shown && shown.total > 0 && (
          <>
            <p className="text-sm text-muted-foreground">
              제품 {shown.total.toLocaleString()}개(함량별 {shown.totalItems.toLocaleString()}개) · 제품명 일치 먼저, 이름순
            </p>
            <div aria-hidden className="hidden gap-2 border-t pt-2 text-xs text-muted-foreground lg:flex">
              <div className={`flex-1 ${rowColumns}`}>
                <span>제품명 · 함량</span>
                <span>제약사</span>
                <span>성분</span>
                <span>구분</span>
                <span>급여</span>
                <span className="text-right">상한가</span>
              </div>
              <span className="w-4 shrink-0" />
            </div>
            <ul className="divide-y border-y">
              {shown.items.map((g) => (
                <li key={`${g.company}|${g.baseName}`}>
                  <ProductRow g={g} />
                </li>
              ))}
            </ul>
            <nav aria-label="쪽 넘기기" className="flex items-center justify-center gap-3 py-2">
              <Button variant="outline" size="icon" aria-label="이전 쪽" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft />
              </Button>
              <span className="text-sm tabular-nums">{`${shown.page} / ${pages}쪽`}</span>
              <Button variant="outline" size="icon" aria-label="다음 쪽" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                <ChevronRight />
              </Button>
            </nav>
          </>
        )}
      </section>
    </div>
  );
}

function ProductRow({ g }: { g: ProductGroup }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const pay = payLabel(g);
  const strengths = strengthsLabel(g);
  const price = priceRange(g);
  const ingredients = g.ingredients.join(" + ");
  const notice = eeNotice(g);
  const name = (
    <span className="min-w-0 lg:truncate">
      <span className="font-medium">{g.baseName}</span>
      {strengths && <span className="font-semibold tabular-nums"> {strengths}</span>}
    </span>
  );

  return (
    <article aria-label={g.baseName} className="py-2.5">
      <button
        type="button"
        aria-label={`${g.baseName} 함량별 보기`}
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-2 rounded-md text-left focus-visible:outline-2 focus-visible:outline-ring lg:items-center"
      >
        {/* 휴대폰: 1줄 제품명·함량·상한가, 2줄 제약사·성분. 급여는 예외(비급여 등)만 보인다 */}
        <span className="min-w-0 flex-1 lg:hidden">
          <span className="flex items-baseline gap-2">
            {name}
            {pay !== "급여" && <span className="shrink-0 text-xs text-amber-700 dark:text-amber-400">{pay}</span>}
            <strong className="ml-auto shrink-0 text-sm font-semibold tabular-nums">{price}</strong>
          </span>
          <span className="block truncate text-sm text-muted-foreground">
            {g.company} · {ingredients}
          </span>
        </span>
        {/* PC: 열 이름이 있는 한 줄 */}
        <span className={`hidden min-w-0 flex-1 ${rowColumns}`}>
          {name}
          <span className="truncate text-sm text-muted-foreground">{g.company}</span>
          <span title={ingredients} className="truncate text-sm text-muted-foreground">{ingredients}</span>
          <span>{g.otc && <Badge variant="outline">{g.otc}</Badge>}</span>
          <span>
            {pay === "보험코드 없음" ? (
              <span className="text-xs text-muted-foreground">{pay}</span>
            ) : (
              <Badge variant={pay === "급여" ? "secondary" : "outline"}>{pay}</Badge>
            )}
          </span>
          <strong className="text-right text-sm font-semibold tabular-nums">{price}</strong>
        </span>
        <ChevronDown
          className={`mt-1 size-4 shrink-0 text-muted-foreground transition-transform lg:mt-0 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <div id={detailsId} className="mt-2 flex flex-col gap-2 rounded-lg bg-accent p-3 text-sm">
          <table className="w-full text-left tabular-nums lg:w-[30rem]">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-1 pr-4 font-normal">함량</th>
                <th className="py-1 pr-4 font-normal">급여</th>
                <th className="py-1 pr-4 text-right font-normal">상한가</th>
                <th className="py-1 font-normal">보험코드</th>
              </tr>
            </thead>
            <tbody>
              {g.items.map((i) => (
                <tr key={i.itemSeq}>
                  <td className="py-1 pr-4 font-semibold">{i.strength ? `${i.strength}${i.strengthUnit ?? ""}` : "—"}</td>
                  <td className="py-1 pr-4">{i.payType ?? "보험코드 없음"}</td>
                  <td className="py-1 pr-4 text-right">{formatPrice(i)}</td>
                  <td className="py-1 text-muted-foreground">{i.ediCode ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-muted-foreground">
            {[g.otc && `${g.otc}의약품`, g.className].filter(Boolean).join(" · ")}
          </p>
          {notice && <p className="text-amber-700 dark:text-amber-400">{notice}</p>}
          <p className="text-xs text-muted-foreground">허가 제품명: {g.items.map((i) => i.name).join(" · ")}</p>
          <a href={productReportMailto(g)} className="self-start text-xs text-muted-foreground underline-offset-2 hover:underline">
            정보가 틀렸나요? 신고하기
          </a>
        </div>
      )}
    </article>
  );
}
