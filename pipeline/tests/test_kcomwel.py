"""근로복지공단 파일 읽기와 의료 업종 판별의 특성 테스트."""
from fieldbook_pipeline.bizno.kcomwel import category, iter_rows

HEADER = "사업자등록번호,사업장명,고용보험 업종코드(제11차),사업장우편번호,사업장주소\n"


def test_iter_rows_reads_utf8_bom_and_cp949(tmp_path):
    (tmp_path / "a.csv").write_bytes(("﻿" + HEADER + "1234567890,연세내과의원,86201,06236,서울 강남구\n").encode("utf-8"))
    (tmp_path / "b.csv").write_bytes((HEADER + "2234567890,예원약국,47811,06236,서울 강남구\n").encode("cp949"))
    rows = list(iter_rows(tmp_path))
    assert [r["사업장명"] for r in rows] == ["연세내과의원", "예원약국"]
    assert rows[0]["사업자등록번호"] == "1234567890"


def test_iter_rows_strips_cells(tmp_path):
    # BOM이 없으면 CP949로 읽는다(근로복지공단 원본 3번 파일이 CP949다)
    (tmp_path / "a.csv").write_text(" 사업자등록번호 , 사업장명 \n 1234567890 , 연세내과 \n", encoding="cp949")
    assert list(iter_rows(tmp_path)) == [{"사업자등록번호": "1234567890", "사업장명": "연세내과"}]


def row(name, code, bizno="1234567890"):
    return {"사업자등록번호": bizno, "사업장명": name, "고용보험 업종코드(제11차)": code}


def test_category_medical_and_pharmacy():
    assert category(row("연세내과의원", "86201")) == "med"
    assert category(row("예원약국", "47811")) == "pharm"


def test_category_rejects_other_industries():
    # 예원약국과 이름이 같아지는 건설사가 후보에 들어오지 않아야 한다
    assert category(row("(주)예원", "41221")) is None


def test_category_uses_name_when_code_missing():
    assert category(row("행복한의원", "")) == "med"
    assert category(row("행복상사", "")) is None


def test_category_excludes_non_clinic_names_even_with_medical_code():
    assert category(row("서울대병원 어린이집", "86101")) is None
    assert category(row("보건의료노동조합", "86101")) is None


def test_category_requires_ten_digit_bizno():
    assert category(row("연세내과의원", "86201", bizno="123456789")) is None


def test_category_falls_back_to_old_code_column():
    old = {"사업자등록번호": "1234567890", "사업장명": "연세내과의원", "고용보험 업종코드": "86201"}
    assert category(old) == "med"
