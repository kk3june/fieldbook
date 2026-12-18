"""인허가 기록 저장과 영업상태 연결을 DB에서 확인한다. 트랜잭션 안에서 하고 되돌린다."""
import datetime as dt
import os

import pytest

from fieldbook_pipeline.lofi.api import License
from fieldbook_pipeline.lofi.store import run_link, upsert_licenses

DB_URL = os.environ.get("FIELDBOOK_DB_URL")
pytestmark = [pytest.mark.db, pytest.mark.skipif(not DB_URL, reason="FIELDBOOK_DB_URL이 없다")]
D = dt.date


@pytest.fixture
def conn():
    import psycopg

    with psycopg.connect(DB_URL) as c:
        c.execute("delete from public.hospitals")
        c.execute("delete from public.medical_licenses")
        c.execute("delete from public.hospital_status")
        yield c
        c.rollback()


def lic(mng_no, status="open", closed_on=None, updated=dt.datetime(2026, 12, 1)):
    return License(
        mng_no=mng_no, source="clinics", name="연세내과의원", kind="의원", status=status, status_detail="",
        licensed_on=D(2015, 3, 1), closed_on=closed_on, suspended_from=None, suspended_to=None,
        road_address="서울특별시 강남구 테헤란로 152 (역삼동)", lot_address="", zip="06236", phone="",
        updated_at=updated,
    )


def test_upsert_inserts_then_updates(conn):
    assert upsert_licenses(conn, [lic("M1")]) == 1
    upsert_licenses(conn, [lic("M1", "closed", D(2026, 12, 10), dt.datetime(2026, 12, 11))])
    assert conn.execute("select status, closed_on from public.medical_licenses where mng_no = 'M1'").fetchone() == (
        "closed", D(2026, 12, 10))


def test_run_link_writes_status_shown_in_search(conn):
    conn.execute(
        "insert into public.hospitals (hira_id, name, kind, sido, sggu, address, opened_on) values "
        "('H1', '연세내과의원', '의원', '서울', '강남구', '서울특별시 강남구 테헤란로 152, 3층', '2015-03-02'), "
        "('H2', '강남치과의원', '치과의원', '서울', '강남구', '서울특별시 강남구 테헤란로 200', '2015-03-02')"
    )
    upsert_licenses(conn, [lic("M1", "closed", D(2026, 11, 30))])
    summary = run_link(conn)
    assert summary == {"hospitals": 2, "linked": 1, "open": 0, "suspended": 0, "closed": 1}
    row = conn.execute("select status, closed_on from public.search_hospitals('연세내과')").fetchone()
    assert row == ("closed", D(2026, 11, 30))


def test_run_link_replaces_previous_result(conn):
    conn.execute(
        "insert into public.hospital_status (hira_id, status, mng_nos, matched_by) values ('OLD', 'open', '{}', 'x')"
    )
    run_link(conn)
    assert conn.execute("select count(*) from public.hospital_status").fetchone()[0] == 0
