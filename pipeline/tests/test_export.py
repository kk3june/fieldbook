"""서비스용 CSV(hospitals_with_bizno.csv) 생성의 특성 테스트."""
import csv

from fieldbook_pipeline.bizno.export import COLUMNS, build_rows, write_csv


def rec(name, kind="의원", bizno="1234567890", code="A1"):
    return {
        "암호화요양기호": code, "요양기관명": name, "종별코드명": kind, "시도코드명": "서울",
        "시군구코드명": "강남구", "주소": "서울특별시 강남구", "우편번호": "06236", "전화번호": "02",
        "개설일자": "2020-01-01", "사업자등록번호": bizno, "근로복지공단_사업장명": name,
        "근로복지공단_업종": "일반 의원", "후보수": 1, "매칭방식": "이름+우편번호",
    }


def dept(code, name, specialists):
    return {"암호화요양기호": code, "진료과목코드명": name, "과목별 전문의수": specialists}


def test_drops_pharmacies():
    rows = build_rows([rec("연세내과의원"), rec("예원약국", kind="약국")], [])
    assert [r["요양기관명"] for r in rows] == ["연세내과의원"]


def test_formats_bizno_with_dashes():
    [row] = build_rows([rec("연세내과의원", bizno="1234567890")], [])
    assert row["사업자등록번호"] == "123-45-67890"
    [row] = build_rows([rec("연세내과의원", bizno="")], [])
    assert row["사업자등록번호"] == ""


def test_joins_departments_and_specialist_departments():
    depts = [dept("A1", "내과", "2"), dept("A1", "안과", "0"), dept("A1", "가정의학과", ""), dept("B2", "외과", "1")]
    [row] = build_rows([rec("연세내과의원", code="A1")], depts)
    assert row["진료과목"] == "내과;안과;가정의학과"
    assert row["전문의 진료과"] == "내과"


def test_columns_and_csv_encoding(tmp_path):
    rows = build_rows([rec("연세내과의원")], [])
    assert list(rows[0]) == COLUMNS
    out = tmp_path / "out.csv"
    write_csv(rows, out)
    raw = out.read_bytes()
    assert raw.startswith(b"\xef\xbb\xbf")  # 엑셀에서 한글이 깨지지 않게 BOM을 붙인다
    with open(out, encoding="utf-8-sig", newline="") as f:
        assert next(csv.reader(f)) == COLUMNS


def test_keeps_hira_id_as_first_column():
    # 3단계에서 행정안전부 인허가 데이터와 연결할 고유 키다
    [row] = build_rows([rec("연세내과의원", code="A1")], [])
    assert COLUMNS[0] == "암호화요양기호"
    assert row["암호화요양기호"] == "A1"
