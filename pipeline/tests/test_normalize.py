"""기관명·주소 정규화의 현재 동작을 고정하는 특성 테스트."""
import pytest

from fieldbook_pipeline.bizno.normalize import name_key, road_key, sggu


@pytest.mark.parametrize(
    "name, expected",
    [
        ("연세내과의원", "연세내과"),  # 끝의 "의원"을 뗀다
        ("예원약국", "예원"),  # 끝의 "약국"을 뗀다
        ("(주)예원", "예원"),  # 법인 표기를 뗀다
        ("㈜메디", "메디"),
        ("(VOM)봄안과의원", "vom봄안과"),  # 앞쪽 괄호는 기호만 지우고 내용은 남긴다
        ("연세 내과 의원(홍길동)", "연세내과"),  # 끝의 괄호(대표자명 등)는 통째로 뗀다
        ("Dr.Kim 피부과의원", "drkim피부과"),  # 공백·마침표 제거, 소문자
        ("의원", "의원"),  # 떼고 나면 빈 문자열이면 원래 값을 쓴다
        ("", ""),
        (None, ""),
        # 알려진 한계: 이름 안의 "의료재단"까지 지워진다. 0단계는 동작 보존이 목표라 그대로 둔다
        ("의료법인 길의료재단 길병원", "길길병원"),
    ],
)
def test_name_key(name, expected):
    assert name_key(name) == expected


@pytest.mark.parametrize(
    "address, expected",
    [
        ("서울특별시 강남구 테헤란로 152, 3층 (역삼동)", "테헤란로 152"),
        ("경기도 성남시 분당구 구미로173번길 82, (구미동)", "구미로173번길 82"),
        ("서울특별시 종로구 대학로 101-1", "대학로 101-1"),
        ("서울특별시  강남구   테헤란로   152", "테헤란로 152"),  # 연속 공백
        ("주소없음", ""),
        (None, ""),
    ],
)
def test_road_key(address, expected):
    assert road_key(address) == expected


@pytest.mark.parametrize(
    "address, expected",
    [
        ("서울특별시 강남구 테헤란로 152", "강남구"),
        ("경기도 성남시 분당구 구미로173번길 82", "성남시"),  # 구가 있는 시는 시까지만
        # 알려진 한계: 세종은 시군구가 없어 도로명이 잡힌다
        ("세종특별자치시 한누리대로 1824", "한누리대로"),
        ("주소없음", ""),
        (None, ""),
    ],
)
def test_sggu(address, expected):
    assert sggu(address) == expected
