"""실제 병의원 데이터로 검색 품질을 재는 회귀 테스트.

번호가 있는 병원을 무작위로 골라 MR이 칠 법한 검색어로 찾았을 때, 그 병원이 몇 번째에 나오는지 본다.
hospitals에 실제 데이터(7만 행 이상)가 적재돼 있을 때만 돈다.
2026-12-18 측정: 지역 필터 99%·시군구+기관명 98%·동+기관명 96%가 1위, 기관명만은 5위 안 87~90%.
"""
import os
import random
import re

import pytest

DB_URL = os.environ.get("FIELDBOOK_DB_URL")
pytestmark = [pytest.mark.db, pytest.mark.skipif(not DB_URL, reason="FIELDBOOK_DB_URL이 없다")]


def short(name):  # "(VOM)봄안과의원" → "봄안과"
    return re.sub(r"(의원|병원)$", "", re.sub(r"\(.*?\)", "", name)).strip() or name


def dong(address):
    m = re.search(r"\(([^,)]+동)", address)
    return m.group(1) if m else ""


@pytest.fixture(scope="module")
def sample():
    import psycopg

    with psycopg.connect(DB_URL) as c:
        if c.execute("select count(*) from public.hospitals").fetchone()[0] < 70_000:
            pytest.skip("실제 데이터가 적재돼 있지 않다")
        rows = c.execute(
            "select hira_id, name, sido, sggu, address from public.hospitals where bizno is not null order by hira_id"
        ).fetchall()
        picked = random.Random(7).sample(rows, 400)
        yield c, picked


def positions(c, picked, make_query):
    out = []
    for h in picked:
        q, sido, sggu = make_query(h)
        ids = [r[0] for r in c.execute("select hira_id from public.search_hospitals(%s, %s, %s, 30, 0)", (q, sido, sggu))]
        out.append(ids.index(h[0]) if h[0] in ids else None)
    return out


def share(pos, within):
    return sum(1 for p in pos if p is not None and p < within) / len(pos)


@pytest.mark.parametrize(
    "label, make_query, top1",
    [
        ("기관명 + 시군구 필터", lambda h: (short(h[1]), h[2], h[3]), 0.95),
        ("시군구 + 기관명", lambda h: (f"{h[3]} {short(h[1])}", None, None), 0.95),
        ("동 + 기관명", lambda h: (f"{dong(h[4])} {short(h[1])}", None, None), 0.90),
    ],
)
def test_name_with_region_is_first(sample, label, make_query, top1):
    c, picked = sample
    assert share(positions(c, picked, make_query), 1) >= top1, label


def test_name_only_is_in_top_five(sample):
    # 같은 이름의 병원이 여러 지역에 있어 1위는 보장하지 않는다. 결과 카드의 지역으로 구분한다
    c, picked = sample
    assert share(positions(c, picked, lambda h: (h[1], None, None)), 5) >= 0.85
