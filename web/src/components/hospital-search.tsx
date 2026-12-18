"use client";

import { ChevronDown, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBizno, matchNote, shortDepts, statusLabel, type Hospital, type SearchResult } from "@/lib/hospital";
import { reportMailto } from "@/lib/site";
import { AdSlot } from "./ad-slot";

type Regions = Record<string, string[]>;

// PC(lg 이상)에서 목록 열 너비. 열 이름 줄과 각 줄이 같이 쓴다
const rowColumns = "lg:grid lg:grid-cols-[minmax(0,14rem)_4.5rem_minmax(0,1fr)_9rem_7.5rem] lg:items-center lg:gap-x-4";

const selectClass =
  "h-10 w-full rounded-lg lg:h-12 border border-input bg-background px-3 text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring";

export function HospitalSearch() {
  const [q, setQ] = useState("");
  const [sido, setSido] = useState("");
  const [sggu, setSggu] = useState("");
  const [page, setPage] = useState(1);
  const [regions, setRegions] = useState<Regions>({});
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const reqId = useRef(0);

  const query = q.trim();
  const tooShort = query.replace(/\s/g, "").length < 2;

  useEffect(() => {
    fetch("/api/regions")
      .then((r) => (r.ok ? r.json() : {}))
      .then(setRegions)
      .catch(() => setRegions({}));
  }, []);

  useEffect(() => {
    if (tooShort) return;
    const id = ++reqId.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const p = new URLSearchParams({ q: query, page: String(page) });
        if (sido) p.set("sido", sido);
        if (sggu) p.set("sggu", sggu);
        const res = await fetch(`/api/hospitals/search?${p}`);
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
  }, [query, tooShort, sido, sggu, page]);

  const shown = tooShort ? null : result;
  const shownError = tooShort ? "" : error;
  const pages = shown ? Math.max(1, Math.ceil(shown.total / shown.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <form role="search" className="flex flex-col gap-2 lg:flex-row" onSubmit={(e) => e.preventDefault()}>
        <Input
          type="search"
          aria-label="병의원 이름"
          placeholder="병의원 이름 (예: 강남 연세내과)"
          className="h-12 text-base"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          autoComplete="off"
          autoFocus
        />
        <div className="grid grid-cols-2 gap-2 lg:w-96 lg:shrink-0">
          <select
            aria-label="시도"
            className={selectClass}
            value={sido}
            onChange={(e) => {
              setSido(e.target.value);
              setSggu("");
              setPage(1);
            }}
          >
            <option value="">전국</option>
            {Object.keys(regions).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="시군구"
            className={selectClass}
            value={sggu}
            disabled={!sido}
            onChange={(e) => {
              setSggu(e.target.value);
              setPage(1);
            }}
          >
            <option value="">시군구 전체</option>
            {(regions[sido] ?? []).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </form>

      <AdSlot />

      <section aria-live="polite" aria-busy={loading} className="flex flex-col gap-3">
        {shownError && <p className="py-6 text-center text-muted-foreground">{shownError}</p>}
        {!shownError && !shown && (
          <p className="py-6 text-center text-muted-foreground">병의원 이름을 2글자 이상 입력하세요.</p>
        )}
        {!shownError && shown && shown.total === 0 && (
          <p className="py-6 text-center text-muted-foreground">검색 결과가 없습니다. 이름을 줄이거나 지역을 바꿔 보세요.</p>
        )}
        {!shownError && shown && shown.total > 0 && (
          <>
            <p className="text-sm text-muted-foreground">{shown.total.toLocaleString()}곳</p>
            <div aria-hidden className="hidden gap-2 border-t pt-2 text-xs text-muted-foreground lg:flex">
              <div className={`flex-1 ${rowColumns}`}>
                <span>기관명</span>
                <span>종별</span>
                <span>주소</span>
                <span>사업자번호</span>
                <span>상태</span>
              </div>
              <span className="w-20 shrink-0" />
            </div>
            <ul className="divide-y border-y">
              {shown.items.map((h) => (
                <li key={h.hiraId}>
                  <HospitalRow h={h} />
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

function HospitalRow({ h }: { h: Hospital }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const status = statusLabel(h);
  const note = matchNote(h.matchMethod, h.bizno);
  const bizno = formatBizno(h.bizno);
  const detailsId = `detail-${h.hiraId}`;

  async function copy() {
    if (!h.bizno) return;
    try {
      await navigator.clipboard.writeText(h.bizno);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // 클립보드가 막혀 있어도 번호는 화면에 남아 있다
    }
  }

  return (
    <article aria-label={h.name} className="py-2.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`${h.name} 자세히`}
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => setOpen((v) => !v)}
          className={`flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-md text-left focus-visible:outline-2 focus-visible:outline-ring ${rowColumns}`}
        >
          <span className="font-medium lg:truncate">{h.name}</span>
          <span className="text-xs text-muted-foreground">{h.kind}</span>
          {status && status.tone !== "ok" && (
            <Badge
              variant={status.tone === "danger" ? "destructive" : "outline"}
              className={`lg:order-1 ${status.tone === "warn" ? "border-amber-500 text-amber-700 dark:text-amber-400" : ""}`}
            >
              {status.text}
            </Badge>
          )}
          <span title={h.address} className="basis-full truncate text-sm text-muted-foreground lg:basis-auto">
            {h.address}
          </span>
          <span className="flex basis-full items-center gap-1.5 lg:basis-auto">
            {bizno ? (
              <strong className="text-base font-semibold tabular-nums">{bizno}</strong>
            ) : (
              <span className="text-sm text-muted-foreground">확인 불가</span>
            )}
            {bizno && h.matchMethod === "이름+시군구" && (
              <span className="text-xs text-amber-700 dark:text-amber-400">확인 필요</span>
            )}
            <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </span>
        </button>
        {bizno ? (
          <Button size="sm" variant="outline" aria-label="사업자번호 복사" onClick={copy} className="w-20 shrink-0">
            <Copy />
            {copied ? "복사됨" : "복사"}
          </Button>
        ) : (
          <span className="hidden w-20 shrink-0 lg:block" />
        )}
      </div>
      {open && (
        <div id={detailsId} className="mt-2 flex flex-col gap-1 rounded-lg bg-accent p-3 text-sm">
          <p>
            <span className="text-muted-foreground">영업상태 </span>
            <span>{status ? status.text : "확인 불가"}</span>
          </p>
          {h.depts && <p className="text-muted-foreground">{shortDepts(h.depts)}</p>}
          {h.phone && (
            <p>
              <a href={`tel:${h.phone}`} className="text-muted-foreground underline-offset-2 hover:underline">
                {h.phone}
              </a>
            </p>
          )}
          {note && <p className={h.matchMethod === "이름+시군구" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}>{note}</p>}
          <a href={reportMailto(h)} className="self-start text-xs text-muted-foreground underline-offset-2 hover:underline">
            정보가 틀렸나요? 신고하기
          </a>
        </div>
      )}
    </article>
  );
}
