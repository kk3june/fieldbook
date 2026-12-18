import Link from "next/link";
import { CONTACT_EMAIL, SOURCES } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mx-auto mt-8 flex w-full max-w-3xl lg:max-w-6xl flex-col gap-2 border-t px-4 py-6 text-xs text-muted-foreground">
      <p>
        출처: {SOURCES.map((s) => `${s.name} (${s.asOf})`).join(", ")}. 공공데이터를 연결한 결과라 실제와 다를 수 있으니,
        거래처 등록 전에 병의원에 번호를 확인하고 국세청 홈택스에서 해당 번호의 사업자 상태를 확인하세요.
      </p>
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        <Link href="/about" className="hover:underline">서비스 안내</Link>
        <Link href="/privacy" className="hover:underline">개인정보처리방침</Link>
        <Link href="/terms" className="hover:underline">이용약관</Link>
        <a href={`mailto:${CONTACT_EMAIL}`} className="hover:underline">{CONTACT_EMAIL}</a>
      </p>
    </footer>
  );
}
