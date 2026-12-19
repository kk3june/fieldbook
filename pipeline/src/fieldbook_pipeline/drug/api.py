"""식약처 의약품 제품 허가정보와 심평원 약가기준정보.

- 식약처 의약품 제품 허가정보(DrugPrdtPrmsnInfoService08)
  상세(getDrugPrdtPrmsnDtlInq08)에 효능효과·용법용량 원문과 보험코드가, 목록(getDrugPrdtPrmsnInq08)에 분류번호와 낱알 사진 주소가 있다.
- 심평원 약가기준정보조회서비스(dgamtCrtrInfoService1.2)
  보험코드별 성분코드·급여 구분·상한가. 삭제된 코드도 함께 온다.
"""
import datetime as dt
import math
import time
import re

from ..lofi.api import ApiError, http_get_json
from .name import doc_key, split_strength

MFDS = {"base": "https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08/", "fixed": (("serviceKey", None), ("type", "json"))}
HIRA = {"base": "https://apis.data.go.kr/B551182/dgamtCrtrInfoService1.2/", "fixed": (("ServiceKey", None), ("_type", "json"))}
MFDS_DETAIL = "getDrugPrdtPrmsnDtlInq08"
MFDS_LIST = "getDrugPrdtPrmsnInq08"
HIRA_PRICE = "getDgamtList"

__all__ = ["ApiError", "http_get_json"]


def _items(body):
    items = body.get("items") or []
    if isinstance(items, dict):
        items = items.get("item") or []
    return [items] if isinstance(items, dict) else items


def _check(header):
    if header and header.get("resultCode", "00") not in ("0", "00"):
        raise ApiError(header.get("resultMsg") or str(header))


def parse_mfds_page(data):
    """식약처 응답 → (전체 건수, 품목 목록)."""
    _check(data.get("header"))
    body = data.get("body") or {}
    return int(body.get("totalCount") or 0), _items(body)


def parse_hira_page(data):
    """심평원 응답 → (전체 건수, 항목 목록)."""
    resp = data.get("response") or {}
    _check(resp.get("header"))
    body = resp.get("body") or {}
    return int(body.get("totalCount") or 0), _items(body)


def _page(get_json, op, parse, params, retries, sleep):
    """한 쪽을 받는다. 응답 안의 오류(심평원 ResourceLimitException 등 서버 일시 오류)는 기다렸다 다시 요청한다."""
    for attempt in range(retries):
        try:
            return parse(get_json(op, params))
        except ApiError:
            if attempt == retries - 1:
                raise
            sleep(10 * (attempt + 1))


def fetch_pages(get_json, op, parse, page_size, on_page=None, retries=8, sleep=time.sleep, params=None, allow_empty=False):
    """op의 모든 쪽을 차례로 받는다. 전체가 0건이거나(allow_empty가 아니면) 다 받기 전에 빈 쪽이 오면 멈춘다(일부만 적재하지 않도록)."""
    got, page, pages = 0, 1, 1
    while page <= pages:
        total, items = _page(get_json, op, parse, {**(params or {}), "numOfRows": page_size, "pageNo": page}, retries, sleep)
        if total == 0:
            if allow_empty:
                return
            raise ApiError(f"{op} 전체가 0건이다")
        pages = math.ceil(total / page_size)
        if not items and page <= pages:
            raise ApiError(f"{op} {page}쪽이 비어 있다({got}/{total}건)")
        if on_page:
            on_page(page, pages)
        yield from items
        got += len(items)
        page += 1


def split_codes(value):
    return [c.strip() for c in (value or "").split(",") if c.strip()]


def company_key(name):
    """법인 표기를 뺀 제약사 이름. 같은 회사인지 정확히 비교할 때 쓴다(종근당 ≠ 종근당바이오)."""
    return re.sub(r"\(주\)|㈜|주식회사|\(유\)|유한회사|\s", "", name or "")


def price_companies(details):
    """약가를 조회할 제약사 이름 목록. 심평원 API는 조건 없이 부르면 0건을 돌려줘서 제약사별로 부른다.
    법인 표기를 뺀 이름으로 부르면 (주)종근당·종근당처럼 표기가 다른 것까지 함께 온다."""
    return sorted({company_key(d["ENTP_NAME"]) for d in details if split_codes(d.get("EDI_CODE"))})


def ingredient_group(code):
    """심평원 성분코드(9자리: 성분 4 + 함량 2 + 투여경로 1 + 제형 2)의 성분 부분."""
    return code[:4] if code else None


def _date(value):
    return dt.datetime.strptime(value, "%Y%m%d").date() if value else None


def _ingredients(value):
    names = [re.sub(r"^\[[^\]]*\]", "", part).strip() for part in (value or "").split("|")]
    return list(dict.fromkeys(n for n in names if n))


def _class(listing):
    m = re.match(r"\[(\d+)\](.*)", (listing or {}).get("PRDUCT_TYPE") or "")
    return (m.group(1), m.group(2).strip()) if m else (None, None)


def product_row(detail, listing):
    """상세 응답 한 품목(과 같은 품목의 목록 응답) → products 행. 효능효과·용법용량은 원문 그대로 둔다."""
    class_no, class_name = _class(listing)
    base_name, strength, strength_unit, strength_sort = split_strength(detail["ITEM_NAME"])
    ingredients = _ingredients(detail.get("MAIN_ITEM_INGR"))
    search_parts = [detail["ITEM_NAME"], *ingredients, detail.get("MAIN_INGR_ENG"), company_key(detail["ENTP_NAME"]), detail.get("ITEM_ENG_NAME")]
    return {
        "item_seq": detail["ITEM_SEQ"],
        "name": detail["ITEM_NAME"],
        "name_eng": detail.get("ITEM_ENG_NAME") or None,
        "company": detail["ENTP_NAME"],
        "company_key": company_key(detail["ENTP_NAME"]),
        "otc": (detail.get("ETC_OTC_CODE") or "")[:2] or None,
        "status": detail.get("CANCEL_NAME") or "정상",
        "permitted_on": _date(detail.get("ITEM_PERMIT_DATE")),
        "cancelled_on": _date(detail.get("CANCEL_DATE")),
        "atc_code": detail.get("ATC_CODE") or None,
        "class_no": class_no,
        "class_name": class_name,
        "ingredients": ingredients,
        "ingredients_eng": detail.get("MAIN_INGR_ENG") or None,
        "material": detail.get("MATERIAL_NAME") or None,
        "chart": detail.get("CHART") or None,
        "storage": detail.get("STORAGE_METHOD") or None,
        "pack_unit": detail.get("PACK_UNIT") or None,
        "edi_codes": split_codes(detail.get("EDI_CODE")),
        "ee_doc": detail.get("EE_DOC_DATA") or None,
        "ud_doc": detail.get("UD_DOC_DATA") or None,
        "changed_on": _date(detail.get("CHANGE_DATE")),
        "image_url": (listing or {}).get("BIG_PRDT_IMG_URL") or None,
        "base_name": base_name,
        "strength": strength,
        "strength_unit": strength_unit,
        "strength_sort": strength_sort,
        "ee_key": doc_key(detail.get("EE_DOC_DATA")),
        "search_source": " ".join(p for p in search_parts if p),
    }


DETAIL_FIELDS = (
    "ITEM_SEQ", "ITEM_NAME", "ITEM_ENG_NAME", "ENTP_NAME", "ETC_OTC_CODE", "CANCEL_NAME", "ITEM_PERMIT_DATE",
    "CANCEL_DATE", "ATC_CODE", "MAIN_ITEM_INGR", "MAIN_INGR_ENG", "MATERIAL_NAME", "CHART", "STORAGE_METHOD",
    "PACK_UNIT", "EDI_CODE", "EE_DOC_DATA", "UD_DOC_DATA", "CHANGE_DATE",
)


def slim_detail(detail):
    """상세 응답에서 product_row가 쓰는 필드만 남긴다. 사용상의주의사항 원문 등이 커서 저장 용량이 50배 차이 난다."""
    return {k: detail[k] for k in DETAIL_FIELDS if k in detail}


def price_row(item):
    """약가기준정보 한 항목 → drug_prices 행."""
    return {
        "edi_code": str(item["mdsCd"]).zfill(9),
        "ingredient_code": item.get("gnlNmCd") or None,
        "item_name": item["itmNm"],
        "company": item.get("mnfEntpNm") or "",
        "pay_type": item["payTpNm"],
        "max_price": item.get("mxCprc"),
        "unit": item.get("unit") or None,
        "route": item.get("injcPthNm") or None,
        "applied_on": _date(str(item["adtStaDd"])) if item.get("adtStaDd") else None,
    }
