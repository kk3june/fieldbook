# supabase

DB 스키마(`migrations/`)와 DB 테스트(`tests/database/`, pgTAP). 개발은 로컬 Supabase(Docker)로 한다.

```bash
npx supabase start       # 로컬 스택 시작 (처음엔 이미지 내려받기로 오래 걸림)
npx supabase db reset    # 마이그레이션 다시 적용 (데이터 지워짐)
npx supabase test db     # pgTAP 테스트
```

데이터는 `pipeline`의 적재 명령으로 넣는다(`pipeline/README.md`).
