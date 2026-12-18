"""인허가 기록 파일을 DB에 넣고 영업상태를 다시 연결한다.

사용: FIELDBOOK_DB_URL=... uv run python -m fieldbook_pipeline.lofi.sync <파일> [<파일> ...]
파일은 lofi.fetch가 만든 .jsonl, 또는 공공데이터포털의 건강_의원.csv·건강_병원.csv.
"""
import os
import sys
import unicodedata
from pathlib import Path

from .csvfile import read_csv
from .fetch import read_jsonl
from .store import run_link, upsert_licenses


def read_any(path):
    path = Path(path)
    if path.suffix == ".jsonl":
        return read_jsonl(path)
    name = unicodedata.normalize("NFC", path.name)
    if name.endswith("_의원.csv"):
        return read_csv(path, "clinics")
    if name.endswith("_병원.csv"):
        return read_csv(path, "hospitals")
    raise SystemExit(f"{path.name}: 의원인지 병원인지 파일 이름으로 알 수 없다 (건강_의원.csv, 건강_병원.csv)")


def main(*paths):
    import psycopg

    licenses = [lic for p in paths for lic in read_any(p)]
    if not licenses:
        raise SystemExit(f"{', '.join(map(str, paths))}이 비어 있다. 기존 영업상태를 지우지 않도록 멈춘다")
    with psycopg.connect(os.environ["FIELDBOOK_DB_URL"]) as conn:
        upsert_licenses(conn, licenses)
        summary = run_link(conn)
        conn.commit()
    print(f"인허가 기록 {len(licenses):,}건 반영, {summary}")


if __name__ == "__main__":
    main(*sys.argv[1:])
