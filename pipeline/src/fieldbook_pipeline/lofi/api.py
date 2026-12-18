"""행정안전부 건강_의원·병원 조회서비스(지방행정 인허가 데이터).

https://www.data.go.kr/data/15154874/openapi.do (의원), 15154458 (병원). 매일 갱신, 2일 전 기준.
마지막 페이지를 넘겨 요청해도 데이터를 돌려주므로 페이지 수는 totalCount로 정한다.
"""
import datetime as dt
import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass

BASE = "https://apis.data.go.kr/1741000/"
PAGE_SIZE = 100  # API 최대값

STATUS = {"01": "open", "02": "suspended", "03": "closed", "04": "closed", "05": "moved"}


class ApiError(RuntimeError):
    @classmethod
    def from_failure(cls, url, key, reason):
        return cls(f"{reason}: {url.replace(key, '***') if key else url}")


@dataclass(frozen=True)
class License:
    mng_no: str
    source: str  # clinics | hospitals
    name: str
    kind: str
    status: str  # open | suspended | closed | moved
    status_detail: str
    licensed_on: dt.date | None
    closed_on: dt.date | None
    suspended_from: dt.date | None
    suspended_to: dt.date | None
    road_address: str
    lot_address: str
    zip: str
    phone: str
    updated_at: dt.datetime


def _date(value):
    return dt.date.fromisoformat(value) if value else None


def _license(item, source):
    code = item["SALS_STTS_CD"]
    if code not in STATUS:
        raise ValueError(f"알 수 없는 영업상태코드 {code!r} ({item.get('SALS_STTS_NM')})")
    return License(
        mng_no=item["MNG_NO"],
        source=source,
        name=item["BPLC_NM"],
        kind=item.get("MDLCR_INST_BTP_NM") or item.get("BZSTAT_SE_NM", ""),
        status=STATUS[code],
        status_detail=item.get("DTL_SALS_STTS_NM", ""),
        licensed_on=_date(item.get("LCPMT_YMD")),
        closed_on=_date(item.get("CLSBIZ_YMD")),
        suspended_from=_date(item.get("TCBIZ_BGNG_YMD")),
        suspended_to=_date(item.get("TCBIZ_END_YMD")),
        road_address=item.get("ROAD_NM_ADDR", ""),
        lot_address=item.get("LOTNO_ADDR", ""),
        zip=item.get("ROAD_NM_ZIP", ""),
        phone=item.get("TELNO", ""),
        updated_at=dt.datetime.fromisoformat(item["DAT_UPDT_PNT"]),
    )


def parse_page(data, source="clinics"):
    """응답 JSON → (전체 건수, License 목록)."""
    resp = data.get("response", {})
    header = resp.get("header") or data.get("OpenAPI_ServiceResponse", {}).get("cmmMsgHeader", {})
    if header.get("resultCode", "0") not in ("0", "00"):
        raise ApiError(header.get("resultMsg") or header.get("errMsg") or str(header))
    body = resp.get("body") or {}
    items = body.get("items") or {}
    items = items.get("item", []) if isinstance(items, dict) else []
    if isinstance(items, dict):
        items = [items]
    return int(body.get("totalCount") or 0), [_license(i, source) for i in items]


def _error_message(http_error):
    try:
        header = json.loads(http_error.read().decode("utf-8"))["OpenAPI_ServiceResponse"]["cmmMsgHeader"]
        return header.get("errMsg", "")
    except Exception:
        return ""


def request_url(path, params, key, base=BASE, fixed=(("serviceKey", None), ("returnType", "json"))):
    """fixed의 값이 None인 이름에 인증키를 넣는다. 기관마다 키 이름과 응답 형식 이름이 다르다."""
    return base + path + "?" + urllib.parse.urlencode({**{k: key if v is None else v for k, v in fixed}, **params})


def http_get_json(key, retries=4, timeout=60, **url_options):
    """실제 API를 부르는 get_json(path, params). 오류 메시지에서 인증키를 가린다."""

    def get_json(path, params):
        url = request_url(path, params, key, **url_options)
        for attempt in range(retries):
            try:
                with urllib.request.urlopen(url, timeout=timeout) as r:
                    return json.loads(r.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                reason = f"HTTP {e.code} {_error_message(e)}".strip()
                if e.code == 429 or attempt == retries - 1:  # 일일 한도 초과는 다시 시도해도 소용없다
                    raise ApiError.from_failure(url, key, reason) from None
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
                if attempt == retries - 1:
                    raise ApiError.from_failure(url, key, type(e).__name__) from None
            time.sleep(3 * (attempt + 1))

    return get_json


def fetch_all(get_json, source, since=None, on_page=None):
    """source(clinics|hospitals)의 전체 또는 since 이후 갱신분. 관리번호마다 가장 최근 기록만 남긴다."""
    params = {"numOfRows": PAGE_SIZE}
    if since:
        params["cond[DAT_UPDT_PNT::GTE]"] = since.strftime("%Y%m%d%H%M%S")
    latest = {}
    page, pages = 1, 1
    while page <= pages:
        total, licenses = parse_page(get_json(f"{source}/info", {**params, "pageNo": page}), source)
        pages = math.ceil(total / PAGE_SIZE)
        if on_page:
            on_page(page, pages)
        for lic in licenses:
            if lic.mng_no not in latest or lic.updated_at > latest[lic.mng_no].updated_at:
                latest[lic.mng_no] = lic
        page += 1
    return list(latest.values())
