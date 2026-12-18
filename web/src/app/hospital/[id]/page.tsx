import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/ui/badge";
import { formatBizno, matchNote, statusLabel, type HospitalPage } from "@/lib/hospital";
import { getHospitalPage } from "@/lib/search.server";
import { reportMailto } from "@/lib/site";

// 빌드 때는 만들지 않고 처음 열 때 만든다. Cache Components는 값이 하나 이상 있어야 해서 없는 ID를 하나 둔다
export async function generateStaticParams() {
  return [{ id: "placeholder" }];
}

async function load(props: PageProps<"/hospital/[id]">) {
  const { id } = await props.params;
  const h = await getHospitalPage(id);
  if (!h) notFound();
  return h;
}

export async function generateMetadata(props: PageProps<"/hospital/[id]">): Promise<Metadata> {
  const h = await load(props);
  const status = statusLabel(h);
  const bizno = formatBizno(h.bizno);
  const description = [
    bizno ? `${h.name}(${h.address})의 사업자등록번호는 ${bizno}입니다.` : `${h.name}(${h.address})의 사업자등록번호는 공공데이터에서 확인되지 않습니다.`,
    status && `${status.text}.`,
    h.depts && `진료과: ${h.depts}.`,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    title: `${h.name} 사업자등록번호 - ${h.sido} ${h.sggu}`,
    description,
    alternates: { canonical: `/hospital/${h.pageId}` },
    ...(!h.bizno && { robots: { index: false, follow: true } }),
  };
}

export default async function HospitalPageView(props: PageProps<"/hospital/[id]">) {
  const h = await load(props);
  return <HospitalDetail h={h} />;
}

function HospitalDetail({ h }: { h: HospitalPage }) {
  const status = statusLabel(h);
  const note = matchNote(h.matchMethod, h.bizno);
  const bizno = formatBizno(h.bizno);

  return (
    <main className="mx-auto flex w-full max-w-3xl lg:max-w-6xl flex-1 flex-col [&>*]:max-w-3xl gap-6 px-4 py-8">
      <nav className="text-sm text-muted-foreground">
        <Link href="/" className="underline-offset-2 hover:underline">
          병원·의원 사업자등록번호 조회
        </Link>
      </nav>

      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">{h.name}</h1>
        <p className="text-muted-foreground">
          {h.kind} · {h.sido} {h.sggu}
        </p>
      </header>

      <section className="flex flex-wrap items-center gap-3 rounded-lg bg-accent p-4">
        <span className="text-sm text-muted-foreground">사업자등록번호</span>
        {bizno && h.bizno ? (
          <>
            <strong className="text-2xl font-semibold tabular-nums">{bizno}</strong>
            <CopyButton value={h.bizno} className="ml-auto" />
          </>
        ) : (
          <strong className="text-lg text-muted-foreground">확인 불가</strong>
        )}
      </section>
      {note && <p className={h.matchMethod === "이름+시군구" ? "text-sm text-amber-700 dark:text-amber-400" : "text-sm text-muted-foreground"}>{note}</p>}

      <dl className="grid grid-cols-[5rem_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">영업상태</dt>
        <dd>
          {status ? (
            status.tone === "ok" ? (
              status.text
            ) : (
              <Badge variant={status.tone === "danger" ? "destructive" : "outline"}>{status.text}</Badge>
            )
          ) : (
            "확인 불가"
          )}
        </dd>
        <dt className="text-muted-foreground">주소</dt>
        <dd>{h.address}</dd>
        {h.phone && (
          <>
            <dt className="text-muted-foreground">전화</dt>
            <dd>
              <a href={`tel:${h.phone}`} className="underline-offset-2 hover:underline">
                {h.phone}
              </a>
            </dd>
          </>
        )}
        {h.depts && (
          <>
            <dt className="text-muted-foreground">진료과</dt>
            <dd>{h.depts}</dd>
          </>
        )}
      </dl>

      {h.sameName.length > 0 && (
        <section aria-labelledby="same-name" className="flex flex-col gap-2">
          <h2 id="same-name" className="text-base font-semibold">
            {h.sido} {h.sggu}의 다른 {h.name}
          </h2>
          <ul className="divide-y border-y text-sm">
            {h.sameName.map((o) => (
              <li key={o.pageId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link href={`/hospital/${o.pageId}`} className="underline-offset-2 hover:underline">
                  {o.address}
                </Link>
                <span className="tabular-nums text-muted-foreground">{formatBizno(o.bizno) ?? "번호 확인 불가"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex gap-4 border-t pt-4 text-xs text-muted-foreground">
          <a href={reportMailto(h)} className="underline-offset-2 hover:underline">
            정보가 틀렸나요? 신고하기
          </a>
          <Link href="/" className="underline-offset-2 hover:underline">
            다른 병의원 찾기
          </Link>
      </section>
    </main>
  );
}
