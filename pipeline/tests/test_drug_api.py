"""식약처 의약품 제품 허가정보·심평원 약가기준정보 응답을 DB 행으로 바꾸는 규칙."""
import datetime as dt
import json
from pathlib import Path

import pytest

from fieldbook_pipeline.drug.api import (
    ApiError,
    company_key,
    fetch_pages,
    ingredient_group,
    parse_hira_page,
    parse_mfds_page,
    price_companies,
    price_row,
    product_row,
    slim_detail,
    split_codes,
)

FIXTURES = Path(__file__).parent / "fixtures"


def load(name):
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def detail(i=0):
    return parse_mfds_page(load("drug_detail_page.json"))[1][i]


def listing(i=0):
    return parse_mfds_page(load("drug_list_page.json"))[1][i]


def test_식약처_응답에서_전체_건수와_품목을_꺼낸다():
    total, items = parse_mfds_page(load("drug_detail_page.json"))
    assert total == 4
    assert [x["ITEM_NAME"] for x in items] == ["로수젯정10/5밀리그램", "로수젯정10/10밀리그램", "로수젯정10/20밀리그램"]


def test_품목이_하나면_목록으로_감싼다():
    data = {"header": {"resultCode": "00"}, "body": {"totalCount": 1, "items": {"item": {"ITEM_SEQ": "1"}}}}
    assert parse_mfds_page(data) == (1, [{"ITEM_SEQ": "1"}])


def test_오류_응답은_예외로_알린다():
    with pytest.raises(ApiError, match="LIMITED"):
        parse_mfds_page({"header": {"resultCode": "22", "resultMsg": "LIMITED NUMBER OF SERVICE REQUESTS EXCEEDS ERROR."}})


def test_심평원_응답에서_전체_건수와_항목을_꺼낸다():
    total, items = parse_hira_page(load("drug_price_page.json"))
    assert total == 4
    assert items[0]["itmNm"] == "로수젯정10/10밀리그램_(1정)"


def test_보험코드_여러_개를_나눈다():
    assert split_codes("645100922,645100932") == ["645100922", "645100932"]
    assert split_codes(" 643507280 ") == ["643507280"]
    assert split_codes(None) == []
    assert split_codes("") == []


def test_제약사_이름은_법인_표기를_빼고_정확히_비교한다():
    assert company_key("한미약품(주)") == company_key("한미약품") == company_key("㈜한미약품") == company_key("주식회사 한미약품")
    assert company_key("(주)종근당") == "종근당"
    assert company_key("종근당바이오(주)") != company_key("(주)종근당")


def test_같은_성분은_성분코드_앞_4자리로_묶는다():
    # 로수바스타틴칼슘 10mg 정제와 20mg 정제는 함량이 달라도 같은 성분이다
    assert ingredient_group("454001ATB") == ingredient_group("454002ATB") == "4540"
    assert ingredient_group(None) is None


def test_허가정보를_제품_행으로_바꾼다():
    row = product_row(detail(), listing())
    assert row["item_seq"] == "201503658"
    assert row["name"] == "로수젯정10/5밀리그램"
    assert row["name_eng"] == "Rosuzet Tab. 10/5mg"
    assert row["company"] == "한미약품(주)"
    assert row["company_key"] == "한미약품"
    assert row["otc"] == "전문"
    assert row["status"] == "정상"
    assert row["permitted_on"] == dt.date(2015, 6, 8)
    assert row["cancelled_on"] is None
    assert row["atc_code"] == "C10BA06"
    assert row["class_no"] == "02180"
    assert row["class_name"] == "동맥경화용제"
    assert row["ingredients"] == ["로수바스타틴칼슘", "에제티미브"]
    assert row["ingredients_eng"] == "Ezetimibe/Rosuvastatin Calcium"
    assert row["edi_codes"] == ["643507280"]
    assert row["image_url"].startswith("https://nedrug.mfds.go.kr/")


def test_효능효과와_용법용량은_원문을_그대로_보관한다():
    row = product_row(detail(), listing())
    raw = detail()
    assert row["ee_doc"] == raw["EE_DOC_DATA"]
    assert row["ud_doc"] == raw["UD_DOC_DATA"]
    assert "이 약은 식사와 관계없이 1일 1회 투여한다." in row["ud_doc"]


def test_취하_품목은_상태와_취하일을_남긴다():
    raw = {**detail(), "CANCEL_NAME": "취하", "CANCEL_DATE": "20240105"}
    row = product_row(raw, None)
    assert row["status"] == "취하"
    assert row["cancelled_on"] == dt.date(2024, 1, 5)
    assert row["class_no"] is None and row["image_url"] is None


def test_일반의약품을_구분한다():
    assert product_row({**detail(), "ETC_OTC_CODE": "일반의약품"}, None)["otc"] == "일반"


def test_약가_항목을_행으로_바꾼다():
    row = price_row(parse_hira_page(load("drug_price_page.json"))[1][0])
    assert row == {
        "edi_code": "643507260",
        "ingredient_code": "640800ATB",
        "item_name": "로수젯정10/10밀리그램_(1정)",
        "company": "한미약품(주)",
        "pay_type": "급여",
        "max_price": 1087,
        "unit": "정",
        "route": "내복",
        "applied_on": dt.date(2025, 9, 1),
    }


def test_상한가가_없는_약가_항목은_빈_값으로_둔다():
    item = {**parse_hira_page(load("drug_price_page.json"))[1][0], "payTpNm": "비급여"}
    del item["mxCprc"]
    assert price_row(item)["max_price"] is None


def test_보험코드는_9자리로_맞춘다():
    item = {**parse_hira_page(load("drug_price_page.json"))[1][0], "mdsCd": 57400051}
    assert price_row(item)["edi_code"] == "057400051"


def test_전체_쪽을_차례로_받는다():
    pages = {
        1: {"header": {"resultCode": "00"}, "body": {"totalCount": 3, "items": [{"ITEM_SEQ": "1"}, {"ITEM_SEQ": "2"}]}},
        2: {"header": {"resultCode": "00"}, "body": {"totalCount": 3, "items": [{"ITEM_SEQ": "3"}]}},
    }
    calls = []

    def get_json(path, params):
        calls.append((path, params["pageNo"]))
        return pages[params["pageNo"]]

    got = list(fetch_pages(get_json, "op", parse_mfds_page, page_size=2))
    assert [x["ITEM_SEQ"] for x in got] == ["1", "2", "3"]
    assert calls == [("op", 1), ("op", 2)]


def test_받은_건수가_전체보다_적으면_멈춘다():
    def get_json(path, params):
        return {"header": {"resultCode": "00"}, "body": {"totalCount": 5, "items": [] if params["pageNo"] > 1 else [{"ITEM_SEQ": "1"}]}}

    with pytest.raises(ApiError, match="1/5"):
        list(fetch_pages(get_json, "op", parse_mfds_page, page_size=1))


def test_전체_건수가_0이면_실패로_본다():
    def get_json(path, params):
        return {"header": {"resultCode": "00"}, "body": {"totalCount": 0, "items": []}}

    with pytest.raises(ApiError, match="0건"):
        list(fetch_pages(get_json, "op", parse_mfds_page, page_size=10))


def test_서버_일시_오류는_같은_쪽을_다시_요청한다():
    busy = {"response": {"header": {"resultCode": 99, "resultMsg": "ResourceLimitException"}, "body": ""}}
    ok = {"response": {"header": {"resultCode": "00"}, "body": {"totalCount": 1, "items": {"item": [{"mdsCd": 1}]}}}}
    answers = [busy, busy, ok]
    waits = []
    got = list(fetch_pages(lambda path, params: answers.pop(0), "op", parse_hira_page, page_size=10, sleep=waits.append))
    assert got == [{"mdsCd": 1}]
    assert len(waits) == 2


def test_서버_오류가_계속되면_멈춘다():
    busy = {"response": {"header": {"resultCode": 99, "resultMsg": "ResourceLimitException"}, "body": ""}}
    with pytest.raises(ApiError, match="ResourceLimit"):
        list(fetch_pages(lambda path, params: busy, "op", parse_hira_page, page_size=10, retries=3, sleep=lambda s: None))


def test_저장할_때_쓰지_않는_필드를_빼도_제품_행은_같다():
    raw = {**detail(), "NB_DOC_DATA": "<DOC>긴 사용상의주의사항</DOC>"}
    assert "NB_DOC_DATA" not in slim_detail(raw)
    assert product_row(slim_detail(raw), listing()) == product_row(raw, listing())


def test_유한회사_표기도_뺀다():
    assert company_key("한국엠에스디(유)") == company_key("한국엠에스디 유한회사") == "한국엠에스디"


def test_조건을_붙여_받고_0건이어도_되는_조회는_빈_목록을_돌려준다():
    seen = []

    def get_json(path, params):
        seen.append(params)
        return {"response": {"header": {"resultCode": "00"}, "body": {"items": "", "totalCount": 0}}}

    assert list(fetch_pages(get_json, "op", parse_hira_page, 500, params={"mnfEntpNm": "없는제약"}, allow_empty=True)) == []
    assert seen == [{"mnfEntpNm": "없는제약", "numOfRows": 500, "pageNo": 1}]


def test_약가는_보험코드가_있는_품목의_제약사별로_조회한다():
    details = [
        {"ENTP_NAME": "(주)종근당", "EDI_CODE": "1"},
        {"ENTP_NAME": "종근당", "EDI_CODE": "2"},
        {"ENTP_NAME": "종근당바이오(주)", "EDI_CODE": "3"},
        {"ENTP_NAME": "보험코드없는제약", "EDI_CODE": None},
    ]
    assert price_companies(details) == ["종근당", "종근당바이오"]


def test_제품_행에_묶음용_이름과_함량_검색어를_넣는다():
    row = product_row(detail(), listing())
    assert (row["base_name"], row["strength"], row["strength_unit"], row["strength_sort"]) == ("로수젯정", "10/5", "mg", [10, 5])
    assert row["ee_key"] and len(row["ee_key"]) == 32
    assert row["search_source"] == "로수젯정10/5밀리그램 로수바스타틴칼슘 에제티미브 Ezetimibe/Rosuvastatin Calcium 한미약품 Rosuzet Tab. 10/5mg"
