import type { Metadata } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import "./globals.css";

const pretendard = localFont({
  src: "../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "필드북", template: "%s · 필드북" },
  description: "제약 영업을 위한 현장 업무 도구",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${pretendard.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <header className="mx-auto flex h-14 w-full max-w-3xl items-center px-4">
          <Link href="/" className="text-lg font-bold tracking-tight text-primary">필드북</Link>
        </header>
        {children}
      </body>
    </html>
  );
}
