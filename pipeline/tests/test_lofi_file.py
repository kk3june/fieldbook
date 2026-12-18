"""받은 인허가 기록을 JSON Lines로 저장하고 다시 읽는다."""
import datetime as dt

from fieldbook_pipeline.lofi.api import License
from fieldbook_pipeline.lofi.fetch import read_jsonl, write_jsonl


def test_roundtrip(tmp_path):
    lic = License(
        mng_no="M1", source="clinics", name="연세내과의원", kind="의원", status="suspended", status_detail="휴업",
        licensed_on=dt.date(2015, 3, 1), closed_on=None, suspended_from=dt.date(2026, 10, 14),
        suspended_to=dt.date(2026, 12, 31), road_address="서울특별시 강남구 테헤란로 152", lot_address="",
        zip="06236", phone="", updated_at=dt.datetime(2026, 12, 1, 22, 0, 14),
    )
    path = tmp_path / "licenses.jsonl"
    write_jsonl(path, [lic])
    assert read_jsonl(path) == [lic]


def test_sync_refuses_empty_file(tmp_path):
    # 받기에 실패해 빈 파일로 연결하면 기존 영업상태가 모두 지워진다
    import pytest

    from fieldbook_pipeline.lofi.sync import main

    path = tmp_path / "licenses.jsonl"
    path.write_text("")
    with pytest.raises(SystemExit, match="비어 있다"):
        main(str(path))


def test_read_any_picks_reader_by_file(tmp_path):
    import shutil
    from pathlib import Path

    import pytest

    from fieldbook_pipeline.lofi.sync import read_any

    fixture = Path(__file__).parent / "fixtures" / "lofi_clinics_file.csv"
    clinics = tmp_path / "건강_의원.csv"
    hospitals = tmp_path / "건강_병원.csv"
    other = tmp_path / "건강_의료법인.csv"
    for p in (clinics, hospitals, other):
        shutil.copy(fixture, p)
    assert {x.source for x in read_any(clinics)} == {"clinics"}
    assert {x.source for x in read_any(hospitals)} == {"hospitals"}
    with pytest.raises(SystemExit, match="의원인지 병원인지"):
        read_any(other)
