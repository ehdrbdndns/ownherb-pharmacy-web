# 실행 · 시험 방법

> 모든 명령은 `pharmacy-web/` 폴더에서 한다. 개발에는 Node 24를 썼다(패키지에 `engines`는 정해 두지 않음). 처음 한 번 `npm ci`.

## 명령

| 할 일 | 명령 | 비고 |
|---|---|---|
| 설치 | `npm ci` | `package-lock.json` 그대로 |
| 개발 서버 | `npm run dev` | http://localhost:5180 (포트 고정 — 쓰고 있으면 실패) |
| 시험 | `npm test` | 화면 · 규칙 · 구조 · 문서 시험 (Vitest + Testing Library, jsdom). 지켜보기 `npm run test:watch` |
| 타입 검사 | `npm run typecheck` | |
| 빌드 | `npm run build` | `tsc -b` + `vite build` → `dist/` |
| 걷어 낸 상태 확인 | `npm run check:removable` | 가짜 구현 · 시연 페이지를 지운 사본으로 타입 검사 · 빌드 · 시연 흔적 검사. 방법은 [remove-mock.md](remove-mock.md) |
| API 타입 문서 다시 만들기 | `npm run docs:api` | `src/api/*.ts` → `docs/api-types.md`. 타입을 고쳤다면 실행 |
| 브라우저 e2e | `npm run e2e` | 아래. ego-browser 필요, 약 5분 |

전달 전 점검 한 줄: `npm test && npm run typecheck && npm run build && npm run check:removable` (모두 종료 코드 0).

## 지금 띄워 보면

`npm run dev` 후 브라우저에서 고객 화면 http://localhost:5180 을 연다. 고객 화면 위에는 시연 단추가 없다.

### 시연 페이지 쓰는 법 (`/demo`)

1. **같은 브라우저**의 다른 탭(또는 창)에서 http://localhost:5180/demo 를 연다. 고객 화면 어디에도 이리 오는 단추는 없다 — 주소로만 들어간다. 시연 페이지의 **[고객 화면 새 탭으로 열기]**로 고객 탭을 열어도 된다.
2. 위의 **지금 상태**에서 오늘 날짜 · 단계(앱 연결 전 / 1 · 2단계 / 6단계 n일째) · 예약 상태 · 상담 전 체크 · (복약 중이면) 경보를 본다.
3. 아래 단추로 상담실이 하던 일을 누른다: 예약 확정 · 시간 제안 · 거절 · 방문 3시간 전으로 · 보호자 동의함 · 답 넣기 · 연락 완료 · 조제 보류 · 진료 뒤 재방문 · 보류 풀기 · 수령 완료(드릴 것 · 복용 일수 · 수령일 · 아이 이름) · 날짜 넘기기 · 다음 점검 날로 · 처음으로. 결과는 맨 위 한 줄에 나온다.
4. 고객 탭은 **새로 고침 없이** 바뀐다: 두 탭이 같은 브라우저 저장소(`localStorage`, 키 앞 `pharmacy-web:`)를 쓰고, 고객 탭의 가짜 구현이 `storage` 이벤트를 받아 시연 동작 뒤와 같은 길(`Clock.subscribe` → `useApiData` 다시 불러오기)로 화면을 다시 불러온다. '처음으로'를 누르면 고객 탭은 처음 화면(`/`)으로 간다.
   - 다른 브라우저 · 시크릿 창 · 다른 포트(5180 ↔ 5188)는 저장소가 달라 이어지지 않는다.

앱 연결 인증번호는 `123456`. 실제 API를 끼운 뒤에는 시연 페이지가 없다([remove-mock.md](remove-mock.md)).

## 시험이 지키는 것

| 시험 | 무엇을 지키나 |
|---|---|
| `src/**/*.test.tsx` 화면 시험 | 사용자가 보는 것: 누르고 → 보이는 글 · 결과(`renderApp({ path, now })`가 메모리 가짜 구현을 끼운 앱을 그린다). 처음 연 사람은 앱 시작부터라, 연결 뒤 화면을 볼 시험은 `src/test/onboard.ts`의 `onboard()`(화면으로 연결 · 동의) 또는 `linkedMock()`(연결 · 동의를 넣어 둔 가짜 구현)으로 시작한다. 컴포넌트 내부는 보지 않는다 |
| `src/rules/**` · `src/rules/course/**` 규칙 시험 | 체크 순서 · 점검 일정 · 안전 신호 · 경보 · 리포트 — 순수 함수 |
| `src/mock/*.test.ts` | 가짜 구현의 서버 규칙 흉내(예약 4시간 · 보호자 동의 10분 / 3번 · 점검은 그날부터 다음 점검 날 전까지 …). **실제 서버가 같은 규칙을 지키는지의 기준표**로 읽을 수 있다 |
| `src/structure.test.ts` | 화면 코드가 `mock` · `demo`를 가져오지 않는다 (걷어 내도 안 깨지는 이유) |
| `src/apiDocs.test.ts` | `docs/api-types.md`가 타입과 같고, `docs/api-bundle.md`가 모든 함수 · 입력 · 출력 · 오류를 타입대로 적었다 |
| `src/mock/apiShape.test.ts` | 타입의 함수 = 가짜 구현의 함수 (문서 해석기가 빠뜨린 것이 없다) |
| `src/noDemoTrace.test.tsx` | 시연 페이지 · 부품 모음 · 시안 없이 그린 모든 경로에 시연 문구 · 단추 · `/demo`로 가는 링크가 없다 |
| `src/demo/DemoPage.test.tsx` · `src/mock/browserMock.test.ts` | 시연 페이지의 지금 상태 · 조작, 다른 탭 잇기(`storage` 이벤트 → 다시 불러오기 · '처음으로' → 고객 탭 `/`) |
| `src/styles/styles.test.ts` | 디자인 토큰 · 글자 12px 이하 금지 · 4의 배수 · 대비 |
| `src/app/Tabs.test.tsx` | 탭 다섯(#122): 신청 직후 탭 다섯 · 체크 탭 잠김(누름 · 주소 `/check`) · 승인 뒤 열림 · 수령 뒤 탭 넷 · 거절 · 만료 뒤 소개(탭 없음) · 상담 탭 '첫 상담 예약' · 내 경과 빈 상태 |

## 브라우저 e2e

`e2e/*.ego.js`를 ego-browser로 돌린다(실제 브라우저, 휴대폰 390×844 · PC 1440×900).

```bash
npm run e2e                         # 전부 순서대로, 끝에 요약 표 · FAIL이 있으면 종료 코드 1
bash e2e/run-e2e.sh journey         # 하나만 (전체 여정 + 접근성 실측)
APP=http://localhost:5188 npm run e2e   # 다른 곳이 5180을 쓸 때
JOURNEY_RUNS=pc-keyboard bash e2e/run-e2e.sh journey   # 여정의 일부 실행만
```

- 앱이 안 떠 있으면 실행기가 개발 서버를 띄우고 끝나면 내린다. 스크린샷은 `SHOTS`(기본 `/tmp/pharmacy-web-e2e`).
- **한 번에 하나씩**: 같은 브라우저 · 같은 앱 저장소를 쓴다. 사용자가 5180을 보고 있으면 `APP=http://localhost:5188`로 돌린다 — 포트가 다르면 저장소도 달라 사용자 탭이 바뀌지 않는다(실행기는 `--bypass-lock`으로 같은 폴더의 두 번째 개발 서버를 띄운다).
- 각 시험은 작업 공간에 탭 둘을 연다: 고객 탭(`p`)과 시연 페이지 탭(`d` = `/demo`). 상황은 `d`에서 만들고 `p`에서 확인한다. `demo`가 시연 페이지 자체와 탭 잇기(새로 고침 없이 바뀜 · '처음으로' → `/`)를 확인한다.
- `onboarding`이 처음 연 사람의 단계(#120 · #122)를 끝까지 간다: 앱 시작(탭 없음) → 앱 연결 → 앱 동의 → 1단계 소개(서랍 셋, 탭 없음) → 예약 확인 중(탭 다섯 · '상담 전 체크' 잠김: 누르면 까닭 글만, 주소 `/check`도 안 열림) → 4시간 안에 확정 안 됨 · 거절(소개로, 탭 없음) → 상담까지 n일(체크 탭 열림) → 수령 뒤 탭 넷 · 다음 상담 카드.
- 잠긴 탭은 `aria-disabled` 단추라 ego-browser `click()`이 거절한다 — e2e는 그 자리를 `mouse.click(x, y)`로 누른다.
- `journey`가 앱 시작 · 연결 · 동의 → 1단계 소개 · 예약 → 2단계 체크 → 6단계(수령 · 점검 · 경보 · 묻기 · 이어서 받기 · 리포트)를 휴대폰 · PC · 글자 크게 · 키보드만으로 돌며 화면마다 잰다: 가장 작은 글자 ≥ 14px · 입력 글자 ≥ 16px · 대비 ≥ 4.5 · 누르는 곳 ≥ 44px · 사이 ≥ 8px · 가로 넘침 없음 · 끝없는 애니메이션 없음.
- 이 시험들은 시연 페이지 단추로 상황을 만든다. **실제 API를 끼우면 돌지 않는다**([remove-mock.md](remove-mock.md) 6단계).
- 자세한 쓰는 법 · 폴더 설명은 [../README.md](../README.md).
