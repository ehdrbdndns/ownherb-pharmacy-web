# pharmacy-web — 고객 웹 1·2·6단계

예약 · 앱 연결 · 상담 전 체크 · 복약 중을 다루는 반응형 웹. 설계서 GitHub #102 · ADR `docs/adr/0002-*.md` · 용어 `GLOSSARY.md`.
Vite + React + TypeScript · 라우터 `react-router` · 시험 Vitest + Testing Library · 브라우저 e2e ego-browser.

## 명령

| 할 일 | 명령 |
|---|---|
| 개발 서버 (http://localhost:5180) | `npm run dev` |
| 화면 · 규칙 시험 | `npm test` (지켜보기 `npm run test:watch`) |
| 타입 검사 | `npm run typecheck` |
| 빌드 | `npm run build` |
| 가짜 구현 · 시연 판 빼고 빌드되나 | `npm run check:removable` |
| 브라우저 e2e | `npm run e2e` (전부) · `bash e2e/run-e2e.sh skeleton` (하나) |

e2e는 `ego-browser`가 깔려 있어야 한다. 앱이 안 떠 있으면 실행기가 개발 서버를 띄우고 끝나면 내린다. 스크린샷은 `SHOTS`(기본 `/tmp/pharmacy-web-e2e`).

## 폴더

```
src/
  main.tsx            진입점. 라우터 + AppProviders + App. 구현은 boot()에서만 받는다
  boot.tsx            ★ 끼우는 곳 (유일). 어떤 API 구현 · 시계 · 시연 판을 쓸지 정한다
  api/                API 묶음 — 화면이 아는 유일한 바깥
    types.ts            PharmacyApi = { booking, link, check, course, notices } 영역별 인터페이스
    clock.ts            Clock 인터페이스 · systemClock · formatKstDate
    context.tsx         useApi() · useClock() · useNow()
  app/                화면 (가짜 구현을 모른다)
    App.tsx             경로 표. overlay 자리(시연 판)
    AppProviders.tsx    API 묶음 · 시계를 넣는 Provider
    AppShell.tsx        반응형 틀: 휴대폰 아래 탭 · 1024px 이상 왼쪽 메뉴
    pages/              탭 화면 (홈 · 상담 · 내 경과 · 내 정보 — 지금은 빈 화면)
  mock/               ★ 전달 때 지움. 가짜 구현
    index.ts            createMock(store, base) · createMemoryMock(시험) · createBrowserMock(시연) · DemoControls
    store.ts            MockStore: memoryStore · browserStore(localStorage, 키 앞 "pharmacy-web:")
  demo/               ★ 전달 때 지움. 시연 판
    DemoPanel.tsx       접히는 판: '날짜 넘기기'(넘길 날수) · '처음으로'
  styles/
    tokens.css          디자인 토큰 자리 (CSS 변수, 값은 임시 · 중립)
    app.css             틀 · 시연 판 CSS. 값은 변수만 쓴다
  test/
    setup.ts            jest-dom · 시험마다 정리 + localStorage 비움
    renderApp.tsx       메모리 가짜 구현을 끼운 앱 전체 그리기
  structure.test.ts   구조 규칙: mock · demo는 boot.tsx · test · 시험 파일만 가져올 수 있다
e2e/
  run-e2e.sh          실행기 (선례 consult-app/e2e/run-journey.sh)
  skeleton.ego.js     휴대폰 390×844 · PC 1440×900 뼈대 여정
scripts/
  check-removable.sh  mock · demo · test를 지운 사본에 대역 boot를 넣고 타입 검사 + 빌드
```

## API 묶음 모양 (`src/api/types.ts`)

```ts
interface PharmacyApi {
  booking: BookingApi;   // 1단계 예약: 빈 시간 조회 · 신청 · 바꾸기 · 취소 · 내 예약
  link: LinkApi;         // 2단계 앱 연결: 인증번호 요청 · 확인 · 앱 동의 저장 · 바꾸기
  check: CheckApi;       // 2단계 상담 전 체크: 이어서 하기 저장 · 보내기 · 보호자 동의 요청 · 상태
  course: CourseApi;     // 6단계 복약 중: 복약 문서 · 점검 답 · 지금 컨디션 · 질문 · 답 읽음 · 이어서 받기 광고 동의
  notices: NoticesApi;   // 화면 안 알림 카드 목록 — list(): Promise<NoticeCard[]>
}
```

지금은 `notices.list()`만 있고 나머지 영역은 빈 인터페이스다. **함수 더하는 법** (티켓마다):
1. `src/api/types.ts`의 자기 영역 인터페이스에 함수와 주고받는 타입을 더한다. 모두 `Promise`를 돌려준다 (실제 서버로 바꿔도 화면이 그대로).
2. `src/mock/index.ts`의 `createMock` 안 같은 영역에 구현한다. 데이터는 `store.get/set("영역.키")`에만 둔다 (그래야 '처음으로'가 지운다). 시각은 `clock.now()`만 쓴다.
3. 상담실 쪽 동작(예약 승인 · 수령 완료 …)은 `DemoControls`에 함수를 더하고 `src/demo/DemoPanel.tsx`에 단추를 단다.
4. 화면은 `useApi().영역.함수()`로만 부른다.

## 시계

- 화면은 `new Date()` · `Date.now()`를 쓰지 않고 `useNow()`를 쓴다. 가짜 구현도 `clock.now()`만 쓴다.
- 시연: 실제 시각 + 넘긴 날수(저장소 `clock.offsetMs`). 시험: `createMemoryMock({ now })`의 고정 시각 + 넘긴 날수.
- `Clock.subscribe`는 날짜 넘기기 · 처음으로 때 불린다. 데이터를 불러 둔 화면이 이때 다시 불러야 하면 `useClock().subscribe`에 걸면 된다.
- 날짜 표시는 한국 시각(`formatKstDate`).

## 시연 판 · 가짜 구현 끼우는 곳

`src/boot.tsx` **한 곳**. `main.tsx`는 `boot()`가 준 `{ api, clock, overlay }`만 쓴다. `structure.test.ts`가 다른 파일이 `mock` · `demo`를 가져오면 실패시킨다.

전달 때: `src/mock` · `src/demo` 지움 → `boot.tsx`를 실제 API(`createHttpApi()` 등) + `systemClock`으로 바꿈 → `app.css`의 시연 판 CSS 지움 → `npm run check:removable`로 미리 확인할 수 있다.

## 시험 쓰는 법

- 화면 시험: `renderApp({ path, now })` → 화면을 누르고 보이는 글을 본다. 반환값 `api`로 결과를 확인하고, `demo`로 상담실 동작을 흉내 내고, `store`로 미리 채운다. 컴포넌트 내부는 보지 않는다 (설계서 #102 '시험 결정').
- 규칙 모듈(점검 일정 · 안전 신호와 경보 · 체크 순서)만 단위 시험을 둔다.
- e2e: `e2e/이름.ego.js`를 더하고 `globalThis.E2E = { app, shots }`를 읽어 단계마다 `OK` / `FAIL`, 끝에 `RESULT PASS|FAIL`을 찍는다. `skeleton.ego.js`의 `device()` · `measure()`(가장 작은 글자 · 누르는 곳 · 가로 넘침)를 가져다 쓴다.

## 디자인

아직 정해지지 않았다(#104 · #105). 지금 스타일은 회색조 최소 틀이다. 색 · 글자 · 간격 · 크기는 `src/styles/tokens.css`의 변수만 쓰고, 토큰이 정해지면 그 파일 값만 바꾼다. `--font-scale`이 글자 크게 보기(1.2배) 자리다.
