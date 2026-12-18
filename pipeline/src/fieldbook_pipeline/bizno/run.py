"""원본 폴더 두 개로 hospitals_with_bizno.csv를 만든다.

사용: uv run python -m fieldbook_pipeline.bizno.run <심평원 폴더> <근로복지공단 폴더> <출력 CSV>
"""
import csv
import sys
import unicodedata
from collections import Counter
from pathlib import Path

from . import kcomwel
from .export import build_rows, write_csv
from .match import match


def find_file(directory, prefix):
    """이름이 prefix로 시작하는 CSV 하나. 파일명이 NFD여도 찾는다."""
    found = [p for p in Path(directory).iterdir() if p.suffix == ".csv" and unicodedata.normalize("NFC", p.name).startswith(prefix)]
    if len(found) != 1:
        raise FileNotFoundError(f"{directory}에서 '{prefix}'로 시작하는 CSV가 {len(found)}개다")
    return found[0]


def _read_hira(directory, prefix):
    path = find_file(directory, prefix)
    with open(path, encoding="cp949", errors="replace", newline="") as f:
        return list(csv.DictReader(f))


def run(hira_dir, kcomwel_dir, out_path):
    hira = _read_hira(hira_dir, "1.병원정보서비스") + _read_hira(hira_dir, "2.약국정보서비스")
    records = match(hira, kcomwel.iter_rows(kcomwel_dir))
    rows = build_rows(records, _read_hira(hira_dir, "5.의료기관별상세정보서비스_03_진료과목정보"))
    write_csv(rows, out_path)
    return records, rows


if __name__ == "__main__":
    records, rows = run(*sys.argv[1:4])
    matched = sum(1 for r in rows if r["사업자등록번호"])
    print(f"요양기관 {len(records):,}곳, 병의원 {len(rows):,}곳 중 번호 {matched:,}곳 ({matched / len(rows):.1%})")
    print(Counter(r["매칭방식"] for r in records if r["사업자등록번호"]))
