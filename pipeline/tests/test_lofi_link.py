"""심평원 병의원 ↔ 행정안전부 인허가 기록 연결과 영업상태 판정 규칙."""
import datetime as dt

from fieldbook_pipeline.lofi.api import License
from fieldbook_pipeline.lofi.link import link_status

D = dt.date


def hosp(hira_id="H1", name="연세내과의원", address="서울특별시 강남구 테헤란로 152, 3층 (역삼동)", opened_on=D(2015, 3, 2)):
    return {"hira_id": hira_id, "name": name, "address": address, "opened_on": opened_on}


def lic(mng_no="M1", name="연세내과의원", status="open", road="서울특별시 강남구 테헤란로 152 (역삼동)",
        lot="서울특별시 강남구 역삼동 737", closed_on=None, susp=(None, None)):
    return License(
        mng_no=mng_no, source="clinics", name=name, kind="의원", status=status, status_detail="",
        licensed_on=D(2015, 3, 1), closed_on=closed_on, suspended_from=susp[0], suspended_to=susp[1],
        road_address=road, lot_address=lot, zip="06236", phone="", updated_at=dt.datetime(2026, 12, 1),
    )


def one(h, licenses):
    return link_status([h], licenses).get(h["hira_id"])


def test_same_name_and_road_address_is_linked():
    st = one(hosp(), [lic()])
    assert (st.status, st.mng_nos, st.matched_by) == ("open", ("M1",), "이름+도로명주소")


def test_name_is_compared_after_normalizing():
    assert one(hosp(name="(의)연세 내과의원"), [lic(name="연세내과의원")]).status == "open"


def test_different_road_address_is_not_linked():
    # 같은 이름의 다른 병원
    assert one(hosp(), [lic(road="서울특별시 강남구 테헤란로 300 (역삼동)")]) is None


def test_license_without_road_address_falls_back_to_name_and_sggu():
    st = one(hosp(), [lic(road="", lot="서울특별시 강남구 역삼동 737")])
    assert (st.status, st.matched_by) == ("open", "이름+시군구")


def test_closure_before_opening_belongs_to_a_previous_business():
    # 같은 자리·같은 이름으로 예전에 폐업한 기록을 지금 병원의 폐업으로 보면 안 된다
    old = lic(status="closed", closed_on=D(2012, 10, 8))
    assert one(hosp(opened_on=D(2015, 3, 2)), [old]) is None


def test_closure_after_opening_is_closed():
    st = one(hosp(opened_on=D(2015, 3, 2)), [lic(status="closed", closed_on=D(2026, 11, 30))])
    assert (st.status, st.closed_on) == ("closed", D(2026, 11, 30))


def test_open_record_wins_over_closed_record():
    st = one(hosp(), [lic("M1", status="closed", closed_on=D(2026, 1, 5)), lic("M2", status="open")])
    assert st.status == "open"
    assert st.mng_nos == ("M1", "M2")


def test_latest_closure_is_used():
    recs = [lic("M1", status="closed", closed_on=D(2020, 1, 1)), lic("M2", status="closed", closed_on=D(2026, 6, 1))]
    assert one(hosp(opened_on=D(2015, 3, 2)), recs).closed_on == D(2026, 6, 1)


def test_suspension_keeps_its_period():
    st = one(hosp(), [lic(status="suspended", susp=(D(2026, 10, 14), D(2026, 12, 31)))])
    assert (st.status, st.suspended_from, st.suspended_to) == ("suspended", D(2026, 10, 14), D(2026, 12, 31))


def test_open_wins_over_suspended():
    recs = [lic("M1", status="suspended", susp=(D(2026, 10, 14), D(2026, 12, 31))), lic("M2", status="open")]
    assert one(hosp(), recs).status == "open"


def test_moved_records_are_ignored():
    assert one(hosp(), [lic(status="moved")]) is None


def test_unknown_opening_date_keeps_closure():
    st = one(hosp(opened_on=None), [lic(status="closed", closed_on=D(2012, 10, 8))])
    assert st.status == "closed"


def test_each_hospital_is_resolved_separately():
    a = hosp("A", "연세내과의원", "서울특별시 강남구 테헤란로 152")
    b = hosp("B", "연세내과의원", "부산광역시 해운대구 센텀로 1")
    recs = [lic("M1"), lic("M2", status="closed", closed_on=D(2026, 5, 1), road="부산광역시 해운대구 센텀로 1",
                         lot="부산광역시 해운대구 우동 1")]
    out = link_status([a, b], recs)
    assert (out["A"].status, out["B"].status) == ("open", "closed")


def test_closure_on_opening_day_belongs_to_a_previous_business():
    # 이전 원장이 폐업한 날 새 원장이 개설하는 양도
    assert one(hosp(opened_on=D(2011, 6, 30)), [lic(status="closed", closed_on=D(2011, 6, 30))]) is None


def test_closure_needs_license_date_matching_opening_date():
    # 인허가일이 개설일과 30일 넘게 다르면 다른 사업장일 수 있어 폐업으로 표시하지 않는다
    far = lic(status="closed", closed_on=D(2024, 10, 1))  # 인허가일 2015-03-01
    assert one(hosp(opened_on=D(2016, 1, 4)), [far]) is None
    near = lic(status="closed", closed_on=D(2024, 10, 1))
    assert one(hosp(opened_on=D(2015, 3, 30)), [near]).status == "closed"
