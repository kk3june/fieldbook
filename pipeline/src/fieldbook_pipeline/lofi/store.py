"""인허가 기록과 영업상태를 DB에 저장한다. 커밋은 호출한 쪽이 한다."""
import dataclasses
from collections import Counter

from .api import License
from .link import link_status

LICENSE_COLUMNS = [f.name for f in dataclasses.fields(License)]


def upsert_licenses(conn, licenses):
    """관리번호 기준으로 넣거나 바꾼다. 넣은 행 수를 돌려준다."""
    cols = ", ".join(LICENSE_COLUMNS)
    updates = ", ".join(f"{c} = excluded.{c}" for c in LICENSE_COLUMNS if c != "mng_no")
    sql = (
        f"insert into public.medical_licenses ({cols}) values ({', '.join(['%s'] * len(LICENSE_COLUMNS))}) "
        f"on conflict (mng_no) do update set {updates}"
    )
    with conn.cursor() as cur:
        cur.executemany(sql, [[getattr(lic, c) for c in LICENSE_COLUMNS] for lic in licenses])
    return len(licenses)


def _licenses(conn):
    with conn.cursor() as cur:
        cur.execute(f"select {', '.join(LICENSE_COLUMNS)} from public.medical_licenses")
        return [License(*row) for row in cur]


def _hospitals(conn):
    with conn.cursor() as cur:
        cur.execute("select hira_id, name, address, opened_on from public.hospitals")
        return [dict(zip(("hira_id", "name", "address", "opened_on"), row)) for row in cur]


def run_link(conn):
    """모든 병의원의 영업상태를 다시 계산해 hospital_status를 통째로 바꾼다."""
    hospitals = _hospitals(conn)
    statuses = link_status(hospitals, _licenses(conn))
    conn.execute("delete from public.hospital_status")
    cols = ["hira_id", "status", "closed_on", "suspended_from", "suspended_to", "mng_nos", "matched_by"]
    with conn.cursor().copy(f"copy public.hospital_status ({', '.join(cols)}) from stdin") as copy:
        for hira_id, s in statuses.items():
            copy.write_row([hira_id, s.status, s.closed_on, s.suspended_from, s.suspended_to, list(s.mng_nos), s.matched_by])
    counts = Counter(s.status for s in statuses.values())
    return {"hospitals": len(hospitals), "linked": len(statuses),
            "open": counts["open"], "suspended": counts["suspended"], "closed": counts["closed"]}
