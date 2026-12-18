"""기관명·주소를 매칭용 키로 바꾼다."""
import re

_CORP = r"(의료법인|재단법인|사회복지법인|학교법인|사단법인|의료재단|\(의\)|\(재\)|\(사\)|\(학\)|\(주\)|주식회사|㈜)"
_SYMBOLS = r"[\s\(\)\[\]（）·.,\-_&/'\"]"
_ROAD = re.compile(r"([가-힣0-9]+(?:로|길))\s?(\d+(?:-\d+)?)")


def name_key(name):
    """끝 괄호·법인 표기·기호를 지우고 소문자로 바꾼 뒤 끝의 '의원'·'약국'을 뗀다."""
    n = re.sub(r"\([^)]*\)$", "", (name or "").strip())
    n = re.sub(_CORP, "", n)
    n = re.sub(_SYMBOLS, "", n).lower()
    return re.sub(r"(의원|약국)$", "", n) or n


def road_key(address):
    """도로명과 건물번호. 예: '테헤란로 152'."""
    m = _ROAD.search(re.sub(r"\s+", " ", address or ""))
    return f"{m.group(1)} {m.group(2)}" if m else ""


def sggu(address):
    """주소의 두 번째 낱말. 세종처럼 시군구가 없으면 도로명이 잡힌다."""
    t = (address or "").split()
    return t[1] if len(t) > 1 else ""
