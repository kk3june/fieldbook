# web

필드북 웹 앱. Next.js(App Router, TypeScript), Tailwind CSS, shadcn/ui(radix-nova), Pretendard.

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # Vitest 단위·컴포넌트 테스트
npm run test:e2e     # Playwright 화면 흐름 테스트 (처음엔 npx playwright install chromium)
```

테스트는 기능 코드보다 먼저 쓴다. 단위·컴포넌트 테스트는 대상 파일 옆에 `*.test.tsx`로, 화면 흐름 테스트는 `e2e/`에 둔다.

## Google Tag Manager

Vercel Production 환경 변수 `NEXT_PUBLIC_GTM_ID`에 컨테이너 ID(`GTM-…`)를 설정하고 다시 배포한다. 설정하지 않으면 GA는 로드되지 않는다.
GTM에서 GA4 구성 태그와 페이지 조회 태그를 설정한 뒤 GA4 실시간 보고서에서 수집을 확인한다.
