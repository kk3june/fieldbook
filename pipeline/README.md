# pipeline

공공데이터를 받아 서비스용 데이터를 만드는 Python 코드. 테스트는 pytest로 돌린다.

병의원 번호 보정·공개 제외는 [정보 정정 운영 절차](../docs/정보정정운영.md)의 `fieldbook_pipeline.publication` 명령으로 처리한다. 원천 행만 고치면 다음 적재 때 복구되므로 별도 공개 정책을 사용한다.

```bash
cd pipeline
uv sync
uv run pytest            # 단위 테스트 (원본 파일 없이 돈다)
FIELDBOOK_DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres uv run pytest -m db   # 로컬 Supabase 적재 테스트
```

## 병의원 사업자등록번호 (`fieldbook_pipeline.bizno`)

심평원 요양기관 목록에 근로복지공단 사업장의 사업자등록번호를 붙여 `hospitals_with_bizno.csv`를 만든다. 약국은 뺀다.

### 원본 파일

저장소에 넣지 않는다. 공공데이터포털에서 받아 압축을 푼다.

| 원본 | 공공데이터포털 | 기준 | 갱신 |
| --- | --- | --- | --- |
| 건강보험심사평가원_전국 병의원 및 약국 현황 | [15051059](https://www.data.go.kr/data/15051059/fileData.do) | 2026-09-30 | 분기, 다음 등록 예정 2027-02-03 |
| 근로복지공단_고용·산재보험 가입 현황 | [15002150](https://www.data.go.kr/data/15002150/fileData.do) | 2025-12-31 | 연 1회, 다음 등록 예정 2027-04-30 |

심평원 폴더에서는 `1.병원정보서비스`, `2.약국정보서비스`, `5.의료기관별상세정보서비스_03_진료과목정보`로 시작하는 CSV를 쓴다(CP949). 근로복지공단 폴더의 CSV는 모두 읽는다(BOM이 있으면 UTF-8, 없으면 CP949).

### 만들기

```bash
uv run python -m fieldbook_pipeline.bizno.run <심평원 폴더> <근로복지공단 폴더> data/hospitals_with_bizno.csv
```

### DB에 넣기

`hospitals` 테이블을 CSV 내용으로 통째로 바꾼다. 테이블과 검색 함수는 `supabase/migrations/`에 있다.

```bash
FIELDBOOK_DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres \
uv run python -m fieldbook_pipeline.bizno.load data/hospitals_with_bizno.csv
```

### 매칭 규칙

1. 기관명+우편번호 → 기관명+시군구 → 도로명주소+기관명 일부 순으로 후보를 찾는다.
2. 근로복지공단 쪽은 의료(86xxx)·약국(4781x) 업종만 후보로 쓴다. 업종코드가 비어 있으면 이름에 의원·병원·약국·보건이 있을 때만 쓴다.
3. 병의원은 의료 업종끼리, 약국은 약국 업종끼리만 맞춘다.
4. 사업자등록번호 검증번호(10번째 자리)가 맞지 않는 번호는 후보에서 뺀다. 원본에 임시 번호 555-55-55555가 있다.
5. 후보가 정확히 하나일 때만 번호를 붙인다.

알려진 한계는 `tests/test_normalize.py`, `tests/test_match.py`에 "알려진 한계"로 표시했다.

### 회귀 테스트

원본으로 전체를 돌려 2026-09 기준 결과(요양기관 105,749곳, 병의원 79,899곳 중 69,270곳 번호)와 같은지 본다. 모든 번호가 검증번호를 통과하는지도 본다.

```bash
FIELDBOOK_HIRA_DIR=<심평원 폴더> FIELDBOOK_KCOMWEL_DIR=<근로복지공단 폴더> \
FIELDBOOK_REFERENCE_CSV=<이전 결과 CSV, 선택> uv run pytest -m golden
```

## 병의원 영업상태 (`fieldbook_pipeline.lofi`)

행정안전부 지방행정 인허가 데이터(건강_의원·건강_병원)를 `medical_licenses`에 넣고, 심평원 병의원과 연결해 `hospital_status`(영업·휴업·폐업)를 만든다.

| 원본 | 공공데이터포털 | 갱신 |
| --- | --- | --- |
| 행정안전부_건강_의원 (파일·API) | [15045024](https://www.data.go.kr/data/15045024/fileData.do), [15154874](https://www.data.go.kr/data/15154874/openapi.do) | 매일, 2일 전 기준 |
| 행정안전부_건강_병원 (API) | [15154458](https://www.data.go.kr/data/15154458/openapi.do) | 매일, 2일 전 기준 |

API는 개발 계정 하루 요청 한도(약 1,000회)가 있어 의원 전체(약 1,263쪽)를 하루에 받을 수 없다. 초기 적재는 포털에서 브라우저로 받은 CSV로 하고, 이후에는 API 변동분만 받는다.

```bash
# 초기 적재: 포털 CSV(건강_의원.csv) + 병원 API 전체
DATA_GO_KR_KEY=... uv run python -m fieldbook_pipeline.lofi.fetch data/licenses.jsonl            # 의원·병원 API 전체(한도 주의)
FIELDBOOK_DB_URL=... uv run python -m fieldbook_pipeline.lofi.sync ~/Downloads/건강_의원.csv data/licenses.jsonl

# 매일: 마지막 갱신 시점 이후 변동분
DATA_GO_KR_KEY=... uv run python -m fieldbook_pipeline.lofi.fetch data/delta.jsonl 20261217000000
FIELDBOOK_DB_URL=... uv run python -m fieldbook_pipeline.lofi.sync data/delta.jsonl
```

연결 규칙: 기관명+도로명주소가 같은 인허가 기록을 잇는다. 폐업은 폐업일이 개설일 이후이고 인허가일이 개설일과 30일 안인 기록일 때만 판정한다. 같은 자리의 이전 사업장 기록으로 영업 중인 곳을 폐업으로 잘못 보이지 않기 위해서다.

2026-12-18 실측: 79,899곳 중 79,081곳(99.0%) 연결, 영업 78,359·휴업 278·폐업 444곳.
