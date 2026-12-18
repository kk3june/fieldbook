import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";
import { CONTACT_EMAIL, OPERATOR, SERVICE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "이용약관" };

export default function Terms() {
  return (
    <ProsePage title="이용약관">
      <p>
        이 약관은 {SERVICE_NAME}(운영자 {OPERATOR}, 이하 &ldquo;서비스&rdquo;)를 이용하는 조건을 정합니다. 서비스를
        이용 조건과 정보의 한계를 안내합니다.
      </p>

      <h2>제공하는 정보</h2>
      <p>
        서비스는 공공데이터포털에 공개된 근로복지공단·건강보험심사평가원·행정안전부 자료를 연결해 병의원의 사업자등록번호와
        영업 상태를 보여 줍니다.
      </p>

      <h2>정보의 정확성</h2>
      <p>
        서비스는 공공데이터를 연결한 결과를 그대로 보여 주며, 정보의 정확성을 보증하지 않습니다. 거래처 등록 등 중요한
        결정 전에는 병의원이 제공한 자료로 번호를 확인하고 국세청 홈택스에서 해당 번호의 사업자 상태를 확인해야 합니다.
        표시된 상태는 의료기관 인허가 기준이며 국세청 사업자 상태와 다를 수 있습니다. 손해배상책임은 관계 법령에 따릅니다.
      </p>
      <h2>정정과 공개 제외</h2>
      <p>
        잘못된 정보의 정정이나 공개 제외는 서비스 안내의 절차에 따라 요청할 수 있습니다. 확인이 필요한 정보는 조사 중 공개를 보류할 수 있습니다.
      </p>

      <h2>금지 행위</h2>
      <ul>
        <li>자동화된 방법으로 대량의 정보를 수집하거나 서비스 운영을 방해하는 행위</li>
        <li>서비스 정보를 이용해 다른 사람의 권리를 침해하는 행위</li>
      </ul>

      <h2>서비스 변경과 약관 변경</h2>
      <p>
        운영자는 서비스 내용을 바꾸거나 중단할 수 있고, 약관을 바꾸면 이 화면에 시행일과 함께 알립니다.
      </p>

      <h2>문의</h2>
      <p>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
      <p>시행일: 2026-12-18</p>
    </ProsePage>
  );
}
