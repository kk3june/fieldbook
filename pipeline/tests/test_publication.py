import pytest

from fieldbook_pipeline.publication import changes_for, update_publication


def test_set_number_checks_checksum():
    assert changes_for("set-number", "208-82-01633") == {"bizno_reviewed": True, "bizno": "2088201633"}
    with pytest.raises(ValueError):
        changes_for("set-number", "5555555555")


@pytest.mark.parametrize("reason", ["", "   "])
def test_reason_is_required_before_opening_transaction(reason):
    with pytest.raises(ValueError):
        update_publication(None, "33112ee14e", "hide", reason)


@pytest.mark.db
def test_controls_survive_reload_and_keep_other_flags():
    import os
    import psycopg

    url = os.environ.get("FIELDBOOK_DB_URL")
    if not url:
        pytest.skip("FIELDBOOK_DB_URL가 필요하다")
    with psycopg.connect(url) as conn:
        try:
            conn.execute("insert into public.hospitals (hira_id, name, kind, sido, sggu, address) values ('publication-test', '공개정책테스트의원', '의원', '서울', '강남구', '테스트주소')")
            page_id = conn.execute("select page_id from public.hospitals where hira_id = 'publication-test'").fetchone()[0]
            update_publication(conn, page_id, "hide", "요청자 확인 후 제외")
            update_publication(conn, page_id, "set-number", "등록증 대조", "208-82-01633")
            assert conn.execute("select hidden, bizno from private.hospital_publication where hira_id = 'publication-test'").fetchone() == (True, "2088201633")
            conn.execute("delete from public.hospitals where hira_id = 'publication-test'")
            conn.execute("insert into public.hospitals (hira_id, name, kind, sido, sggu, address) values ('publication-test', '공개정책테스트의원', '의원', '서울', '강남구', '테스트주소')")
            assert conn.execute("select * from public.hospital_page(%s)", (page_id,)).fetchone() is None
            update_publication(conn, page_id, "restore", "재공개 확인")
            assert conn.execute("select bizno from public.hospital_page(%s)", (page_id,)).fetchone()[0] == "2088201633"
        finally:
            conn.rollback()
