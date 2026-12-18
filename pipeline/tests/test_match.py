"""심평원 요양기관 ↔ 근로복지공단 사업장 매칭의 특성 테스트."""
from fieldbook_pipeline.bizno.match import match


def k(bizno, name, code="86201", zipcode="06236", address="서울특별시 강남구 테헤란로 152"):
    return {
        "사업자등록번호": bizno,
        "사업장명": name,
        "고용보험 업종코드(제11차)": code,
        "고용보험 업종명(제11차)": "일반 의원",
        "사업장우편번호": zipcode,
        "사업장주소": address,
    }


def h(name, kind="의원", zipcode="06236", address="서울특별시 강남구 테헤란로 152, 3층"):
    return {
        "암호화요양기호": "X" + name,
        "요양기관명": name,
        "종별코드명": kind,
        "시도코드명": "서울",
        "시군구코드명": "강남구",
        "주소": address,
        "우편번호": zipcode,
        "전화번호": "02-000-0000",
        "개설일자": "2020-01-01",
    }


def one(hira, kcomwel):
    [rec] = match([hira], kcomwel)
    return rec


def test_name_and_postcode():
    rec = one(h("연세내과의원"), [k("1111111119", "연세내과")])
    assert rec["사업자등록번호"] == "1111111119"
    assert rec["매칭방식"] == "이름+우편번호"
    assert rec["후보수"] == 1
    assert rec["근로복지공단_사업장명"] == "연세내과"
    assert rec["근로복지공단_업종"] == "일반 의원"


def test_postcode_is_zero_padded():
    rec = one(h("연세내과의원", zipcode="6236"), [k("1111111119", "연세내과", zipcode="06236")])
    assert rec["매칭방식"] == "이름+우편번호"


def test_falls_back_to_name_and_sggu():
    rec = one(h("연세내과의원", zipcode="06100"), [k("1111111119", "연세내과의원", zipcode="06236")])
    assert rec["사업자등록번호"] == "1111111119"
    assert rec["매칭방식"] == "이름+시군구"


def test_falls_back_to_road_address_and_partial_name():
    hira = h("연세내과의원", zipcode="06100", address="서울특별시 강남구 테헤란로 152, 3층")
    kc = k("1111111119", "강남연세내과의원", zipcode="06999", address="서울특별시 서초구 테헤란로 152")
    # 시군구가 다르면 도로명 후보도 없다
    assert one(hira, [kc])["사업자등록번호"] == ""
    kc["사업장주소"] = "서울특별시 강남구 테헤란로 152"
    rec = one(hira, [kc])
    assert rec["사업자등록번호"] == "1111111119"
    assert rec["매칭방식"] == "도로명주소+이름일부"


def test_road_fallback_needs_two_letter_name():
    hira = h("가의원", zipcode="06100")  # 정규화하면 한 글자
    kc = k("1111111119", "가나다의원", zipcode="06999")
    assert one(hira, [kc])["사업자등록번호"] == ""


def test_two_candidates_leave_number_empty():
    rec = one(h("연세내과의원"), [k("1111111119", "연세내과"), k("2222222227", "연세내과의원")])
    assert rec["사업자등록번호"] == ""
    assert rec["후보수"] == 2
    assert rec["매칭방식"] == "이름+우편번호"  # 방식은 남는다
    assert rec["근로복지공단_사업장명"] == ""


def test_same_bizno_twice_is_one_candidate():
    rec = one(h("연세내과의원"), [k("1111111119", "연세내과"), k("1111111119", "연세내과")])
    assert rec["사업자등록번호"] == "1111111119"
    assert rec["후보수"] == 1


def test_pharmacy_does_not_match_other_industry():
    rec = one(h("예원약국", kind="약국"), [k("1111111119", "(주)예원", code="41221")])
    assert rec["사업자등록번호"] == ""
    assert rec["매칭방식"] == ""


def test_pharmacy_matches_only_pharmacy_and_clinic_only_clinic():
    kc = [k("1111111119", "행복", code="47811"), k("2222222227", "행복", code="86201")]
    assert one(h("행복약국", kind="약국"), kc)["사업자등록번호"] == "1111111119"
    assert one(h("행복의원"), kc)["사업자등록번호"] == "2222222227"


def test_category_filter_does_not_trigger_fallback():
    # 알려진 한계: 이름+우편번호 후보가 업종 필터로 모두 빠져도 시군구·도로명 단계로 넘어가지 않는다
    hira = h("행복의원")
    kc = [k("1111111119", "행복", code="47811"), k("2222222227", "행복의원", code="86201", zipcode="06999")]
    rec = one(hira, kc)
    assert rec["사업자등록번호"] == ""
    assert rec["후보수"] == 0
    assert rec["매칭방식"] == "이름+우편번호"


def test_output_keeps_hira_fields_in_order():
    rec = one(h("연세내과의원"), [])
    assert list(rec) == [
        "암호화요양기호", "요양기관명", "종별코드명", "시도코드명", "시군구코드명", "주소", "우편번호",
        "전화번호", "개설일자", "사업자등록번호", "근로복지공단_사업장명", "근로복지공단_업종", "후보수", "매칭방식",
    ]


def test_invalid_number_is_not_a_candidate():
    # 이전에는 대구가톨릭대학교병원에 임시 번호 555-55-55555가 붙었다
    rec = one(h("대구가톨릭대학교병원", kind="상급종합"), [k("5555555555", "대구가톨릭대학교병원")])
    assert rec["사업자등록번호"] == ""
    assert rec["후보수"] == 0
