import { HospitalSearch } from "@/components/hospital-search";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl lg:max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <section className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">병의원 사업자등록번호 조회</h1>
        <p className="text-muted-foreground">전국 병원·의원·치과·한의원의 사업자등록번호와 영업 상태를 찾습니다.</p>
      </section>
      <HospitalSearch />
    </main>
  );
}
