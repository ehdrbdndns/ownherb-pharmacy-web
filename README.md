# pharmacy-web — 고객 웹 1·2·6단계

앱 연결 · 상담 전 체크 · 복약 중을 다루는 반응형 웹. 예약은 네이버 예약에서만 받고 고객 웹은 그 결과를 읽기만 한다(ADR 0003). 결정 기록 [docs/adr/](docs/adr/) · 용어 [GLOSSARY.md](GLOSSARY.md).
Vite + React + TypeScript · 라우터 `react-router` · 시험 Vitest + Testing Library · 브라우저 e2e ego-browser.

> **진행 상황 (2026-12-21)**: 1단계(앱 연결 · 동의) · 2단계(상담 전 체크) 완료. 6단계(복약 중) 화면은 들어 있지만 아직 손보는 중이다.

> **이 저장소에 없는 것**
> - **원문**: 코드 · 문서의 '원문 :줄 번호'와 `raw/assignment/v3/ownherb-pharmacy-v13.15R.html`은 회사가 준 원문 프로토타입 파일(v13.15R)을 가리킨다. 이 파일은 넣지 않았다. 실행 · 시험 · 빌드에는 필요 없고, 자료를 다시 뽑는 `npm run gen:symptoms` · `npm run gen:figure`만 이 파일을 프로젝트 폴더 **바깥**(`../raw/assignment/v3/ownherb-pharmacy-v13.15R.html`)에서 읽는다.
> - **이슈 번호**: `#113` 같은 번호와 '설계서 #102'는 개발 때 쓴 이슈 번호다. 이 저장소에는 그 이슈가 없다. 결정 내용은 [docs/adr/](docs/adr/)와 코드 주석에 남겼다.

## 문서 (회사 개발자용 · 전달)

| 문서 | 내용 |
|---|---|
| [docs/api-bundle.md](docs/api-bundle.md) | API 묶음의 모든 함수 · 입력 · 출력 · 오류 · 서버가 맡을 것(앱 연결 링크 코드 · 보호자 동의 문자 · 알림 · 점검 알림) |
| [docs/api-types.md](docs/api-types.md) | 주고받는 데이터 모양 전부 (타입에서 자동 생성, `npm run docs:api`) |
| [docs/remove-mock.md](docs/remove-mock.md) | 가짜 구현 · 시연 페이지 · 부품 모음 · 시안을 걷어 내고 실제 API를 끼우는 단계 |
| [docs/run-and-test.md](docs/run-and-test.md) | 실행 · 시험 · e2e 방법 |
| [docs/style-colors.md](docs/style-colors.md) | 원문 A 얼굴 색 · 글꼴 · 모양: 원문 값 → 우리 값 · 대비비, 금빛 번짐, 셀프 호스팅 글꼴 (#121) |

## 명령

| 할 일 | 명령 |
|---|---|
| 개발 서버 (http://localhost:5180) | `npm run dev` |
| 화면 · 규칙 시험 | `npm test` (지켜보기 `npm run test:watch`) |
| 타입 검사 | `npm run typecheck` |
| 빌드 | `npm run build` |
| 가짜 구현 · 시연 페이지 빼고 빌드되나 (+ 빌드 결과에 시연 흔적 없나) | `npm run check:removable` |
| API 타입 문서 다시 만들기 | `npm run docs:api` |
| 증상 자료 다시 뽑기 (원문 v13.15R → `src/rules/check/symptomData.ts`, #131 · Node 22.18 이상) | `npm run gen:symptoms` |
| 몸 그림 자료 다시 뽑기 (원문 v13.15R 목각인형 SVG → `src/rules/check/figureData.ts`, #132 · Node 22.18 이상) | `npm run gen:figure` |
| 브라우저 e2e | `npm run e2e` (전부 순서대로) · `bash e2e/run-e2e.sh skeleton` (하나) |
| 전체 여정 + 접근성 실측 | `bash e2e/run-e2e.sh journey` |

e2e는 `ego-browser`가 깔려 있어야 한다. 앱이 안 떠 있으면 실행기가 개발 서버를 띄우고 끝나면 내린다. 스크린샷은 `SHOTS`(기본 `/tmp/pharmacy-web-e2e`).

### e2e 전부 한 번에 (티켓 #118)

```bash
cd pharmacy-web
npm run e2e                                   # = bash e2e/run-e2e.sh — 아래 순서로 13개, 끝에 요약 표 · 하나라도 FAIL이면 종료 코드 1
APP=http://localhost:5188 npm run e2e         # 다른 worktree가 5180을 쓰고 있을 때 (실행기는 떠 있는 서버를 그대로 쓴다 — 남의 서버를 재지 않게 포트를 바꾼다)
JOURNEY_RUNS=pc-keyboard bash e2e/run-e2e.sh journey   # 전체 여정의 일부 실행만
```

- 순서: skeleton → demo → parts → mockups → onboarding → check → guardian → course → checkin → progress → ask → continue → journey (`run-e2e.sh`의 `ORDER`. 목록에 없는 새 파일은 뒤에 붙는다). 전부 약 5분.
- **한 번에 하나씩** 돌린다: 같은 브라우저 · 같은 앱 저장소(localStorage)를 쓴다. 작업 공간 이름은 실행마다 달라서(`… ${Date.now()}`) 다른 worktree와 이름이 부딪히지는 않는다.
- `journey`(전체 여정) — 시연 페이지(두 번째 탭 `/demo`)로 앱 시작 → 시연 페이지 '네이버 예약 들어옴' → [알림톡 링크 열기] 주소(`/r/예약코드`) → 앱 시작 → 이름 · 번호(인증번호 없음) → 앱 동의 → 확정 '상담까지 n일'(체크 칸 열림 · '네이버 예약에서 바꾸기 · 취소' 링크) → 2단계 체크(두 갈래 · 아이 + 보호자 동의) → 6단계(수령 완료 → 3일째 점검 '검은 변' → 안전 신호 119 · 경보 → 연락 완료 → 한약사에게 묻기 → 12일째 이어서 받기 → 21일째 다 드신 뒤 점검 → 경과 리포트)를 5번 돈다:
  휴대폰 · PC × 글자 보통, 휴대폰 · PC × 글자 크게(앱 연결 뒤 '상담까지 n일' 홈에서 내 정보 탭 '글자 크게 보기'를 켜고 그 뒤부터 크게 잰다 — 연결 · 동의 뒤부터 탭 넷), PC 키보드만(Tab · Shift+Tab · Enter · Space · 글자 입력만, 마우스 없음).
  화면이 바뀔 때마다 고객 탭을 잰다: 가장 작은 글자 ≥ 14 · 입력 글자 ≥ 16 · 대비 ≥ 4.5 · 누르는 곳 ≥ 44 · 누르는 곳 사이 ≥ 8 · 가로 넘침 · 끝없는 애니메이션 0. 키보드 실행은 포커스가 멈춘 곳마다 테가 보이는지 · 고정 띠에 가리는지도 잰다.
  출력 끝의 `TABLE` · `MIN` 줄이 여정 통과표와 잰 최솟값이다.

## 폴더

```
src/
  main.tsx            진입점. 라우터 + AppProviders + App. 구현은 boot()에서만 받는다
  boot.tsx            ★ 끼우는 곳 (유일). 어떤 API 구현 · 시계 · 덧붙임 경로(시연 페이지 /demo · /parts · /mockups)를 쓸지 정한다
  api/                API 묶음 — 화면이 아는 유일한 바깥
    types.ts            PharmacyApi = { booking, link, check, course } 영역별 인터페이스
    clock.ts            Clock 인터페이스 · systemClock · formatKstDate · formatDay · formatSlot
    context.tsx         useApi() · useClock() · useNow() · useApiData(불러오기 + 시계 · 시연 동작 뒤 다시 불러오기 — 다른 탭의 시연 페이지도 같은 길)
    errors.ts           ApiError(code, message) · errorMessage — 화면은 message를 그대로 보인다
  app/                화면 (가짜 구현을 모른다)
    App.tsx             경로 표. 모든 경로가 Frame 아래 + boot가 주는 덧붙임 경로(틀 밖). 화면 위에 얹는 것은 없다
    Frame.tsx           단계별 틀 (#120 → #123 → #124): 앱 시작 · 연결 · 동의는 탭 없는 온보딩 틀(머리는 로고 한 줄),
                        연결 · 동의 뒤(예약 없는 홈 · 상담까지 n일)와 수령 뒤(6단계)는 AppShell. 앱 시작(/ · /start)과 2단계 홈(/)은 틀 머리 로고를 빼고 화면 안 OWNHERB 하나만 둔다.
                        주소가 그대로인 바뀜은 useRefreshFrame()으로 다시 고른다
    tabs.ts             탭 규칙 (#123 → #124): TABS(홈 · 상담 · 내 경과 · 내 정보 — 연결 · 동의 뒤 늘 넷(예약 없음 포함), 잠긴 탭 없음) · frameKind(onboarding | tabs)
    AppProviders.tsx    API 묶음 · 시계를 넣는 Provider
    AppShell.tsx        반응형 틀: 휴대폰 위 로고(logo가 참일 때) + 아래 탭 넷(원문 아이콘 + 이름) · 1024px 이상 왼쪽 메뉴(위에 장식 로고)
    Logo.tsx            로고 OWNHERB · PHARMACY (원문 A 머리 · 넓은 자간). 온보딩 머리 · 휴대폰 위 · PC 왼쪽 메뉴.
                        short: 화면 안 작은 OWNHERB 한 단어(앱 시작 · 2단계 홈의 로고 링크, 원문 화면처럼 옅은 청회색)
    NaverLink.tsx       네이버 예약 링크(새 탭 · rel=noopener noreferrer) · NAVER_CHANGE_TEXT('네이버 예약에서 바꾸기 · 취소'). 주소는 src/config.ts 한 곳 (ADR 0003)
    pages/              HomePage(홈: 연결 전 = 앱 시작, 연결 뒤 예약 없음 · 취소 = NoBookingHome, 확정 = StageHome, 복약 중 = CourseHome)
    booking/            앱 안 예약 화면은 없다 (#126 · ADR 0003): BookSlot(예약 없는 홈 · 상담 탭의 '상담 예약하기' 칸 = 네이버 예약 링크, 체크 칸과 같은 모양)
                        · booking.css(6단계 다음 상담 예약 카드)
    check/              2단계 상담 전 체크 (#109~#112): CheckPage(/check, 저장 · 옮기기) · QuestionFrame(한 화면 한 질문 틀 — 점검도 씀)
                        · screens · screensLife(화면 본문) · WhoScreen(맨 앞 '누가 상담받으세요?' #130 — 본인 · 휴대폰 없는 아이 · 다른 분, 예약자 바꾸기) · GuardianScreen(보호자 동의) · CheckSlot(홈의 '상담 전 체크하기' 칸: 열림 · 이어서 · 보냄 · 잠김(까닭 글, 누르지 못함) · '다른 분' 예약 안내 · CHECK_PATH)
                        · check.css · guardian.css
    onboarding/         6단계 전 (#120 · #123 · #124 · #126 · #127): LinkOpenPage(/r/예약코드 알림톡 링크 — 열 수 있으면 코드 기억(linkCode.ts, 탭 sessionStorage), 아니면 잊고 처음 화면)
                        · StartPages(/start 앱 시작 — 원문 글 · 모양, 단추 둘: [이름 · 전화번호로 시작] → /start/link · [아직 예약 전이에요 · 네이버 예약] = 네이버 예약 링크
                        · /start/link 앱 연결 — 이름 · 휴대폰 번호 → [확인하고 시작](원문 잣대), 맞지 않으면 원문 안내 카드 알림
                        · /start/consent 앱 동의 · ConsentStep(동의 화면)) · StageHome(2단계 홈 원문 A 모양 가운데 한 줄: OWNHERB → 이름 →
                        '오늘 상담이 있어요' · '상담까지 n일' → 큰 시각 → 장소 → '네이버 예약에서 바꾸기 · 취소'(늘 보임) → 체크 칸 → 119 안내
                        · NoBookingHome: 같은 틀에 '아직 예약이 없어요' → '상담 예약하기' 칸 → 119 안내) · onboarding.css
    course/             6단계 복약 중 홈 (#113 · #117): CourseHome(원문 최종 홈 짜임: 인사 → 진행 칸(고리 · 다음 점검 · 점검 날 칩 — 답할 점검 칩이 [오늘의 점검] 링크 · 날짜 띠) → 오늘 복약 → [지금 컨디션 남기기] · 글자 크게 보기 · 작은 칸(한약사 질문 · 다음 상담 네이버 예약) · 최근 답변, 네이버 예약이 확정돼 들어오면 '다음 상담까지 n일' 띠 + 읽기만 하는 예약 카드)
                        · ContinueCard(이어서 받기) · HoldCard(조제 보류 · 진료 뒤 재방문) · course.css · continue.css
    checkin/            6단계 오늘의 점검(/check-in) · 지금 컨디션(/condition) (#114): CheckInPages · CheckInFlow(QuestionFrame 위 한 화면 한 문항 n/N) · screens · ResultView · signals(안전 신호 · 경보 표시)
    progress/           6단계 내 경과 (/progress, #115): ProgressPage(경과 리포트 · 보류 안내 · 내 기록 막대 불편 합계 0~60) · progress.css
    ask/                6단계 한약사에게 묻기 (/consult, #116): ConsultPage · AskPage · AskedPage · flow.ts · ask.css
    me/                 내 정보 (/me): MePage · ConsentRow('앱 동의' 한 줄: 선택 n / 5 · ›) · TextSizeToggle · textSizePref
                        · ConsentPage(/me/consent: 필수 '필수 · 동의함' 글 · 선택 스위치 · 줄을 누르면 법정 고지 펼침)
  rules/              규칙 모듈 — 화면과 무관한 순수 함수 (화면 · 가짜 구현이 같이 쓴다. 실제 서버도 같은 결과를 내야 한다)
    date.ts             한국 날짜 · 시각 하나뿐인 곳: kstDate · kstTime · addDays · daysBetween
    booking.ts          예약 읽기 규칙: 홈 단계 homeStage(none · confirmed) · 다가오는 예약 · 남은 날 · 대상 이름
    check/              order.ts(체크 순서: 단계 정의 CHECK_STEPS · 보이는 화면 · 답해야 다음 · 이어서 하기 · 보내기 검사 · minorSelf)
                        · body.ts(몸 그림 답 고치기 · 1순위 고민 맞춤) · symptoms.ts(부위 7개 · 고객 화면 증상 목록 · 많이 고른 증상 · 증상 찾기 — symptomData.ts에서 원문 규칙대로 만듦) · symptomData.ts(원문 증상 601 · 바로 진료 21 · 분야 체크 새 번호 7, `npm run gen:symptoms`가 만든 파일 · 대조 시험 symptomData.test.ts가 original/runtime-pin.json(원문 실행 결과)에 늘 맞추고, 원문 파일이 있으면 다시 뽑아서도 맞춤) · bodySession.ts(몸 그림 화면 사이에 이어지는 찾는 글 · 많이 고른 더하기) · figure.ts(몸 그림 조각 ↔ 부위 · 화면마다 조각 상태 · 강도 색 · 자주 놓치는 것 · 분야 체크 답 색, #132) · figureData.ts(원문 목각인형 SVG 자료, `npm run gen:figure`가 만든 파일) · basic.ts(생년월일 · 만 나이 ageOf · 기본정보 [다음] 검사 · 키 · 몸무게 소수 한 자리 · BMI 막대 값 · 구간 · 위치, #133)
                        · consent.ts(앱 동의 필수 3 · 선택 5 · 만 14세 미만 본인은 보호자 동의로 대신) · core.ts(핵심 18문항 · 점수 coreOf · 불편 합계 · 복용 전 기준 baselineOf · W01 만 12세)
                        · review.ts(마지막 확인 점검판: 칸 · 값 · 빈 칸 · 머리 글, 원문 G-ik7 :36453-36495 · #135)
                        · goals.ts · cells.ts · goalCheckLink.ts(분야 체크 ↔ 몸 그림) · life.ts(하루 시계 · 생활 · 건강 · 안전) · guardian.ts(보호자 동의)
    course/             schedule.ts(점검 일정 checkSchedule · checkDate · dayNumber · nextCheck)
                        · checkin.ts(점검 · 컨디션 문항 순서 · 답했나 · 비교 기준 · 열린 점검 openCheckIn · 다음 점검 날 · openAlerts · 경과 리포트 보류 reportGate)
                        · safety.ts(안전 신호 3단계 · 경보 조건 alertReasons) · report.ts(경과 리포트 · 내 기록 막대 recordBars) · continueRules.ts(이어서 받기 기간) · ask.ts(질문 분야 · 답 시각)
  mock/               ★ 전달 때 지움. 가짜 구현
    index.ts            createMock(store, base) · createMemoryMock(시험) · createBrowserMock(시연 — 다른 탭의 storage 이벤트를 듣고 다시 불러오게 함) · DemoControls · 알림
    context.ts          MockContext: 영역 파일이 받는 도구 (store · now · notify · addNotice · newId)
    booking.ts          예약(mine · changeTarget) · 앱 연결(openLink · connect — 링크의 예약 + 이름 · 번호, 인증번호 없음) 가짜 구현 + 시연 동작 naverBooking('네이버 예약 들어옴') · latestLink(/r/예약코드) · allBookings
    check.ts            상담 전 체크(이어서 하기 · 보내기 · 상태) + 앱 동의(link.consent · saveConsent · updateOptional)
    course.ts           복약 중 가짜 구현(course.current) + 시연 동작 completePickup · today. 예시 드릴 것 DEMO_PICKUP_PRESETS
    ask.ts · continue.ts  한약사에게 묻기(+ 시연 '답 넣기') · 이어서 받기 광고 수신 · 보류 안내(+ 시연 '조제 보류')
    checkin.ts          점검 · 지금 컨디션 보내기 · 기록 · 경보 (course.checkIns · course.alerts)
    report.ts           경과 리포트 발송(다 드신 뒤 점검 · 연락 완료 뒤, course.reportSentAt) · 시연 '연락 완료' contactAlerts
    store.ts            MockStore: memoryStore · browserStore(localStorage, 키 앞 "pharmacy-web:")
  demo/               ★ 전달 때 지움. 시연 페이지 · 부품 모음 · 시안 (고객 화면 위에는 아무것도 얹지 않는다)
    DemoPage.tsx        시연 조정 페이지 /demo (boot.tsx가 routes로 끼움, 주소로만 들어감): 지금 상태(오늘 · 단계 · 예약 · 체크 · 경보) · 고객 화면 새 탭 링크
                        · DemoActions = 네이버 예약 들어옴(NaverBookingDemo: 이름 · 휴대폰 번호 · 날짜 · 시간 → [알림톡 링크 열기] /r/예약코드 새 탭) · SECTIONS(보호자 동의 · 질문 답 · 경보 연락 · 조제 보류) · 수령 완료 · '날짜 넘기기' · '다음 점검 날로' · '처음으로' + demo.css
    PickupDemo.tsx      시연 페이지 '수령 완료'(예시 드릴 것 · 복용 일수 · 수령일 · 아이 이름)
    sync.ts             탭 잇기: '처음으로' 알림(announceReset) → 고객 탭이 새로 고침 없이 / 로(followDemoReset, boot가 부름). 데이터 바뀜은 mock이 storage 이벤트로 받는다
    PartsGallery.tsx    부품 모음 화면 /parts (boot.tsx가 routes로 끼움) + gallery.css
    mockups/            대표 화면 시안 /mockups (티켓 #105, 3화면 × 3안)
  design/             디자인 토큰 값(tokens.ts) · 대비 계산(contrast.ts) · 글자 크게 보기(textSize.ts)
  ui/                 기본 부품: Button · Chip · TextField · Checkbox · Switch(켜고 끄기, role=switch) · Card · Notice(화면 안 안내 칸) · SkeletonScreen(뼈대 화면)
  styles/
    tokens.css          디자인 토큰 (CSS 변수). 값은 design/tokens.ts와 같다
    app.css             기본 틀. 값은 변수만 쓴다 (시연 CSS는 src/demo 안에만). 스크롤바는 전역으로 숨김(scrollbar-width: none + ::-webkit-scrollbar) — 스크롤은 그대로 된다
    ui.css              기본 부품 CSS
  test/
    setup.ts            jest-dom · 시험마다 정리 + localStorage 비움
    renderApp.tsx       메모리 가짜 구현을 끼운 앱 전체 그리기 + 옆에 시연 조작 묶음(DemoActions — 다른 탭의 시연 페이지 흉내)
    onboard.ts          온보딩 도우미 (#120 · #127): fromLink(네이버 예약 + 알림톡 링크 /r/예약코드로 그리기) · onboard(앱 시작 → 이름 · 번호 → 동의를 화면으로) · linkedMock(연결 · 동의까지 끝낸 가짜 구현) · bookedMock(+ 네이버 예약 들어옴)
  structure.test.ts   구조 규칙: mock · demo는 boot.tsx · test · 시험 파일만 가져올 수 있다 (정적 · 동적 import 모두 검사)
e2e/
  run-e2e.sh          실행기 (선례 consult-app/e2e/run-journey.sh)
  skeleton.ego.js     휴대폰 390×844 · PC 1440×900 뼈대 여정 (처음 연 사람은 탭 없음 → 수령 완료 뒤 탭 위치 · 탭 사이 8px · 날짜 넘기기)
  demo.ego.js         시연 페이지 /demo: 지금 상태 · 조작 · 글자 ≥ 14, 고객 탭에 시연 흔적 · /demo 링크 없음 · 앱 시작 로고 한 번, 탭 잇기(새로 고침 없이 바뀜 · '처음으로' → /)
                      — 모든 e2e는 탭 둘(고객 p · 시연 페이지 d)을 열고 d에서 상황을 만든다
  onboarding.ego.js   단계별 온보딩 (#120 → #123 → #124 → #126 → #127): 앱 시작(원문 글 · 단추 둘 · 로고 하나 · 네이버 예약 링크) → 틀린 링크 → 일반 시작 화면
                      → 시연 '네이버 예약 들어옴' → [알림톡 링크 열기] 주소 → 이름 · 번호([확인하고 시작] 잣대 · 틀리면 원문 안내 카드 알림) → 동의 → 상담까지 n일(칸 열림 · '네이버 예약에서 바꾸기 · 취소' 링크)
                      → 예약 취소 흉내 → 예약 없는 홈(탭 넷 · '상담 예약하기' = 네이버 예약 링크 · 주소 /check 안 열림)
                      → 수령 뒤 탭 넷 · [네이버 예약 열기] → 다음 네이버 예약 → 다음 상담 카드 안 체크 칸
  parts.ego.js        부품 모음 실측 (글자 · 누르는 곳 · 대비 · 글자 크게 · 동작 줄이기)
  mockups.ego.js      시안 9개 실측 + 스크린샷 <화면>-<안>-<mobile|pc>.png
  progress.ego.js     6단계 경과 리포트 (휴대폰: 경보 없음 → 홈 알림 카드 없음 · 내 경과 / PC: 경보 → 보류 → 연락 완료 → 리포트) + 실측
  checkin.ego.js      6단계 점검 · 안전 신호 119 · 경보 · 지금 컨디션 '전부 없었어요' · 열린 점검 없음 (휴대폰 · PC + 실측)
  course.ego.js       6단계 복약 중 시작 여정 (수령 완료 → 복약 중 홈 → 날짜 넘기기) 휴대폰 · PC + 실측
  journey.ego.js      ★ 전체 여정 네이버 예약 들어옴 → 알림톡 링크 → 이름 · 번호 연결 → 2 → 6단계 × (휴대폰 · PC · 글자 크게 · 키보드만) + 화면마다 접근성 실측 (#118)
  check.ego.js        상담 전 체크 첫 길 (휴대폰: 불편한 곳으로 시작 끝까지 · 새로 고침 이어서 · PC: 가운데 한 칸 · 불편한 곳 없어요 · 내 정보 동의)
scripts/
  check-removable.sh  mock · demo · test를 지운 사본에 대역 boot를 넣고 타입 검사 + 빌드 + 빌드 결과 시연 흔적 검사
  api-docs.mjs        src/api 타입 → docs/api-types.md 생성 · docs/api-bundle.md가 타입과 같은지 확인 (npm run docs:api)
docs/                 전달 문서 (API 묶음 · 걷어 내기 · 실행 · 시험)
```

## API 묶음 모양 (`src/api/types.ts`)

```ts
interface PharmacyApi {
  booking: BookingApi;   // 네이버 예약 읽기: 내 예약 · 상담받는 분 바꾸기 (예약 · 바꾸기 · 취소는 네이버 예약)
  link: LinkApi;         // 2단계 앱 연결: 알림톡 링크 열기 · 이름 · 번호로 연결하기(인증번호 없음) · 앱 동의 저장 · 바꾸기
  check: CheckApi;       // 2단계 상담 전 체크: 이어서 하기 저장 · 보내기 · 보호자 동의 요청 · 상태
  course: CourseApi;     // 6단계 복약 중: 복약 문서 · 점검 답 · 지금 컨디션 · 질문 · 답 읽음 · 이어서 받기 광고 동의
}
```

채워진 영역 (함수 28개 — 자세히는 [docs/api-bundle.md](docs/api-bundle.md)):
- `booking` 2: mine · changeTarget (규칙 `rules/booking.ts`)
- `link` 6: status · openLink · connect · consent · saveConsent · updateOptional
- `check` 8: status · draft · saveDraft · submit · guardian · requestGuardian · resendGuardian · agreeGuardianHere (답 모양 `src/api/check.ts`의 `CheckAnswers`)
- `course` 12: current · ask · questions · markAnswerRead · continueMarketing · setContinueMarketing · hold · checkIns · submitCheckIn · submitCondition · alerts · report
- 화면 안 알림 카드는 없다 (#123 범위 · 2026-12-15 "원문에 없으면 빼": 원문은 예약 확정 · 답 도착 같은 소식을 앱 밖 알림톡으로 보낸다). 알림(문자 · 푸시)은 회사가 정한다 — api-bundle '알림을 보낼 만한 때'

날짜는 `'YYYY-MM-DD'`, 시간은 `'HH:MM'` 글자로 주고받는다(날짜 · 시간 묶음은 `BookingSlotInput`). 오류는 `ApiError(code, message)`.

**함수 더하는 법** (티켓마다):
1. `src/api/types.ts`의 자기 영역 인터페이스에 함수와 주고받는 타입을 더한다. 모두 `Promise`를 돌려준다 (실제 서버로 바꿔도 화면이 그대로). 실패는 `ApiError`.
2. `src/mock/<영역>.ts`에 `create<영역>Mock(ctx: MockContext)`를 만들어 `{ api, demo }`를 돌려주고, `src/mock/index.ts`의 `createMock`에서 펼쳐 잇는다 (예: `createBookingMock`). 데이터는 `ctx.store`의 `"영역.키"`에만 (그래야 '처음으로'가 지운다), 시각은 `ctx.now()`만.
3. 상담실 쪽 동작(수령 완료 …)은 그 파일의 `demo`에 함수(결과 글을 돌려줌, 끝에 `ctx.notify()`)를 두고 `DemoControls`에 `extends`로 잇고, `src/demo/DemoPage.tsx`의 `SECTIONS`에 묶음 하나를 더한다.
4. 화면은 `useApi().영역.함수()` 또는 `useApiData((api) => …)`로만 부른다.

## 시계

- 화면은 `new Date()` · `Date.now()`를 쓰지 않고 `useNow()`를 쓴다. 가짜 구현도 `clock.now()`만 쓴다.
- 시연: 실제 시각 + 넘긴 날수(저장소 `clock.offsetMs`). 시험: `createMemoryMock({ now })`의 고정 시각 + 넘긴 날수.
- `Clock.subscribe`는 날짜 넘기기 · 처음으로 · 시연 동작(`ctx.notify()`) 때, 그리고 다른 탭(시연 페이지)이 브라우저 저장소를 바꿨을 때(`storage` 이벤트 → `mock.notify()`) 불린다. `useApiData`가 여기에 걸려 있어 화면이 새로 고침 없이 다시 불러온다.
- 날짜 글자는 `src/rules/date.ts`(kstDate · kstTime · addDays) 하나에서, 표시는 한국 시각(`formatKstDate` · `formatDay`).

## 시연 페이지 · 가짜 구현 끼우는 곳

`src/boot.tsx` **한 곳**. `main.tsx`는 `boot()`가 준 `{ api, clock, routes }`만 쓴다. `structure.test.ts`가 다른 파일이 `mock` · `demo`를 가져오면 실패시킨다.

전달 때: `src/mock` · `src/demo`(시연 페이지 · 부품 모음 · 시안) 지움 → `boot.tsx`를 실제 API(`createHttpApi()` 등) + `systemClock`으로 바꿈 → `npm run check:removable`로 미리 확인할 수 있다. 단계별 안내는 [docs/remove-mock.md](docs/remove-mock.md).

## 시험 쓰는 법

- 화면 시험: `renderApp({ path, now })` → 화면을 누르고 보이는 글을 본다. 미리 채운 가짜 구현으로 그리거나 새로 고침을 흉내 내려면 `renderApp({ mock })`(같은 `mock`으로 다시 그림). 반환값 `api`로 결과를 확인하고, `demo`로 상담실 동작을 흉내 내고, `store`로 미리 채운다. 컴포넌트 내부는 보지 않는다 (설계서 #102 '시험 결정').
- 규칙 모듈(점검 일정 · 안전 신호와 경보 · 체크 순서)만 단위 시험을 둔다.
- 전체 여정 하나는 API 묶음 위에서: `src/mock/journey.test.ts` (네이버 예약 들어옴 → 알림톡 링크 → 이름 · 번호로 연결 → 체크 → 보내기 → 수령 완료 → 점검 → 경보 → 연락 완료 → 경과 리포트).
- e2e: `e2e/이름.ego.js`를 더하고 `globalThis.E2E = { app, shots }`를 읽어 단계마다 `OK` / `FAIL`, 끝에 `RESULT PASS|FAIL`을 찍는다. `skeleton.ego.js`의 `device()` · `measure()`(가장 작은 글자 · 누르는 곳 · 가로 넘침)를 가져다 쓴다.

## 디자인 토큰 · 기본 부품 (티켓 #104 · 원문 얼굴 #121)

얼굴은 원문 A 'B-8 밤의 청록'(어두운 청록 바탕 · 금빛 번짐 · 가는 명조 제목 · 카드 없는 헤어라인 · 금색 1px 윤곽 단추 · 각진 모서리)을 따르고, 크기 단계는 원문 실제 사용 값(11 · 10.5px)이 아니라 원문 변수와 설계서 #102 기준을 따른다. 원문 값 → 우리 값 · 대비비는 [docs/style-colors.md](docs/style-colors.md).
값의 기준은 `src/design/tokens.ts`, CSS 변수는 `src/styles/tokens.css` — 둘이 같은지 `styles.test.ts`가 지킨다. **화면 CSS는 변수만 쓴다** (색 값 · 글자 px · 4의 배수 아닌 px를 쓰면 시험이 실패).

### 토큰

| 묶음 | CSS 변수 · 값 |
|---|---|
| 바탕 | `--color-bg` #0C3A37 (화면) · `--color-surface` #072B29 (깊은 면 · PC 왼쪽 메뉴) · `--color-surface-sunken` #09322F (막대 바탕) |
| 띠 바탕 | `--color-accent-soft` #294C40 (금 옅은 판) · `--color-danger-soft` #3A2422 · `--color-warn-soft` #3A3320 · `--color-ok-soft` #173A2E |
| 글자 | `--color-text` #F3EBDA (제목) · `-body` #E6EDEA (본문) · `-control` #C6D4D0 (단추 · 번짐 위 보조) · `-muted` #A9BDB7 (보조) · `-subtle` #85A19A (약한 · 꺼짐 · 입력 힌트) |
| 강조 | `--color-accent` #D8B878 (금색) · `-hover` #E9CF98 (선택됨) · `-muted` #B7A879 (로고 PHARMACY) · `--color-on-accent` #0A2E2B |
| 선 | `--color-border` #7F9C95 (입력칸 · 체크칸 경계 3:1) · `--color-line` · `--color-line-strong` (장식 헤어라인) · `--color-focus` #F3EBDA (포커스 3px · 간격 3px) |
| 상태 | `--color-info` #66A7B3 · `--color-ok` #8FD1B0 · `--color-warn` #E2C489 · `--color-danger` #E8A98E — 늘 아이콘 · 글자와 함께 |
| 장식 | `--color-skeleton` #1A524C · `--glow-title` 금빛 번짐(멈춤, `.glow`) · `--glow-button` · `--shadow-hairline` · `--shadow-cta` |
| 글꼴 | `--font-family` Noto Sans KR 400 · 500 · `--font-family-serif` Noto Serif KR 300 (h1~h3 · 큰 숫자) — `@fontsource` 셀프 호스팅 |
| 글자 | `--font-size-small` 14 · `body` 16 · `input` 16 · `lead` 18 · `h3` 18 · `h2` 20 · `h1` 24 · `display` 32 · `hero` 36 · `headline` 38 (2단계 홈 큰 제목) · `numeral` 48 · `clock` 56 (2단계 홈 시각) — 모두 `calc(Npx * var(--font-scale))`. 굵기 `light` 300 · `regular` 400 · `medium` / `bold` 500 |
| 자간 | `--tracking-title` -.01em · `-button` .18em · `-label` .12em · `-logo` .42em |
| 글자 크게 보기 | `html[data-text-size="large"]` → `--font-scale: 1.2`. 켜기: `setTextSize("large")` (`src/design/textSize.ts`) |
| 간격 | `--space-1` 4 · `2` 8 · `3` 12 · `4` 16 · `5` 20 · `6` 24 · `8` 32 · `10` 40 · `12` 48 |
| 크기 | `--tap-min` 44 · `--control-height` 56 (PC 1024px 이상 48) · `--check-size` 24 · 선 1 / 2 / 강조 4 |
| 모서리 | `--radius-sm` · `md` · `lg` 0 · `cta` 16 (앱 시작 큰 단추 하나) · `pill` 999 (원만) |
| 움직임 | `--motion-duration` 150ms (동작 줄이기 = 0ms, 그리고 모든 요소 animation · transition none). 끝없는 애니메이션 금지 |

### 대비

AA(글자 4.5 · 선 3)를 세 평평한 바탕 · 네 띠 바탕 · 금빛 번짐 가장 밝은 곳에서 잰다 (`contrastRules` in tokens.ts — 띠 · 번짐 위에는 약한 글자 · 안내색을 올리지 않는다). 모자란 원문 색만 색상 · 채도를 두고 명도만 올렸다 (`brandColors` — 시험이 "원본은 모자라고 조정값은 넘는다"를 확인). 표: [docs/style-colors.md](docs/style-colors.md).

꺼짐은 흐린 색만으로 알리지 않는다 — 단추는 채움을 빼고 점선 테두리, 체크 칸은 점선 네모.

### 기본 부품 (`src/ui`, CSS `src/styles/ui.css`)

```tsx
import { Button, Card, Checkbox, Chip, Notice, SkeletonScreen, Switch, TextField } from "../ui";

<Button>다음</Button>                          // primary 금색 1px 윤곽 · 각진 모서리 · 넓은 자간 (화면에 하나)
<Button variant="secondary">나중에 할게요</Button>  // 옅은 헤어라인 윤곽
<Button variant="quiet">이전</Button>             // 글자 + 아래 헤어라인, 높이 44
<Button block disabled>다음</Button>               // 줄 가득 · 꺼짐(점선). 기본 type="button"
<Chip selected={on} onChange={setOn}>소화</Chip>   // aria-pressed, 켜지면 금 윤곽 2px + 옅은 금 판 + ✓
<TextField label="휴대폰 번호" hint="- 없이 숫자만" error={err} inputMode="numeric" />  // 16px, 틀림은 ! + 글 + aria-invalid
<Checkbox label="[필수] 개인정보 수집 · 이용" description="…" checked={v} onChange={…} />  // 줄 전체가 누르는 곳
<Switch checked={on} onChange={setOn} aria-label="알림 받기" />  // role=switch · aria-checked, 켜면 금색 + 동그라미 오른쪽 + ✓, 누르는 곳 48 × 44
<Card title="오늘 복약">…</Card>                    // 바탕 없이 아래 헤어라인. 제목 있으면 이름 붙은 section
<Notice tone="warn" title="오늘은 점검할 날이에요" action={<Button variant="secondary">점검하기</Button>}>1분이면 끝나요.</Notice>
                                                  // tone: info 알림 · ok 완료 · warn 주의 · danger 중요 (아이콘 + 글)
<SkeletonScreen label="복약 문서를 불러오는 중" cards={2} />  // role=status, 움직이지 않음
```

배치 도우미: `.ui-row` (가로 · 8px 간격 · 줄바꿈) · `.ui-stack` (세로 · 16px 간격) · `.ui-visually-hidden`.

### 부품 모음 화면 `/parts` (시연 · 개발용, 전달 때 지움)

`src/demo/PartsGallery.tsx` + `gallery.css`. `boot.tsx`가 `routes`로 끼운다(주 메뉴 틀 밖). 모든 부품 · 글자 단계 · 색 표(대비 수치)를 보고, '글자 크게 보기'와 '휴대폰 너비로 보기(390px)'를 켤 수 있다.

### 대표 화면 시안 `/mockups` (시연 · 개발용, 전달 때 지움 · 티켓 #105)

`src/demo/mockups/`. 화면 3가지(① 상담 전 체크 '고른 증상 자세히' · ② 복약 중 홈 · ③ PC 홈) × 꼴이 다른 3안. 토큰 · 부품만 쓴다.

- `/mockups` — 화면을 골라 안마다 이름 · 좋은 점 · 약점과 휴대폰 390×844 · PC 1440×900(절반 크기) 틀을 나란히 본다
- `/mockups/:screen/:option` — 시안 하나만 (screen = check · home · pc, option = a · b · c)
- 개발 서버: `npm run dev` (5180). 5180이 쓰이고 있으면 `npx vite --port 5185 --strictPort`
- 실측 + 스크린샷: `APP=http://localhost:5185 SHOTS=/저장/폴더 bash e2e/run-e2e.sh mockups`
- 사용자가 고른 안이 이후 화면 티켓의 기준. 고르고 나면 이 폴더째 지워도 된다

### 시험

- `src/design/tokens.test.ts` — 색 표의 모든 글자 · 아이콘/바탕(4.5) · 테두리/바탕(3) · 채운 바탕 조합, 브랜드 조정 표, 글자 단계(16 · 14 · 입력 16 · 12 이하 없음), 간격 4의 배수, 누르는 곳 44
- `src/styles/styles.test.ts` — tokens.css = tokens.ts, 다른 CSS는 변수만(색 · 글자 크기 · 4의 배수 px), 끝없는 애니메이션 없음, 움직임은 `--motion-duration`만, 동작 줄이기 시 전부 끔, 부품 최소 높이 · 너비 44, 입력 16
- `src/ui/ui.test.tsx` — 부품을 이름 · 역할 · 키보드로
- `e2e/parts.ego.js` — 휴대폰 · PC × 글자 보통 · 크게: 본문 16/19.2 · 가장 작은 글자 14/16.8 · 입력 ≥ 16 · 누르는 곳 ≥ 44 · 사이 ≥ 8 · 실제 대비 ≥ 4.5 · 넘침 · 잘림 없음, 끝없는 애니메이션 0, 동작 줄이기 시 움직임 0
