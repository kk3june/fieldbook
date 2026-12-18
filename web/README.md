# web

필드북 웹 앱. Next.js(App Router, TypeScript), Tailwind CSS, shadcn/ui(radix-nova), Pretendard.

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # Vitest 단위·컴포넌트 테스트
npm run test:e2e     # Playwright 화면 흐름 테스트 (처음엔 npx playwright install chromium)
```

테스트는 기능 코드보다 먼저 쓴다. 단위·컴포넌트 테스트는 대상 파일 옆에 `*.test.tsx`로, 화면 흐름 테스트는 `e2e/`에 둔다.
