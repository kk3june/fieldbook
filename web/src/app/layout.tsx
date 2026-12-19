import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import Link from "next/link";
import Script from "next/script";
import { SiteFooter } from "@/components/site-footer";
import { SiteNav } from "@/components/site-nav";
import localFont from "next/font/local";
import "./globals.css";

const pretendard = localFont({
  src: "../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

const site = process.env.NEXT_PUBLIC_SITE_URL;
const adClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
const gtmId = process.env.NEXT_PUBLIC_GTM_ID?.trim();

export const metadata: Metadata = {
  ...(site && { metadataBase: new URL(site) }),
  title: { default: "병의원 사업자등록번호 조회 · 필드북", template: "%s · 필드북" },
  description: "전국 병원·의원·치과·한의원의 사업자등록번호와 영업 상태를 이름으로 찾습니다. 제약 영업을 위한 현장 업무 도구.",
  verification: {
    google: "1BVHW-HPx1Xo3RpbmkHUfjjn7yyguCgaYRLMWhebx5U",
    other: { "naver-site-verification": "36474054b9abfdfbb2ddd249157965e3afa721cc" },
  },
  ...(adClient && { other: { "google-adsense-account": adClient } }),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${pretendard.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <header className="mx-auto flex h-14 w-full max-w-3xl lg:max-w-6xl items-center px-4">
          <Link href="/" className="text-lg font-bold tracking-tight text-primary">필드북</Link>
        </header>
        <SiteNav />
        {children}
        <SiteFooter />
        <Analytics />
        {gtmId && /^GTM-[A-Z0-9]+$/.test(gtmId) && (
          <>
            <Script id="gtm-init" strategy="afterInteractive">{`
              window.dataLayer = window.dataLayer || [];
              window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
            `}</Script>
            <Script src={`https://www.googletagmanager.com/gtm.js?id=${gtmId}`} strategy="afterInteractive" />
          </>
        )}
        {adClient && (
          <Script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adClient}`}
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
