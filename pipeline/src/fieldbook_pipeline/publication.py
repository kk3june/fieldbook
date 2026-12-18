"""원천 재적재와 분리된 병의원 정정·공개 제외 처리. 운영자 DB 연결로만 실행한다."""
import argparse
import os

from .bizno.kcomwel import valid_bizno


def changes_for(action, number):
    if action == "set-number":
        bizno = (number or "").replace("-", "")
        if not valid_bizno(bizno):
            raise ValueError("검증번호가 맞는 10자리 사업자등록번호가 필요합니다")
        return {"bizno_reviewed": True, "bizno": bizno}
    return {
        "hide": {"hidden": True},
        "restore": {"hidden": False},
        "hide-status": {"hide_status": True},
        "restore-status": {"hide_status": False},
        "withhold-number": {"bizno_reviewed": True, "bizno": None},
        "reset-number": {"bizno_reviewed": False, "bizno": None},
    }[action]


def update_publication(conn, page_id, action, reason, number=None):
    if not reason.strip():
        raise ValueError("확인 근거 또는 처리 사유를 입력하세요")
    changes = changes_for(action, number)
    row = conn.execute("select hira_id from public.hospitals where page_id = %s", (page_id,)).fetchone()
    if not row:
        raise ValueError("해당 병의원을 찾을 수 없습니다")
    columns = ["hira_id", "reason", *changes]
    updates = ", ".join(f"{c} = excluded.{c}" for c in columns if c != "hira_id")
    conn.execute(
        f"insert into private.hospital_publication ({', '.join(columns)}) "
        f"values ({', '.join(['%s'] * len(columns))}) "
        f"on conflict (hira_id) do update set {updates}, reviewed_at = now()",
        [row[0], reason.strip(), *changes.values()],
    )


def main():
    import psycopg

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("page_id", help="병의원 페이지 주소의 10자리 ID")
    parser.add_argument("action", choices=["hide", "restore", "set-number", "withhold-number", "reset-number", "hide-status", "restore-status"])
    parser.add_argument("--reason", required=True, help="요청자 확인·정정 근거. 불필요한 개인정보는 쓰지 않습니다")
    parser.add_argument("--number", help="set-number에 사용할 확인된 사업자번호")
    args = parser.parse_args()
    with psycopg.connect(os.environ["FIELDBOOK_DB_URL"]) as conn:
        update_publication(conn, args.page_id, args.action, args.reason, args.number)
    print("공개 정책을 반영했습니다.")


if __name__ == "__main__":
    main()
