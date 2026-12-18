"""서비스용 CSV 행을 DB hospitals 행으로 바꾸는 규칙."""
import datetime as dt

import pytest

from fieldbook_pipeline.bizno.load import to_db_row


def csv_row(**over):
    row = {
        "암호화요양기호": "A1", "요양기관명": "연세내과의원", "종별코드명": "의원", "진료과목": "내과;안과",
        "전문의 진료과": "내과", "사업자등록번호": "123-45-67891", "매칭방식": "이름+우편번호", "시도코드명": "서울",
        "시군구코드명": "강남구", "주소": "서울특별시 강남구 테헤란로 152", "전화번호": "02-1",
        "개설일자": "2014-01-02", "근로복지공단_사업장명": "연세내과",
    }
    return {**row, **over}


def test_maps_columns():
    assert to_db_row(csv_row()) == {
        "hira_id": "A1", "name": "연세내과의원", "kind": "의원", "depts": "내과, 안과", "specialist_depts": "내과",
        "bizno": "1234567891", "match_method": "이름+우편번호", "sido": "서울", "sggu": "강남구",
        "address": "서울특별시 강남구 테헤란로 152", "phone": "02-1", "opened_on": dt.date(2014, 1, 2),
        "kcomwel_name": "연세내과",
    }


def test_empty_values_become_null():
    row = to_db_row(csv_row(사업자등록번호="", 매칭방식="", 개설일자="", 전화번호="", 근로복지공단_사업장명=""))
    assert (row["bizno"], row["match_method"], row["opened_on"], row["phone"], row["kcomwel_name"]) == (None,) * 5


@pytest.mark.parametrize(
    "sido, sggu, expected",
    [
        ("서울", "강남구", "강남구"),
        ("대구", "대구수성구", "수성구"),  # 심평원 시군구명이 시도명으로 시작하면 뗀다
        ("경기", "성남분당구", "성남분당구"),
        ("세종시", "세종시", "세종시"),  # 떼고 나면 빈 문자열이면 그대로 둔다
    ],
)
def test_short_sggu(sido, sggu, expected):
    assert to_db_row(csv_row(시도코드명=sido, 시군구코드명=sggu))["sggu"] == expected
