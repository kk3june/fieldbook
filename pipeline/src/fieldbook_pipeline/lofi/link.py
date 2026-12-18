"""심평원 병의원에 행정안전부 인허가 기록을 연결해 영업상태를 정한다.

연결: 기관명+도로명주소(+시군구)가 같은 기록. 도로명주소가 없는 기록만 기관명+시군구(지번주소)로 연결한다.
판정: 전출 기록은 쓰지 않는다. 폐업 기록은 폐업일이 개설일 이후이고 인허가일이 개설일과 30일 안일 때만 쓴다.
(아니면 같은 자리의 이전·다른 사업장 기록일 수 있다. 영업 중인 곳을 폐업으로 잘못 보이는 것이 가장 나쁜 오류다)
남은 기록 중 영업이 하나라도 있으면 영업, 아니면 휴업, 아니면 가장 늦은 폐업일의 폐업.
"""
from collections import defaultdict
from dataclasses import dataclass

from ..bizno.normalize import name_key, road_key, sggu


@dataclass(frozen=True)
class Status:
    status: str  # open | suspended | closed
    closed_on: object
    suspended_from: object
    suspended_to: object
    mng_nos: tuple
    matched_by: str


def _index(licenses):
    by_road, by_district = defaultdict(list), defaultdict(list)
    for lic in licenses:
        if lic.status == "moved":
            continue
        nk, road = name_key(lic.name), road_key(lic.road_address)
        if road:
            by_road[(nk, road, sggu(lic.road_address))].append(lic)
        else:
            by_district[(nk, sggu(lic.lot_address))].append(lic)
    return by_road, by_district


SAME_BUSINESS_DAYS = 30  # 인허가일과 심평원 개설일이 이 안이면 같은 사업장으로 본다


def _other_business(r, opened_on):
    """폐업 기록이 이 병원이 아니라 같은 자리의 이전·다른 사업장 것인지."""
    if r.status != "closed" or not opened_on:
        return False
    if r.closed_on and r.closed_on <= opened_on:  # 개설 전 또는 개설 당일(양도) 폐업
        return True
    return bool(r.licensed_on and abs((r.licensed_on - opened_on).days) > SAME_BUSINESS_DAYS)


def _resolve(records, opened_on, matched_by):
    live = [r for r in records if not _other_business(r, opened_on)]
    if not live:
        return None
    mng_nos = tuple(sorted(r.mng_no for r in live))
    if any(r.status == "open" for r in live):
        return Status("open", None, None, None, mng_nos, matched_by)
    suspended = [r for r in live if r.status == "suspended"]
    if suspended:
        r = max(suspended, key=lambda r: r.suspended_from or r.updated_at.date())
        return Status("suspended", None, r.suspended_from, r.suspended_to, mng_nos, matched_by)
    closed_on = max((r.closed_on for r in live if r.closed_on), default=None)
    return Status("closed", closed_on, None, None, mng_nos, matched_by)


def link_status(hospitals, licenses):
    """hira_id → Status. 연결된 기록이 없으면 결과에 넣지 않는다."""
    by_road, by_district = _index(licenses)
    out = {}
    for h in hospitals:
        nk, addr = name_key(h["name"]), h["address"]
        records, how = by_road.get((nk, road_key(addr), sggu(addr)), []), "이름+도로명주소"
        if not records:
            records, how = by_district.get((nk, sggu(addr)), []), "이름+시군구"
        status = _resolve(records, h.get("opened_on"), how) if records else None
        if status:
            out[h["hira_id"]] = status
    return out
