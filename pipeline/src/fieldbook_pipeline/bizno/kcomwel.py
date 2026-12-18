"""근로복지공단 고용·산재보험 가입 현황 파일."""
import csv
import re
from pathlib import Path

_EXCLUDED = re.compile(r"(어린이집|노동조합|협의회|연구자|동문회|장학회)")
_MEDICAL_NAME = re.compile(r"(의원|병원|약국|보건)")


def _encoding(path):
    with open(path, "rb") as f:
        return "utf-8-sig" if f.read(3) == b"\xef\xbb\xbf" else "cp949"


def iter_rows(directory):
    """폴더 안 CSV를 이름순으로 읽는다. BOM이 있으면 UTF-8, 없으면 CP949."""
    for path in sorted(Path(directory).glob("*.csv")):
        with open(path, encoding=_encoding(path), errors="replace", newline="") as f:
            reader = csv.reader(f)
            header = [x.strip() for x in next(reader)]
            for row in reader:
                yield dict(zip(header, [x.strip() for x in row]))


def industry_code(row):
    return (row.get("고용보험 업종코드(제11차)") or row.get("고용보험 업종코드", "")).strip()


def industry_name(row):
    return (row.get("고용보험 업종명(제11차)") or row.get("고용보험 업종명", ""))[:15]


_WEIGHTS = (1, 3, 7, 1, 3, 7, 1, 3, 5)


def valid_bizno(bizno):
    """국세청 사업자등록번호 검증번호(10번째 자리)가 맞는지."""
    if len(bizno) != 10 or not bizno.isdigit():
        return False
    d = [int(c) for c in bizno]
    s = sum(a * w for a, w in zip(d, _WEIGHTS)) + d[8] * 5 // 10
    return (10 - s % 10) % 10 == d[9]


def category(row):
    """'med'(병의원), 'pharm'(약국), 매칭 후보가 아니면 None. 번호가 검증을 통과하지 못해도 None."""
    if not valid_bizno(row.get("사업자등록번호", "")):
        return None
    code, name = industry_code(row), row.get("사업장명", "")
    medical = code.startswith("86") or code.startswith("4781") or (code == "" and _MEDICAL_NAME.search(name))
    if not medical or _EXCLUDED.search(name):
        return None
    return "pharm" if code.startswith("4781") else "med"
