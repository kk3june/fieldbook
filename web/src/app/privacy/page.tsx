import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";
import { CONTACT_EMAIL, OPERATOR, SERVICE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "개인정보처리방침" };

export default function Privacy() {
  return (
    <ProsePage title="개인정보처리방침">
      <p>
        {SERVICE_NAME}(운영자 {OPERATOR}, 이하 &ldquo;서비스&rdquo;)는 회원 가입 없이 운영됩니다.
        접속 과정의 정보와 문의·오류 신고를 위해 이용자가 보낸 정보를 아래 목적에 따라 처리합니다.
      </p>

      <h2>자동으로 수집되는 정보</h2>
      <ul>
        <li>접속 기록: 접속 IP, 브라우저 정보, 요청 시각. 호스팅 사업자(Vercel)가 서비스 운영과 보안을 위해 처리합니다.</li>
        <li>검색어: 결과를 돌려주기 위해서만 쓰고, 이용자와 연결해 따로 저장하지 않습니다.</li>
        <li>방문 통계: Vercel Analytics로 페이지 주소, 접속 기기·브라우저, 유입 경로 등의 방문 정보를 쿠키 없이 집계합니다. 쿠키를 사용하지 않아도 요청 정보가 통계 처리에 사용됩니다.</li>
      </ul>

      <h2>광고와 쿠키</h2>
      <p>
        Google Analytics 4가 활성화되면 Google은 쿠키를 사용해 페이지 조회, 유입 경로, 기기·브라우저 정보를 수집하고
        서비스 이용 통계를 제공합니다. 브라우저 설정에서 쿠키를 차단하거나{" "}
        <a href="https://tools.google.com/dlpage/gaoptout">Google Analytics 차단 도구</a>를 사용할 수 있습니다.
      </p>
      <p>
        서비스는 광고 설정이 활성화된 경우 Google AdSense 광고를 게재합니다. Google 등 제3자 광고 사업자는 쿠키를 사용해 이용자의 이 사이트 및 다른
        사이트 방문 기록을 바탕으로 광고를 게재할 수 있습니다. 맞춤 광고는{" "}
        <a href="https://adssettings.google.com">Google 광고 설정</a>에서 끌 수 있고, 자세한 내용은{" "}
        <a href="https://policies.google.com/technologies/ads">Google 광고 정책</a>에서 볼 수 있습니다.
      </p>

      <h2>오류 신고</h2>
      <p>
        오류 신고와 정정·삭제 요청은 이용자의 메일 앱에서 {CONTACT_EMAIL}로 보내집니다. 발신 이메일 주소, 메일 내용과
        이용자가 첨부한 자료는 요청 확인·처리와 결과 회신에 사용하고, 처리가 끝나면 1년 안에 메일과 첨부파일을 삭제합니다.
        주민등록번호 등 처리에 불필요한 개인정보는 보내지 마세요.
      </p>

      <h2>공공데이터로 제공하는 병의원 정보</h2>
      <p>
        근로복지공단·건강보험심사평가원·행정안전부에서 공개한 기관명, 주소, 업무 전화번호, 진료과, 사업자등록번호,
        의료기관 인허가 상태를 거래처 식별을 위해 연결해 제공합니다. 대표자 이름은 별도 항목으로 수집하지 않습니다.
        원천 자료는 정기적으로 갱신하며, 확인된 정정·공개 제외 기록은 재노출 방지를 위해 원천 자료와 분리해 관리합니다.
      </p>

      <h2>열람·정정·삭제·처리정지 요청</h2>
      <p>
        이용자 또는 병의원 정보의 당사자·정당한 대리인은 아래 문의 메일로 요청할 수 있습니다. 요청 범위와 본인·대리인 권한을
        필요한 최소한의 자료로 확인하고, 원칙적으로 요청일로부터 10일 이내에 처리 결과를 안내합니다. 요청을 거절하는 경우에는
        이유와 이의제기 방법을 함께 안내합니다. 이의제기는 같은 메일로 접수합니다.
      </p>

      <h2>문의</h2>
      <p>
        개인정보 관련 문의: {OPERATOR} · <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
      <p>시행일: 2026-12-18</p>
    </ProsePage>
  );
}
