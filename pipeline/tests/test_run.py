"""원본 폴더에서 파일을 찾는 동작 테스트."""
import unicodedata

import pytest

from fieldbook_pipeline.bizno.run import find_file


def test_finds_file_whose_name_is_nfd(tmp_path):
    # macOS는 한글 파일명을 자모가 분리된 NFD로 저장하기도 한다
    name = unicodedata.normalize("NFD", "1.병원정보서비스(2026.9.).csv")
    (tmp_path / name).write_text("x")
    assert find_file(tmp_path, "1.병원정보서비스").name == name


def test_finds_nfc_name_and_ignores_other_files(tmp_path):
    (tmp_path / "1.병원정보서비스(2026.9.).csv").write_text("x")
    (tmp_path / "2.약국정보서비스(2026.9.).csv").write_text("x")
    assert find_file(tmp_path, "2.약국정보서비스").name == "2.약국정보서비스(2026.9.).csv"


def test_missing_or_ambiguous_file_is_an_error(tmp_path):
    with pytest.raises(FileNotFoundError):
        find_file(tmp_path, "1.병원정보서비스")
    (tmp_path / "1.병원정보서비스(2026.9.).csv").write_text("x")
    (tmp_path / "1.병원정보서비스(2026.12.).csv").write_text("x")
    with pytest.raises(FileNotFoundError):
        find_file(tmp_path, "1.병원정보서비스")
