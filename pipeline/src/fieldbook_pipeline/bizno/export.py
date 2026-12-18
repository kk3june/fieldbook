"""매칭 결과를 서비스용 CSV로 만든다. 약국은 뺀다."""
import csv
from collections import defaultdict

COLUMNS = ["암호화요양기호", "요양기관명", "종별코드명", "진료과목", "전문의 진료과", "사업자등록번호", "매칭방식", "시도코드명", "시군구코드명", "주소", "전화번호", "개설일자", "근로복지공단_사업장명"]


def _dashed(bizno):
    return f"{bizno[:3]}-{bizno[3:5]}-{bizno[5:]}" if bizno else ""


def build_rows(records, dept_rows):
    depts = defaultdict(list)
    for d in dept_rows:
        depts[d["암호화요양기호"]].append((d["진료과목코드명"], int(d["과목별 전문의수"] or 0)))
    rows = []
    for r in records:
        if r["종별코드명"] == "약국":
            continue
        d = depts.get(r["암호화요양기호"], [])
        row = {**r, "진료과목": ";".join(n for n, _ in d), "전문의 진료과": ";".join(n for n, c in d if c > 0), "사업자등록번호": _dashed(r["사업자등록번호"])}
        rows.append({c: row.get(c, "") for c in COLUMNS})
    return rows


def write_csv(rows, path):
    """엑셀에서 한글이 깨지지 않게 BOM을 붙인 UTF-8로 쓴다."""
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(COLUMNS)
        w.writerows([r[c] for c in COLUMNS] for r in rows)
