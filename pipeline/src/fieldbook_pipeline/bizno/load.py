"""서비스용 CSV를 DB hospitals 테이블에 넣는다."""
import datetime as dt


def _null(value):
    return value or None


def _short_sggu(sido, sggu):
    return sggu[len(sido):] if sggu.startswith(sido) and len(sggu) > len(sido) else sggu


def to_db_row(r):
    opened = r["개설일자"]
    return {
        "hira_id": r["암호화요양기호"],
        "name": r["요양기관명"],
        "kind": r["종별코드명"],
        "depts": r["진료과목"].replace(";", ", "),
        "specialist_depts": r["전문의 진료과"].replace(";", ", "),
        "bizno": _null(r["사업자등록번호"].replace("-", "")),
        "match_method": _null(r["매칭방식"]),
        "sido": r["시도코드명"],
        "sggu": _short_sggu(r["시도코드명"], r["시군구코드명"]),
        "address": r["주소"],
        "phone": _null(r["전화번호"]),
        "opened_on": dt.date.fromisoformat(opened) if opened else None,
        "kcomwel_name": _null(r["근로복지공단_사업장명"]),
    }


DB_COLUMNS = [
    "hira_id", "name", "kind", "depts", "specialist_depts", "bizno", "match_method",
    "sido", "sggu", "address", "phone", "opened_on", "kcomwel_name",
]


def load_rows(conn, rows):
    """hospitals를 rows로 통째로 바꾼다. 커밋은 호출한 쪽이 한다. 넣은 행 수를 돌려준다."""
    conn.execute("delete from public.hospitals")
    with conn.cursor().copy(f"copy public.hospitals ({', '.join(DB_COLUMNS)}) from stdin") as copy:
        for r in rows:
            copy.write_row([r[c] for c in DB_COLUMNS])
    return len(rows)


def load_csv(path, db_url):
    import csv

    import psycopg

    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = [to_db_row(r) for r in csv.DictReader(f)]
    with psycopg.connect(db_url) as conn:
        n = load_rows(conn, rows)
        conn.commit()
    return n


if __name__ == "__main__":
    import os
    import sys

    n = load_csv(sys.argv[1], os.environ["FIELDBOOK_DB_URL"])
    print(f"hospitals {n:,}행 적재")
