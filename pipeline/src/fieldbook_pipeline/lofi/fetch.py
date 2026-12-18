"""인허가 기록을 받아 JSON Lines로 저장한다.

사용: DATA_GO_KR_KEY=... uv run python -m fieldbook_pipeline.lofi.fetch data/licenses.jsonl [YYYYMMDDHHMMSS]
두 번째 인자를 주면 그 시점 이후 갱신분만 받는다.
"""
import dataclasses
import datetime as dt
import json
import os
import sys

from .api import License, fetch_all, http_get_json

_DATES = {"licensed_on", "closed_on", "suspended_from", "suspended_to"}


def _jsonable(lic):
    return {k: (v.isoformat() if isinstance(v, (dt.date, dt.datetime)) else v) for k, v in dataclasses.asdict(lic).items()}


def _license(d):
    d = {k: (dt.date.fromisoformat(v) if k in _DATES and v else v) for k, v in d.items()}
    d["updated_at"] = dt.datetime.fromisoformat(d["updated_at"])
    return License(**d)


def write_jsonl(path, licenses):
    with open(path, "w", encoding="utf-8") as f:
        for lic in licenses:
            f.write(json.dumps(_jsonable(lic), ensure_ascii=False) + "\n")


def read_jsonl(path):
    with open(path, encoding="utf-8") as f:
        return [_license(json.loads(line)) for line in f if line.strip()]


def main(out_path, since=None):
    get_json = http_get_json(os.environ["DATA_GO_KR_KEY"])
    since = dt.datetime.strptime(since, "%Y%m%d%H%M%S") if since else None
    licenses = []
    for source in ("clinics", "hospitals"):
        got = fetch_all(get_json, source, since,
                        on_page=lambda p, n: p % 50 == 0 and print(f"{source} {p}/{n}쪽", flush=True))
        print(f"{source}: {len(got):,}건", flush=True)
        licenses += got
    write_jsonl(out_path, licenses)


if __name__ == "__main__":
    main(*sys.argv[1:3])
