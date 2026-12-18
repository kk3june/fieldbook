"""받은 원본(JSON Lines)에서 적재할 행을 만들고 DB에 넣는다."""
import json
import os
from pathlib import Path

import pytest

from fieldbook_pipeline.drug.api import parse_hira_page, parse_mfds_page
from fieldbook_pipeline.drug.load import build_rows, link_summary, load_rows, read_jsonl, write_jsonl

FIXTURES = Path(__file__).parent / "fixtures"
DB_URL = os.environ.get("FIELDBOOK_DB_URL")


def sample():
    details = parse_mfds_page(json.loads((FIXTURES / "drug_detail_page.json").read_text(encoding="utf-8")))[1]
    listings = parse_mfds_page(json.loads((FIXTURES / "drug_list_page.json").read_text(encoding="utf-8")))[1]
    prices = parse_hira_page(json.loads((FIXTURES / "drug_price_page.json").read_text(encoding="utf-8")))[1]
    return details, listings, prices


def test_원본을_JSON_Lines로_저장하고_다시_읽는다(tmp_path):
    items = sample()[0]
    write_jsonl(tmp_path / "d.jsonl", items)
    assert read_jsonl(tmp_path / "d.jsonl") == items


def test_목록의_분류번호를_같은_품목에_붙인다():
    products, _ = build_rows(*sample())
    assert {p["item_seq"]: p["class_no"] for p in products} == {
        "201503658": "02180", "201503659": "02180", "201503660": "02180"}


def test_같은_품목이_두_번_오면_하나만_남긴다():
    details, listings, prices = sample()
    products, _ = build_rows(details + details[:1], listings, prices)
    assert len(products) == 3


def test_삭제된_약가_코드는_넣지_않는다():
    details, listings, prices = sample()
    deleted = {**prices[0], "mdsCd": 999999999, "payTpNm": "삭제"}
    _, rows = build_rows(details, listings, prices + [deleted])
    assert "999999999" not in {r["edi_code"] for r in rows}
    assert len(rows) == len(prices)


db = pytest.mark.skipif(not DB_URL, reason="FIELDBOOK_DB_URL이 없다")


@pytest.fixture
def conn():
    import psycopg

    with psycopg.connect(DB_URL) as c:
        yield c
        c.rollback()


@pytest.mark.db
@db
def test_적재하면_제품과_약가를_통째로_바꾼다(conn):
    products, prices = build_rows(*sample())
    assert load_rows(conn, products, prices) == (3, 3)
    assert load_rows(conn, products[:1], prices[:1]) == (1, 1)
    assert conn.execute("select count(*) from public.products").fetchone()[0] == 1
    assert conn.execute("select count(*) from public.drug_prices").fetchone()[0] == 1
    assert conn.execute("select rows from public.source_loads where source = 'products'").fetchone()[0] == 1


@pytest.mark.db
@db
def test_빈_자료는_적재하지_않는다(conn):
    products, prices = build_rows(*sample())
    load_rows(conn, products, prices)
    with pytest.raises(ValueError):
        load_rows(conn, [], prices)
    with pytest.raises(ValueError):
        load_rows(conn, products, [])
    assert conn.execute("select count(*) from public.products").fetchone()[0] == 3


@pytest.mark.db
@db
def test_보정_기록은_다시_적재해도_남는다(conn):
    products, prices = build_rows(*sample())
    load_rows(conn, products, prices)
    conn.execute("insert into private.product_publication (item_seq, hidden, reason) values ('201503658', true, '점검')")
    load_rows(conn, products, prices)
    assert conn.execute("select hidden from private.product_publication where item_seq = '201503658'").fetchone() == (True,)


@pytest.mark.db
@db
def test_보험코드_연결률을_센다(conn):
    products, prices = build_rows(*sample())
    load_rows(conn, products, prices)
    assert link_summary(conn) == {"정상 품목": 3, "보험코드 있음": 3, "약가 연결": 3, "성분코드 있음": 3}
