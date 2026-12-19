"""받은 원본(JSON Lines)을 products·drug_prices에 통째로 넣는다.

사용: FIELDBOOK_DB_URL=... uv run python -m fieldbook_pipeline.drug.load <fetch가 만든 폴더>
"""
import json
import os
import sys
from pathlib import Path

from .api import price_row, product_row

PRODUCT_COLUMNS = [
    "item_seq", "name", "name_eng", "company", "company_key", "otc", "status", "permitted_on", "cancelled_on",
    "atc_code", "class_no", "class_name", "ingredients", "ingredients_eng", "material", "chart", "storage",
    "pack_unit", "edi_codes", "ee_doc", "ud_doc", "changed_on", "image_url",
    "base_name", "strength", "strength_unit", "strength_sort", "ee_key", "search_source",
]
PRICE_COLUMNS = ["edi_code", "ingredient_code", "item_name", "company", "pay_type", "max_price", "unit", "route", "applied_on"]
FILES = ("mfds_detail.jsonl", "mfds_list.jsonl", "hira_price.jsonl")


def write_jsonl(path, items):
    with open(path, "w", encoding="utf-8") as f:
        for item in items:
            f.write(json.dumps(item, ensure_ascii=False) + "\n")


def read_jsonl(path):
    with open(path, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def build_rows(details, listings, prices):
    """원본 → (제품 행, 약가 행). 같은 품목·보험코드가 여러 번 오면 마지막 것을 쓴다. 삭제된 보험코드는 뺀다."""
    by_seq = {x["ITEM_SEQ"]: x for x in listings}
    products = {d["ITEM_SEQ"]: product_row(d, by_seq.get(d["ITEM_SEQ"])) for d in details}
    rows = {r["edi_code"]: r for r in map(price_row, prices) if r["pay_type"] != "삭제"}
    return list(products.values()), list(rows.values())


def _copy(conn, table, columns, rows):
    conn.execute(f"delete from public.{table}")
    with conn.cursor().copy(f"copy public.{table} ({', '.join(columns)}) from stdin") as copy:
        for r in rows:
            copy.write_row([r[c] for c in columns])
    conn.execute(
        "insert into public.source_loads (source, rows) values (%s, %s) "
        "on conflict (source) do update set rows = excluded.rows, loaded_at = now()",
        (table, len(rows)),
    )


def load_rows(conn, products, prices):
    """두 테이블을 바꾼다. 커밋은 호출한 쪽이 한다. 어느 한쪽이 비면 기존 자료를 지우지 않도록 멈춘다."""
    if not products or not prices:
        raise ValueError("제품 또는 약가 자료가 비어 있다. 기존 자료를 지우지 않도록 멈춘다")
    _copy(conn, "products", PRODUCT_COLUMNS, products)
    _copy(conn, "drug_prices", PRICE_COLUMNS, prices)
    return len(products), len(prices)


def link_summary(conn):
    """정상 품목 중 보험코드가 있는 것, 그중 약가·성분코드와 연결되는 것의 수."""
    row = conn.execute("""
        select count(*),
               count(*) filter (where cardinality(p.edi_codes) > 0),
               count(*) filter (where exists (select 1 from public.drug_prices d where d.edi_code = any(p.edi_codes))),
               count(*) filter (where exists (select 1 from public.drug_prices d
                                              where d.edi_code = any(p.edi_codes) and d.ingredient_code is not null))
        from public.products p where p.status = '정상'
    """).fetchone()
    return dict(zip(["정상 품목", "보험코드 있음", "약가 연결", "성분코드 있음"], row))


def main(folder):
    import psycopg

    folder = Path(folder)
    details, listings, prices = (read_jsonl(folder / name) for name in FILES)
    products, price_rows = build_rows(details, listings, prices)
    with psycopg.connect(os.environ["FIELDBOOK_DB_URL"]) as conn:
        n = load_rows(conn, products, price_rows)
        summary = link_summary(conn)
        conn.commit()
    print(f"제품 {n[0]:,}개, 약가 {n[1]:,}개 적재. {summary}")


if __name__ == "__main__":
    main(sys.argv[1])
