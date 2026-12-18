"""원본 공공데이터로 전체 파이프라인을 돌려 이전 결과와 같은지 확인하는 회귀 테스트.

원본 파일은 저장소에 없다. 아래 환경 변수가 있을 때만 돌아간다.
  FIELDBOOK_HIRA_DIR      심평원 전국 병의원 및 약국 현황 압축을 푼 폴더
  FIELDBOOK_KCOMWEL_DIR   근로복지공단 고용·산재보험 가입 현황 압축을 푼 폴더
  FIELDBOOK_REFERENCE_CSV (선택) 이전에 만든 hospitals_with_bizno.csv. 있으면 행 단위로 비교한다
"""
import collections
import csv
import os

import pytest

from fieldbook_pipeline.bizno.run import run

HIRA = os.environ.get("FIELDBOOK_HIRA_DIR")
KCOMWEL = os.environ.get("FIELDBOOK_KCOMWEL_DIR")
REFERENCE = os.environ.get("FIELDBOOK_REFERENCE_CSV")

pytestmark = [
    pytest.mark.golden,
    pytest.mark.skipif(not (HIRA and KCOMWEL), reason="원본 공공데이터 폴더가 지정되지 않았다"),
]


def checksum_ok(bizno):
    d = [int(c) for c in bizno.replace("-", "")]
    w = [1, 3, 7, 1, 3, 7, 1, 3, 5]
    s = sum(a * b for a, b in zip(d, w)) + d[8] * 5 // 10
    return (10 - s % 10) % 10 == d[9]


@pytest.fixture(scope="module")
def result(tmp_path_factory):
    out = tmp_path_factory.mktemp("golden") / "hospitals_with_bizno.csv"
    records, rows = run(HIRA, KCOMWEL, out)
    return records, rows, out


def test_2026_09_match_counts(result):
    records, rows, _ = result
    assert len(records) == 105_749
    methods = collections.Counter(r["매칭방식"] for r in records if r["사업자등록번호"])
    assert methods == {"이름+우편번호": 83_294, "도로명주소+이름일부": 2_990, "이름+시군구": 1_659}
    assert len(rows) == 79_899
    assert sum(1 for r in rows if r["사업자등록번호"]) == 69_271


@pytest.mark.xfail(strict=True, reason="근로복지공단 원본의 임시 번호 555-55-55555가 대구가톨릭대학교병원에 붙는다")
def test_all_numbers_pass_checksum(result):
    _, rows, _ = result
    assert all(checksum_ok(r["사업자등록번호"]) for r in rows if r["사업자등록번호"])


@pytest.mark.skipif(not REFERENCE, reason="비교할 이전 결과 파일이 없다")
def test_same_as_reference_csv(result):
    _, _, out = result
    with open(out, encoding="utf-8-sig", newline="") as a, open(REFERENCE, encoding="utf-8-sig", newline="") as b:
        assert list(csv.reader(a)) == list(csv.reader(b))
