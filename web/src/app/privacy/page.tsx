import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";
import { CONTACT_EMAIL, OPERATOR, SERVICE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "개인정보처리방침" };

export default function Privacy() {
  return (
    <ProsePage title="개인정보처리방침">
      <p>
        {SERVICE_NAME}(운영자 {OPERATOR}, 이하 &ldquo;서비스&rdquo;)는 회원 가입 없이 운영되며, 이용자의 이름·연락처 등
        개인정보를 직접 수집하지 않습니다.
      </p>

      <h2>자동으로 수집되는 정보</h2>
      <ul>
        <li>접속 기록: 접속 IP, 브라우저 정보, 요청 시각. 호스팅 사업자(Vercel)가 서비스 운영과 보안을 위해 처리합니다.</li>
        <li>검색어: 결과를 돌려주기 위해서만 쓰고, 이용자와 연결해 따로 저장하지 않습니다.</li>
        <li>방문 통계: 방문 수와 화면별 조회 수를 쿠키 없이 집계합니다(Vercel Analytics).</li>
      </ul>

      <h2>광고와 쿠키</h2>
      <p>
        Google Analytics 4가 활성화되면 Google은 쿠키를 사용해 페이지 조회, 유입 경로, 기기·브라우저 정보를 수집하고
        서비스 이용 통계를 제공합니다. 브라우저 설정에서 쿠키를 차단하거나{" "}
        <a href="https://tools.google.com/dlpage/gaoptout">Google Analytics 차단 도구</a>를 사용할 수 있습니다.
      </p>
      <p>
        서비스는 Google AdSense 광고를 게재합니다. Google 등 제3자 광고 사업자는 쿠키를 사용해 이용자의 이 사이트 및 다른
        사이트 방문 기록을 바탕으로 광고를 게재할 수 있습니다. 맞춤 광고는{" "}
        <a href="https://adssettings.google.com">Google 광고 설정</a>에서 끌 수 있고, 자세한 내용은{" "}
        <a href="https://policies.google.com/technologies/ads">Google 광고 정책</a>에서 볼 수 있습니다.
      </p>

      <h2>오류 신고</h2>
      <p>
        오류 신고는 이용자의 메일 앱에서 {CONTACT_EMAIL}로 보내집니다. 받은 메일은 신고 처리에만 쓰고, 처리가 끝나면 1년
        안에 삭제합니다.
      </p>

      <h2>문의</h2>
      <p>
        개인정보 관련 문의: {OPERATOR} · <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
      <p>시행일: 2026-12-18</p>
    </ProsePage>
  );
}
