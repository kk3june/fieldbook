"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const TABS = [
  { href: "/", label: "병의원 사업자번호", match: (p: string) => p === "/" || p.startsWith("/hospital") },
  { href: "/drug", label: "제품 검색", match: (p: string) => p.startsWith("/drug") },
];

function Tabs({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="주 메뉴" className="mx-auto flex w-full max-w-3xl lg:max-w-6xl px-4 text-sm">
      <div className="flex w-full gap-1 border-b">
        {TABS.map((t) => {
          const current = pathname != null && t.match(pathname);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={current ? "page" : undefined}
              className={`-mb-px border-b-2 px-3 py-2 ${current ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function CurrentTabs() {
  return <Tabs pathname={usePathname()} />;
}

// 주소를 읽는 부분은 Suspense 안에 둔다(Cache Components). 그 전에는 같은 메뉴를 표시 없이 보인다
export function SiteNav() {
  return (
    <Suspense fallback={<Tabs pathname={null} />}>
      <CurrentTabs />
    </Suspense>
  );
}
