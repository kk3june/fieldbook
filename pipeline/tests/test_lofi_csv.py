"""공공데이터포털 파일(행정안전부_건강_의원 CSV, CP949) 읽기. 초기 전체 적재에 쓴다."""
import datetime as dt
from pathlib import Path

from fieldbook_pipeline.lofi.csvfile import read_csv

FIXTURE = Path(__file__).parent / "fixtures" / "lofi_clinics_file.csv"


def test_reads_cp949_file_into_licenses():
    closed, open_, suspended, moved = read_csv(FIXTURE, "clinics")
    assert closed.mng_no == "PHMA119913000034041100005"
    assert (closed.name, closed.source, closed.kind) == ("춘원당한의원", "clinics", "한의원")
    assert (closed.status, closed.closed_on) == ("closed", dt.date(2006, 6, 24))
    assert closed.licensed_on == dt.date(1991, 4, 16)
    assert closed.road_address == "서울특별시 종로구 돈화문로9길 26 (돈의동)"
    assert closed.lot_address == "서울특별시 종로구 돈의동 78번지"
    assert closed.updated_at == dt.datetime(2026, 5, 11, 22, 30, 27)
    assert open_.status == "open"
    assert (suspended.status, suspended.suspended_from, suspended.suspended_to) == (
        "suspended", dt.date(2026, 4, 1), dt.date(2027, 3, 31))
    assert moved.status == "moved"


def test_reads_file_with_nfd_name(tmp_path):
    import unicodedata

    target = tmp_path / unicodedata.normalize("NFD", "건강_의원.csv")
    target.write_bytes(FIXTURE.read_bytes())
    assert len(read_csv(target, "clinics")) == 4
