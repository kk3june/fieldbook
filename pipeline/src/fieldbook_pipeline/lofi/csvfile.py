"""공공데이터포털 파일데이터(행정안전부_건강_의원 등, CP949 CSV)를 License로 읽는다.

API 하루 요청 한도로 전체를 받기 어려워 초기 적재는 이 파일로 한다.
https://www.data.go.kr/data/15045024/fileData.do
"""
import csv

from .api import _license

# 파일 열 이름 → API 항목 이름
_COLUMNS = {
    "관리번호": "MNG_NO", "사업장명": "BPLC_NM", "의료기관종별명": "MDLCR_INST_BTP_NM", "업태구분명": "BZSTAT_SE_NM",
    "영업상태코드": "SALS_STTS_CD", "영업상태명": "SALS_STTS_NM", "상세영업상태명": "DTL_SALS_STTS_NM",
    "인허가일자": "LCPMT_YMD", "폐업일자": "CLSBIZ_YMD", "휴업시작일자": "TCBIZ_BGNG_YMD", "휴업종료일자": "TCBIZ_END_YMD",
    "도로명주소": "ROAD_NM_ADDR", "지번주소": "LOTNO_ADDR", "도로명우편번호": "ROAD_NM_ZIP", "전화번호": "TELNO",
    "데이터갱신시점": "DAT_UPDT_PNT",
}


def read_csv(path, source):
    with open(path, encoding="cp949", newline="") as f:
        return [_license({api: row.get(col, "").strip() for col, api in _COLUMNS.items()}, source)
                for row in csv.DictReader(f)]
