"""hospitals 테이블 적재 테스트. 트랜잭션 안에서 넣고 확인한 뒤 되돌린다.

로컬 Supabase: FIELDBOOK_DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
"""
import os

import pytest

from fieldbook_pipeline.bizno.load import load_rows

DB_URL = os.environ.get("FIELDBOOK_DB_URL")
pytestmark = [pytest.mark.db, pytest.mark.skipif(not DB_URL, reason="FIELDBOOK_DB_URL이 없다")]


@pytest.fixture
def conn():
    import psycopg

    with psycopg.connect(DB_URL) as c:
        yield c
        c.rollback()


def db_row(hira_id, name, bizno=None):
    return {
        "hira_id": hira_id, "name": name, "kind": "의원", "depts": "내과", "specialist_depts": "",
        "bizno": bizno, "match_method": "이름+우편번호" if bizno else None, "sido": "서울", "sggu": "강남구",
        "address": "서울특별시 강남구 테헤란로 152", "phone": None, "opened_on": None, "kcomwel_name": None,
    }


def test_replaces_all_rows(conn):
    load_rows(conn, [db_row("old", "예전의원")])
    n = load_rows(conn, [db_row("a", "연세내과의원", "1234567891"), db_row("b", "강남연세내과의원")])
    assert n == 2
    names = [r[0] for r in conn.execute("select name from public.hospitals order by hira_id")]
    assert names == ["연세내과의원", "강남연세내과의원"]


def test_loaded_rows_are_searchable(conn):
    load_rows(conn, [db_row("a", "연세내과의원", "1234567891")])
    [(hira_id, bizno)] = conn.execute("select hira_id, bizno from public.search_hospitals('연세 내과')").fetchall()
    assert (hira_id, bizno) == ("a", "1234567891")
