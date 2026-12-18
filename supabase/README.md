# supabase

DB 스키마(`migrations/`)와 DB 테스트(`tests/database/`, pgTAP). 개발은 로컬 Supabase(Docker)로 한다.

```bash
npx supabase start       # 로컬 스택 시작 (처음엔 이미지 내려받기로 오래 걸림)
npx supabase db reset    # 마이그레이션 다시 적용 (데이터 지워짐)
npx supabase test db     # pgTAP 테스트
```

데이터는 `pipeline`의 적재 명령으로 넣는다(`pipeline/README.md`).

공개 조회는 정정·공개 제외 정책을 적용한 RPC만 허용한다. `private.hospital_publication`은 전체 원천 적재와 분리되어 있으며, 운영 명령과 적용 순서는 [정보 정정 운영](../docs/정보정정운영.md)을 따른다.
