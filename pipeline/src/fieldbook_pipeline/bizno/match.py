"""심평원 요양기관에 근로복지공단 사업자등록번호를 붙인다.

순서: 기관명+우편번호 → 기관명+시군구 → 도로명주소+기관명 일부. 업종(병의원/약국)이 맞는 후보만 남기고,
후보가 정확히 하나일 때만 번호를 붙인다.
"""
from collections import defaultdict

from .kcomwel import category, industry_name
from .normalize import name_key, road_key, sggu

HIRA_FIELDS = ["암호화요양기호", "요양기관명", "종별코드명", "시도코드명", "시군구코드명", "주소", "우편번호", "전화번호", "개설일자"]


def _index(kcomwel_rows):
    by_name, by_road, meta, cat = defaultdict(set), defaultdict(list), {}, {}
    for k in kcomwel_rows:
        c = category(k)
        if c is None:
            continue
        b, address = k["사업자등록번호"], k.get("사업장주소", "")
        cat[b] = c
        meta[b] = (k.get("사업장명", ""), industry_name(k))
        nk = name_key(k.get("사업장명", ""))
        by_name[(nk, k.get("사업장우편번호", "").zfill(5))].add(b)
        by_name[(nk, sggu(address))].add(b)
        road = road_key(address)
        if road:
            by_road[(road, sggu(address))].append((nk, b))
    return by_name, by_road, meta, cat


def match(hira_rows, kcomwel_rows):
    by_name, by_road, meta, cat = _index(kcomwel_rows)
    out = []
    for h in hira_rows:
        nk, address = name_key(h["요양기관명"]), h["주소"]
        how, cands = "", by_name.get((nk, (h["우편번호"] or "").zfill(5))) or set()
        if cands:
            how = "이름+우편번호"
        else:
            cands = by_name.get((nk, sggu(address))) or set()
            if cands:
                how = "이름+시군구"
        road = road_key(address)
        if not cands and road and len(nk) >= 2:
            cands = {b for kn, b in by_road.get((road, sggu(address)), []) if kn and (nk in kn or kn in nk)}
            if cands:
                how = "도로명주소+이름일부"
        want = "pharm" if h["종별코드명"] == "약국" else "med"
        cands = {b for b in cands if cat.get(b) == want}
        b = next(iter(cands)) if len(cands) == 1 else ""
        out.append({
            **{f: h[f] for f in HIRA_FIELDS},
            "사업자등록번호": b,
            "근로복지공단_사업장명": meta[b][0] if b else "",
            "근로복지공단_업종": meta[b][1] if b else "",
            "후보수": len(cands),
            "매칭방식": how,
        })
    return out
