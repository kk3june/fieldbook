"""받아 둔 인허가 파일을 DB에 넣고 영업상태를 다시 연결한다.

사용: FIELDBOOK_DB_URL=... uv run python -m fieldbook_pipeline.lofi.sync data/licenses.jsonl
"""
import os
import sys

from .fetch import read_jsonl
from .store import run_link, upsert_licenses


def main(path):
    import psycopg

    licenses = read_jsonl(path)
    if not licenses:
        raise SystemExit(f"{path}이 비어 있다. 기존 영업상태를 지우지 않도록 멈춘다")
    with psycopg.connect(os.environ["FIELDBOOK_DB_URL"]) as conn:
        upsert_licenses(conn, licenses)
        summary = run_link(conn)
        conn.commit()
    print(f"인허가 기록 {len(licenses):,}건 반영, {summary}")


if __name__ == "__main__":
    main(sys.argv[1])
