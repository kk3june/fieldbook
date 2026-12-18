"""식약처 허가정보(상세·목록)와 심평원 약가기준정보 전체를 받아 JSON Lines로 저장한다(상세는 쓰는 필드만).

사용: DATA_GO_KR_KEY=... uv run python -m fieldbook_pipeline.drug.fetch <저장 폴더> [파일 이름 ...]
파일 이름(mfds_detail.jsonl 등)을 주면 그 자료만 다시 받는다.
원본을 남겨 두면 변환 규칙을 바꿔도 다시 받지 않고 적재할 수 있다.
"""
import os
import shutil
import sys
from pathlib import Path

from .api import HIRA, HIRA_PRICE, MFDS, MFDS_DETAIL, MFDS_LIST, fetch_pages, http_get_json, parse_hira_page, parse_mfds_page, price_companies, slim_detail
from .load import FILES, read_jsonl, write_jsonl


def main(folder, *only):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    key = os.environ["DATA_GO_KR_KEY"]
    mfds = http_get_json(key, retries=6, timeout=120, **MFDS)
    hira = http_get_json(key, retries=10, timeout=180, **HIRA)  # 심평원은 ResourceLimitException과 긴 지연이 잦다
    jobs = [
        (FILES[0], mfds, MFDS_DETAIL, parse_mfds_page, 100, slim_detail),
        (FILES[1], mfds, MFDS_LIST, parse_mfds_page, 500, dict),
    ]
    for name, get_json, op, parse, size, keep in jobs:
        if only and name not in only:
            continue
        progress = lambda p, n, op=op: p % 20 == 0 and print(f"{op} {p}/{n}쪽", flush=True)
        items = [keep(x) for x in fetch_pages(get_json, op, parse, size, on_page=progress)]
        write_jsonl(folder / name, items)
        print(f"{name}: {len(items):,}건", flush=True)
    if not only or FILES[2] in only:
        companies = price_companies(read_jsonl(folder / FILES[0]))
        parts = folder / "hira_price.parts"  # 심평원 서버 오류로 멈춰도 받은 제약사는 다시 받지 않는다
        parts.mkdir(exist_ok=True)
        items = []
        for i, company in enumerate(companies, 1):
            part = parts / f"{company.replace('/', '_')}.jsonl"
            if not part.exists():
                got = list(fetch_pages(hira, HIRA_PRICE, parse_hira_page, 500, params={"mnfEntpNm": company}, allow_empty=True))
                write_jsonl(part, got)
            items += read_jsonl(part)
            if i % 50 == 0:
                print(f"{HIRA_PRICE} {i}/{len(companies)}개사 {len(items):,}건", flush=True)
        write_jsonl(folder / FILES[2], items)
        print(f"{FILES[2]}: {len(companies)}개사 {len(items):,}건", flush=True)
        shutil.rmtree(parts)


if __name__ == "__main__":
    main(*sys.argv[1:])
