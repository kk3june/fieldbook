"""제품명에서 함량을 떼고(같은 제품의 함량을 한 줄로 묶기 위해), 효능효과 원문을 비교할 키를 만든다."""
import hashlib
import re

_TAIL_PAREN = re.compile(r"\([^()]*(\([^()]*\))?[^()]*\)$")  # 끝의 괄호(성분·수출명 표기). 한 겹 안쪽 괄호까지
_STRENGTH = re.compile(r"^(.+?)(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)*)\s*(mg/mL|mg|μg|g|mL|ml|%|IU|단위)$")
_UNITS = [("밀리그램", "mg"), ("밀리그람", "mg"), ("마이크로그램", "μg"), ("마이크로그람", "μg"), ("밀리리터", "mL"), ("아이유", "IU")]


def split_strength(name):
    """제품명 → (함량을 뗀 이름, 함량, 단위, 정렬용 숫자 목록). 끝에 단위가 붙은 숫자가 없으면 함량은 None."""
    s = name.strip()
    while _TAIL_PAREN.search(s):
        s = _TAIL_PAREN.sub("", s).strip()
    for word, unit in _UNITS:
        s = s.replace(word, unit)
    s = re.sub(r"(\d)\s*그[램람]$", r"\1g", s)
    m = _STRENGTH.match(s)
    if not m:
        return s, None, None, []
    strength = m.group(2)
    return m.group(1).strip(), strength, m.group(3), [float(x) for x in strength.split("/")]


def doc_key(doc):
    """효능효과 원문(XML)의 비교 키. 태그·번호 매김(1. 가. 1) ①)·띄어쓰기·기호 차이는 같은 내용으로 본다."""
    if not doc:
        return None
    text = re.sub(r"<!\[CDATA\[(.*?)\]\]>", r" \1 ", doc, flags=re.S)
    text = re.sub(r'<ARTICLE title="([^"]*)"', r" \1 ", text)
    text = re.sub(r"<[^>]+>|&nbsp;", " ", text)
    text = re.sub(r"(^|\s)(\d+\.|\d+\)|[가-하]\.|[가-하]\)|[①-⑳])", " ", text)
    text = re.sub(r"[\s\W_]+", "", text)
    return hashlib.md5(text.encode()).hexdigest() if text else None
