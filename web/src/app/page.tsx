import type { Metadata } from "next";
import { HospitalSearch } from "@/components/hospital-search";
import { SERVICE_NAME, SITE_URL } from "@/lib/site";

const title = `병원·의원 사업자등록번호 조회 - ${SERVICE_NAME}`;
const description =
  "병원·의원·치과·한의원 이름으로 사업자등록번호(사업자번호)와 휴·폐업 여부를 바로 조회합니다. 전국 약 8만 곳, 제약 영업 거래처 등록에 쓰세요.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "ko_KR", siteName: SERVICE_NAME, url: "/", title, description },
};

const websiteLd = { "@context": "https://schema.org", "@type": "WebSite", name: SERVICE_NAME, url: SITE_URL };

const faq = [
  {
    q: "병원·의원 사업자등록번호는 어떻게 조회하나요?",
    a: "검색창에 병의원 이름을 2글자 이상 입력하세요. 같은 이름이 많으면 “강남 연세내과”처럼 지역을 함께 쓰거나 시도·시군구를 고르면 됩니다. 번호 옆 복사 버튼으로 하이픈 없는 10자리를 바로 복사할 수 있습니다.",
  },
  {
    q: "사업자번호가 “확인 불가”로 나와요.",
    a: "근로복지공단 자료에는 직원을 고용해 보험에 가입한 사업장만 있어서, 직원이 없는 의원이나 최근 개원한 곳은 번호를 찾지 못할 수 있습니다. 전체 병의원 중 약 87%의 번호를 찾을 수 있습니다.",
  },
  {
    q: "휴업·폐업한 병원도 알 수 있나요?",
    a: "행정안전부 의원·병원 인허가 정보로 휴업·폐업을 표시합니다. 휴업·폐업한 곳은 목록에 바로 보이고, 영업 중인지는 줄을 눌러 확인할 수 있습니다.",
  },
  {
    q: "약국 사업자번호도 조회되나요?",
    a: "지금은 병원·의원·치과·한의원만 다룹니다. 약국은 다루지 않습니다.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl lg:max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd) }} />
      <section className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">병원·의원 사업자등록번호 조회</h1>
        <p className="text-muted-foreground">전국 병원·의원·치과·한의원의 사업자등록번호와 영업 상태를 이름으로 찾습니다.</p>
      </section>
      <HospitalSearch />
      <section aria-labelledby="faq" className="mt-6 flex flex-col gap-4 border-t pt-6 text-sm">
        <h2 id="faq" className="text-lg font-semibold">자주 묻는 질문</h2>
        <div className="grid gap-x-10 gap-y-4 lg:grid-cols-2">
          {faq.map(({ q, a }) => (
            <div key={q} className="flex flex-col gap-1">
              <h3 className="font-medium">{q}</h3>
              <p className="text-muted-foreground">{a}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
