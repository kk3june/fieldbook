"""제품명에서 함량을 떼어 같은 제품의 함량을 한 줄로 묶는 규칙과, 효능효과 비교 키."""
import pytest

from fieldbook_pipeline.drug.name import doc_key, split_strength


@pytest.mark.parametrize("name, expected", [
    ("뉴스타틴알정10밀리그램(로수바스타틴칼슘)", ("뉴스타틴알정", "10", "mg", [10])),
    ("뉴스타틴알정2.5밀리그램(로수바스타틴칼슘)", ("뉴스타틴알정", "2.5", "mg", [2.5])),
    ("대웅로수바스타틴정10밀리그램(로수바스타틴칼슘(미분화))", ("대웅로수바스타틴정", "10", "mg", [10])),
    ("심바틴정20밀리그람(수출명:Austin)(심바스타틴)", ("심바틴정", "20", "mg", [20])),
    ("로수젯정10/5밀리그램", ("로수젯정", "10/5", "mg", [10, 5])),
    ("타이레놀정500밀리그람", ("타이레놀정", "500", "mg", [500])),
    ("케프란점안액0.025%", ("케프란점안액", "0.025", "%", [0.025])),
    ("세파졸린나트륨주1그램", ("세파졸린나트륨주", "1", "g", [1])),
    ("뉴스토정10mg(로수바스타틴칼슘)", ("뉴스토정", "10", "mg", [10])),
    ("아이브이에프엠주150아이유(메노트로핀)", ("아이브이에프엠주", "150", "IU", [150])),
    ("칼리돈정50단위(칼리디노게나제)", ("칼리돈정", "50", "단위", [50])),
    ("로피바주사2밀리그램/밀리리터(로피바카인염산염수화물)", ("로피바주사", "2", "mg/mL", [2])),
])
def test_제품명_끝의_함량을_뗀다(name, expected):
    assert split_strength(name) == expected


@pytest.mark.parametrize("name, base", [
    ("뉴로스틴정(로수바스타틴칼슘)", "뉴로스틴정"),
    ("판콜에이내복액", "판콜에이내복액"),
    ("비타500", "비타500"),  # 단위 없는 숫자는 이름의 일부일 수 있어 떼지 않는다
    ("주사용나파타트50", "주사용나파타트50"),
])
def test_함량이_없으면_이름만_정리한다(name, base):
    assert split_strength(name) == (base, None, None, [])


def test_함량순_정렬_키는_숫자로_비교한다():
    keys = [split_strength(n)[3] for n in ["로수젯정10/20밀리그램", "로수젯정10/2.5밀리그램", "로수젯정10/10밀리그램", "로수젯정10/5밀리그램"]]
    assert sorted(keys) == [[10, 2.5], [10, 5], [10, 10], [10, 20]]


def doc(*articles):
    body = "".join(f'<ARTICLE title="{t}"><PARAGRAPH><![CDATA[{p}]]></PARAGRAPH></ARTICLE>' for t, p in articles)
    return f'<DOC title="효능효과" type="EE"><SECTION title="">{body}</SECTION></DOC>'


def test_번호_매김과_띄어쓰기만_다른_효능효과는_같다고_본다():
    a = doc(("가. 고콜레스테롤혈증", "식이요법의 보조제"), ("나. 고중성지방혈증", ""))
    b = doc(("1) 고콜레스테롤혈증", "식이요법의&nbsp;보조제"), ("2)  고중성지방혈증", ""))
    assert doc_key(a) == doc_key(b)


def test_적응증이_다르면_효능효과가_다르다고_본다():
    a = doc(("1. 원발성 고콜레스테롤혈증", ""), ("2. 동형접합 가족성 고콜레스테롤혈증", ""))
    b = doc(("1. 원발성 고콜레스테롤혈증", ""))
    assert doc_key(a) != doc_key(b)


def test_효능효과가_없으면_키도_없다():
    assert doc_key(None) is None
    assert doc_key("") is None
