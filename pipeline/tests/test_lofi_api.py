"""행정안전부 건강_의원·병원 조회서비스(인허가 데이터) 응답 해석과 페이지 받기."""
import datetime as dt
import json
from pathlib import Path

import pytest

from fieldbook_pipeline.lofi.api import ApiError, fetch_all, parse_page, request_url

PAGE = json.loads((Path(__file__).parent / "fixtures" / "lofi_clinics_page.json").read_text())


def test_parse_page_total_and_items():
    total, licenses = parse_page(PAGE)
    assert total == 4
    assert [x.name for x in licenses] == ["역삼거울의원", "서울대학교병원 강남치과의원", "서울대학교병원 강남의원", "아이유의원"]


def test_parse_license_fields():
    _, licenses = parse_page(PAGE)
    closed, _, open_, suspended = licenses
    assert open_.mng_no == "PHMA120033220033041100553"
    assert open_.status == "open"
    assert open_.licensed_on == dt.date(2003, 8, 18)
    assert open_.closed_on is None
    assert open_.road_address.startswith("서울특별시 강남구 테헤란로 152")
    assert open_.zip == "06236"
    assert open_.updated_at == dt.datetime(2026, 9, 25, 22, 0, 14)
    assert closed.status == "closed"
    assert closed.closed_on == dt.date(2012, 10, 8)
    assert suspended.status == "suspended"
    assert (suspended.suspended_from, suspended.suspended_to) == (dt.date(2026, 10, 14), dt.date(2026, 12, 31))


@pytest.mark.parametrize(
    "code, expected",
    [("01", "open"), ("02", "suspended"), ("03", "closed"), ("04", "closed"), ("05", "moved")],
)
def test_status_codes(code, expected):
    page = json.loads(json.dumps(PAGE))
    page["response"]["body"]["items"]["item"][0]["SALS_STTS_CD"] = code
    assert parse_page(page)[1][0].status == expected


def test_unknown_status_code_is_an_error():
    page = json.loads(json.dumps(PAGE))
    page["response"]["body"]["items"]["item"][0]["SALS_STTS_CD"] = "99"
    with pytest.raises(ValueError):
        parse_page(page)


def test_empty_items():
    page = {"response": {"header": {"resultCode": "0"}, "body": {"totalCount": 0, "items": ""}}}
    assert parse_page(page) == (0, [])


def test_error_response_is_an_error():
    page = {"response": {"header": {"resultCode": "30", "resultMsg": "SERVICE_KEY_IS_NOT_REGISTERED_ERROR"}}}
    with pytest.raises(ApiError, match="SERVICE_KEY_IS_NOT_REGISTERED_ERROR"):
        parse_page(page)


def fake_api(total, per_page_items=100):
    """요청 기록과 함께 total건을 돌려주는 가짜 API. 마지막 페이지를 넘겨도 데이터를 돌려준다(실제 API와 같다)."""
    calls = []
    item = PAGE["response"]["body"]["items"]["item"][2]

    def get_json(path, params):
        calls.append((path, dict(params)))
        page = params["pageNo"]
        start = (page - 1) * params["numOfRows"]
        n = min(params["numOfRows"], max(total - start, 0)) or params["numOfRows"]
        items = [{**item, "MNG_NO": f"M{start + i}"} for i in range(n)]
        return {"response": {"header": {"resultCode": "0"}, "body": {"totalCount": total, "items": {"item": items}}}}

    return get_json, calls


def test_fetch_all_stops_by_total_count():
    get_json, calls = fake_api(250)
    licenses = fetch_all(get_json, "clinics")
    assert [c[1]["pageNo"] for c in calls] == [1, 2, 3]
    assert len(licenses) == 250
    assert all(c[0] == "clinics/info" and c[1]["numOfRows"] == 100 for c in calls)


def test_fetch_all_passes_updated_since():
    get_json, calls = fake_api(5)
    fetch_all(get_json, "hospitals", since=dt.datetime(2026, 12, 17, 0, 0, 0))
    assert calls[0][0] == "hospitals/info"
    assert calls[0][1]["cond[DAT_UPDT_PNT::GTE]"] == "20261217000000"


def test_fetch_all_keeps_latest_record_per_mng_no():
    get_json, _ = fake_api(0)
    item = PAGE["response"]["body"]["items"]["item"][2]

    def get_json(path, params):
        older = {**item, "SALS_STTS_CD": "01", "DAT_UPDT_PNT": "2026-01-01 00:00:00"}
        newer = {**item, "SALS_STTS_CD": "03", "CLSBIZ_YMD": "2026-12-01", "DAT_UPDT_PNT": "2026-12-02 00:00:00"}
        return {"response": {"header": {"resultCode": "0"}, "body": {"totalCount": 2, "items": {"item": [newer, older]}}}}

    [lic] = fetch_all(get_json, "clinics")
    assert lic.status == "closed"


def test_request_url_hides_nothing_but_errors_hide_the_key():
    url = request_url("clinics/info", {"pageNo": 1}, key="SECRET-KEY")
    assert url.startswith("https://apis.data.go.kr/1741000/clinics/info?")
    assert "serviceKey=SECRET-KEY" in url
    err = ApiError.from_failure(url, "SECRET-KEY", "HTTP 500")
    assert "SECRET-KEY" not in str(err)


def test_http_error_message_has_status_and_reason_but_not_key(monkeypatch):
    import io
    import urllib.error

    from fieldbook_pipeline.lofi import api

    body = b'{"OpenAPI_ServiceResponse":{"cmmMsgHeader":{"errMsg":"LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR"}}}'

    def fail(url, timeout):
        raise urllib.error.HTTPError(url, 429, "Too Many Requests", {}, io.BytesIO(body))

    monkeypatch.setattr(api.urllib.request, "urlopen", fail)
    monkeypatch.setattr(api.time, "sleep", lambda s: None)
    with pytest.raises(ApiError) as e:
        api.http_get_json("SECRET-KEY")("clinics/info", {"pageNo": 980})
    msg = str(e.value)
    assert "429" in msg and "LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR" in msg and "pageNo=980" in msg
    assert "SECRET-KEY" not in msg


def test_daily_limit_is_not_retried(monkeypatch):
    import io
    import urllib.error

    from fieldbook_pipeline.lofi import api

    calls = []

    def fail(url, timeout):
        calls.append(url)
        raise urllib.error.HTTPError(url, 429, "Too Many Requests", {}, io.BytesIO(b"{}"))

    monkeypatch.setattr(api.urllib.request, "urlopen", fail)
    monkeypatch.setattr(api.time, "sleep", lambda s: None)
    with pytest.raises(ApiError):
        api.http_get_json("K")("clinics/info", {"pageNo": 1})
    assert len(calls) == 1  # 한도 초과는 다시 시도해도 소용없다


def test_fetch_all_reports_progress():
    get_json, _ = fake_api(250)
    seen = []
    fetch_all(get_json, "clinics", on_page=lambda page, pages: seen.append((page, pages)))
    assert seen == [(1, 3), (2, 3), (3, 3)]
