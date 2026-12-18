import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl lg:max-w-6xl flex-1 flex-col [&>*]:max-w-3xl items-start gap-3 px-4 py-16">
      <h1 className="text-2xl font-bold tracking-tight">페이지를 찾을 수 없습니다</h1>
      <p className="text-muted-foreground">주소가 바뀌었거나 삭제된 병의원 페이지일 수 있습니다.</p>
      <Link href="/" className="text-primary underline-offset-2 hover:underline">
        병의원 사업자등록번호 조회로 가기
      </Link>
    </main>
  );
}
