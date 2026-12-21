# API 묶음 — 함수 · 입력 · 출력 · 오류 · 서버가 할 일

> 읽는 사람: 실제 API를 끼울 회사 개발자. 화면은 이 묶음(`PharmacyApi`)만 부르고 서버를 직접 모른다. 지금은 브라우저 저장소에 저장하는 가짜 구현이 이 묶음을 채운다. **그 자리에 실제 구현을 끼우면 된다** — 끼우는 순서는 [remove-mock.md](remove-mock.md).
> 이 문서의 함수 표는 `src/api/types.ts`와 같은지 시험이 확인한다(`npm test`의 `src/apiDocs.test.ts`). 타입을 고치면 이 표도 같이 고쳐야 시험이 통과한다. 주고받는 데이터의 모든 필드는 [api-types.md](api-types.md)(타입에서 자동 생성).

## 1. 한눈에

```ts
PharmacyApi = { booking, link, check, course }   // src/api/types.ts
```

| 영역 | 맡은 일 | 타입 | 함수 |
|---|---|---|---|
| `booking` | 예약 — 네이버 예약을 읽기만 함 · 예약자 바꾸기(상담 전 체크의 '다른 분이 방문') | `BookingApi` | 2개 |
| `link` | 2단계 앱 연결 · 앱 동의 — 알림톡 링크 열기 · 이름 · 번호로 연결(인증번호 없음) · 앱 동의(필수 3 · 선택 5) | `LinkApi` | 6개 |
| `check` | 2단계 상담 전 체크 · 보호자 동의 — 이어서 하기 · 보내기 · 보호자 동의 | `CheckApi` | 10개 |
| `course` | 6단계 복약 중 — 복약 문서 · 한약사에게 묻기 · 이어서 받기 · 보류 · 점검 · 지금 컨디션 · 경보 · 경과 리포트 | `CourseApi` | 12개 |

공통 약속

- 모든 함수는 `Promise`를 돌려준다. 오류는 **`ApiError`를 던진다**(`src/api/errors.ts`): `code`(아래 표) + `message`(한국어, 화면에 그대로 보인다). 서버 오류를 이 모양으로 바꿔 던지고, 네트워크 · 알 수 없는 오류는 그냥 던져도 된다(화면이 "잠시 문제가 생겼어요"를 보인다).
- `message`는 고객이 읽는 글이다. 가짜 구현이 쓰는 글(예: "이름을 두 글자 이상 넣어 주세요")을 그대로 써도 된다.
- 날짜는 한국 날짜 `YYYY-MM-DD`, 시간은 `HH:MM`(한국 시각), 때(`...At`)는 ISO 8601 글자. `Date` 객체를 넘기지 않는다.
- 화면은 **불러온 데이터를 창으로 돌아올 때 · 시계 알림(`clock.subscribe`) 때 다시 불러온다**(`useApiData`, `src/api/context.tsx`). 서버가 바꾼 것(네이버 예약 들어옴 · 답 도착)을 바로 보이려면 실제 구현의 `Clock.subscribe`에서 새로 고침 신호를 보내거나 주기적으로 알리면 된다. 하지 않아도 창으로 돌아오면 반영된다.
- 휴대폰 번호는 주고받을 때 늘 숫자만(`01012345678`)이다. 저장 · 비교도 숫자로 하고, '-'는 화면이 보일 때만 넣는다(`src/rules/phone`, #129).
- 고객 한 명 = 앱 연결한 휴대폰 하나. 모든 함수는 그 고객의 데이터만 다룬다. 연결 세션 방식은 서버가 정한다.

## 2. 오류 코드

| 코드 | 뜻 |
|---|---|
| `invalid-input` | 입력 모양이 틀림 (이름 · 휴대폰 · 빠진 답 …) |
| `no-match` | 앱 연결: 링크의 예약과 이름 · 번호가 맞지 않음(링크 없이면 열 수 있는 네이버 예약 · 전에 연결한 이름 · 번호 어디와도 맞지 않음). 화면은 글 대신 원문 안내 카드('연결이 안 되면')를 알린다 |
| `not-linked` | 앱 연결이 먼저 필요함 |
| `conflict` | 지금 상태에서는 할 수 없음 (이미 진행 중인 예약 · 때가 아님 · 이미 보냄 · 동의 전 …) |
| `not-found` | 찾는 것이 없음 |

## 3. 함수

표의 오른쪽 칸 '서버가 하는 일'은 가짜 구현(`src/mock/`)이 하는 일을 그대로 옮긴 것이다. 같은 일을 서버가 하면 화면은 바뀌지 않는다.

### 예약 — `booking`

예약은 **네이버 예약으로만** 받는다(ADR 0003). 신청 · 바꾸기 · 취소 · 다음 상담은 모두 네이버에서 하고, 화면은 그 자리에서 네이버 예약 주소(`src/config.ts` `NAVER_BOOKING_URL`)를 새 탭으로 연다. 백오피스가 네이버 예약을 확인하면 서버에 `확정` 예약이 생긴다.

| 함수 | 입력 | 출력 | 오류 | 서버가 하는 일 |
|---|---|---|---|---|
| `booking.mine` | 없음 | `Booking[]` | — | 앱 연결한 휴대폰의 예약 전부, 들어온 순서(앞이 먼저). 네이버 예약을 읽은 결과라 상태는 `확정` · `취소` · `완료`뿐이다. `완료` = 그 상담 뒤 약을 받음(수령 완료) — 수령 때 진행 중이던 예약은 예약 날짜가 수령일 뒤여도 모두 `완료`가 된다. 수령 뒤에 들어온 예약만 다음 상담으로 남는다 |
| `booking.changeTarget` | `id: string, target: BookingTarget` | `Booking` | `not-found` `not-linked` `conflict` `invalid-input` | 대상(본인 · 아이 · 다른 분)과 예약자 이름 · 휴대폰을 바꾼다. 시간 · 상태는 그대로. 진행 중 예약만, 이미 진행 중 예약이 있는 대상이면 `conflict`. 다른 분 번호는 `/^01\d{8,9}$/`(원문 :23984), 연결한 번호와 같으면 `invalid-input`. **대상이 바뀌면 그 예약의 보호자 동의(요청 · 동의)를 지운다** — 같은 아이로 돌아와도 새로 받는다. 이어서 하기 답은 지우지 않는다 — 화면이 대상에 맞지 않는 답만 되돌려(원문 relDefaults :3129) 다시 저장한다 (#130). 다른 분으로 바꾸면 그분 번호로 상담 전 체크 주소 알림톡(안 되면 문자)을 보낸다 (원문 :23980) |

### 2단계 앱 연결 · 앱 동의 — `link`

| 함수 | 입력 | 출력 | 오류 | 서버가 하는 일 |
|---|---|---|---|---|
| `link.status` | 없음 | `LinkStatus` | — | 현재 앱 연결 상태. 세션 방식(쿠키 · 토큰)은 서버가 정한다 |
| `link.openLink` | `linkCode: string` | `boolean` | — | **예약 확정 알림톡 링크 `/r/예약코드`를 열 때.** 그 코드의 예약이 있고 `확정`이며 날짜가 오늘이나 뒤면 `true`. 없는 코드 · `취소` · `완료` · 날짜가 지난 예약은 `false` — 까닭 · 이름 · 번호 · 날짜는 돌려주지 않는다(링크만 넘어가도 남의 예약을 볼 수 없게). 화면은 `true`면 코드를 기억하고, 어느 쪽이든 일반 시작 화면으로 간다 |
| `link.connect` | `input: ConnectInput` | `LinkStatus` | `no-match` `invalid-input` | **인증번호 없이 연결한다.** `linkCode`(알림톡 링크의 예약코드 — 방문 예약번호 `Booking.code`와 다르다)의 예약이 열 수 있는 것(`openLink`가 `true`)이면 그 예약자(네이버 예약에 올라온 이름 · 휴대폰)와 이름 · 번호가 같아야 한다. `linkCode`가 `null`(링크 없이 시작)이거나 링크의 예약이 그새 취소 · 지났으면 전에 연결한 적 있는 이름 · 번호(다시 오는 고객의 다시 연결)이거나, 열 수 있는 네이버 예약(확정 · 날짜가 지나지 않음)의 예약자와 같은 이름 · 번호면 이어진다(사용자 결정 2026-12-18). 아니면 `no-match`. 이름 2자 미만 · 휴대폰이 `01[016789]` + 7~8자리가 아니면 `invalid-input`. 번호는 숫자만 견준다. 연결하면 세션을 만들고 이름 · 휴대폰이 예약자가 된다 |
| `link.consent` | 없음 | `AppConsent \| null` | — | 앱 동의 기록. 처음 한 번만 받는다(없으면 `null`) |
| `link.saveConsent` | `input: AppConsentInput` | `AppConsent` | `not-linked` `invalid-input` | 필수 3개(`age` · `basic` · `sens`)가 모두 `true`여야 저장(아니면 `invalid-input`). 본인 대상이 만 14세 미만이면 `age` 대신 `ageByGuardian: true` — 지금 체크(확정 예약)의 보호자 동의가 끝나 있어야 한다(아니면 `invalid-input`), 기록에 `ageByGuardian: true`. `at`은 처음 동의한 때, `updatedAt`은 서버 시각 |
| `link.updateOptional` | `opt: Partial<Record<AppOptKey, boolean>>` | `AppConsent` | `not-found` | 선택 동의(`noti` · `track` · `hq` · `mkt` · `wear`)만 바꾼다. 기록이 없으면 `not-found`. `mkt`는 `course.setContinueMarketing`과 같은 값 |

### 2단계 상담 전 체크 · 보호자 동의 — `check`

| 함수 | 입력 | 출력 | 오류 | 서버가 하는 일 |
|---|---|---|---|---|
| `check.status` | 없음 | `CheckStatus` | — | 체크할 예약 = 아직 오지 않은 확정 예약 중 가장 가까운 것(대상이 `다른 분`인 예약은 빼고 — 예약자인 그분 휴대폰에서 체크). 그런 예약이 없고 `다른 분` 확정 예약만 있으면 `elsewhere`(그분 이름, 화면은 안내만 · 체크를 열지 않음), 아무것도 없으면 `no-booking`. 보낸 뒤에는 `sent`(보낸 답 · 보호자 동의 포함) |
| `check.draft` | 없음 | `CheckAnswers \| null` | — | 이어서 하기로 저장된 답(없으면 `null`) |
| `check.saveDraft` | `answers: CheckAnswers` | `void` | `not-found` `conflict` `invalid-input` | 확정 예약 없으면 `not-found`(`다른 분` 예약만 있으면 `conflict`). 앱 동의 전 · 이미 보낸 체크 · 만 14세 미만인데 보호자 동의 전이면 `conflict`(저장하지 않는다). 넣다 만 생년월일은 저장하지 않고 `""`로 둔다. `target`은 예약의 대상에서 서버가 정한다 |
| `check.submit` | `answers: CheckAnswers` | `void` | `not-found` `conflict` `invalid-input` | 덜 된 곳이 있으면 `invalid-input`(첫 안내 글). 앱 동의 전 · 보호자 동의 전은 `conflict`. **서버가 `core`(핵심 18문항 점수 · 불편 합계)를 계산해 붙이고**, 하루 시계 · 앞 답으로 채운 `life` · `health`를 합쳐 저장한다. 임신 중 `now`가 1(예)이면 `preg.plan`(임신 준비 중)은 빼고 저장한다(옛 이어서 하기 답 포함). 이어서 하기 저장분은 지운다. 한약사 PC가 읽는 모양 |
| `check.guardian` | 없음 | `GuardianConsent` | `not-found` | 지금 체크의 보호자 동의 상태. 링크 만료는 **서버 시각**으로 정해 `waiting` · `expired`를 돌려준다. 보호자가 링크에서 동의하지 않았으면 `refused`(`refusedAt`) — 서버는 그때 보호자 이름 · 번호와 저장한 생년월일을 지운다 (원문 g184No :28227) |
| `check.requestGuardian` | `input: GuardianRequestInput` | `GuardianConsent` | `not-found` `invalid-input` `conflict` | **보호자 휴대폰으로 동의 링크 문자를 보낸다.** 이름 2자 이상 · 휴대폰 숫자 10자리 이상(원문대로 앞자리는 보지 않음, `invalid-input`). 링크는 10분, 번호당 최대 3번. 번호가 바뀌면 먼저 보낸 링크를 닫고 1번째부터, 같은 번호면 다시 보내기와 같다. 이미 동의를 받았거나 보호자가 동의하지 않았으면(`refused`) `conflict`. 보호자 번호가 연결한 번호와 같으면 `invalid-input` (#130, 숫자로 견줌) |
| `check.resendGuardian` | 없음 | `GuardianConsent` | `not-found` `conflict` | 같은 번호로 다시 보내기(문자 다시 발송). 3번을 넘기거나 `refused`면 `conflict`, 먼저 보낸 요청이 없으면 `not-found` |
| `check.agreeGuardianHere` | 없음 | `GuardianConsent` | `not-found` `conflict` | 보호자가 곁에서 이 화면으로 동의 → `agreed`(`how: "here"`). 이미 동의했거나 `refused`면 `conflict` |
| `check.sendPartial` | `answers: CheckAnswers` | `void` | `not-found` `conflict` `invalid-input` | **여기까지 보내기**(원문 '저장' → 확인 칸 f3-sv :54561-54571). 덜 된 곳이 있어도 지금까지 쓴 답을 보낸다 — 이어서 하기로도 저장하고(`saveDraft`와 같은 규칙 · 같은 오류), 한약사 PC가 '중간에 보낸 답'으로 읽게 따로 남긴다. `check.status`가 `partial`(`sentAt` 보낸 시각 · `at` 멈춘 화면)을 돌려준다. 끝까지 `check.submit` 하면 지운다 |
| `check.restartCheck` | 없음 | `void` | `not-found` | 처음부터 다시 — 보호자가 동의하지 않은 뒤 화면의 [처음 화면으로](원문 ikReset :28205). 이 예약의 보호자 동의 기록(`refused` 포함)과 이어서 하기 답을 지운다. 예약 · 앱 동의는 그대로 |

### 6단계 복약 중 — `course`

| 함수 | 입력 | 출력 | 오류 | 서버가 하는 일 |
|---|---|---|---|---|
| `course.current` | 없음 | `Course \| null` | — | 복약 문서. 수령 완료 전이면 `null`. 서버가 수령 완료 때 만든다: `doses`(때 · 시각 · 무엇), `checks`(점검 일정), `baseline`(복용 전 기준 = 가장 최근에 보낸 체크에서) |
| `course.ask` | `input: { cat: QuestionCategory; text: string }` | `Question` | `conflict` `invalid-input` | 복약 중이 아니면 `conflict`. 분야를 안 골랐거나 내용이 비면(500자까지만 받음) `invalid-input`. **`answerBy`(이때까지 답을 드려요)를 서버가 계산**: 영업시간 10:30~20:00 기준, `side`(불편 · 부작용) 30분 · 나머지 2시간 |
| `course.questions` | 없음 | `Question[]` | — | 보낸 질문과 한약사 답, 새것부터 |
| `course.markAnswerRead` | `id: string` | `void` | `not-found` | 답이 있는 질문에 `readAt`을 남긴다(상담 목록의 '새 답' 표시가 '읽었어요'로). 답이 없는 질문이면 `not-found`. 이미 읽은 것은 조용히 지나간다 |
| `course.continueMarketing` | 없음 | `ContinueMarketing` | — | 이어서 받기 카드의 광고 수신. 앱 동의 기록이 있으면 `opt.mkt`가 기준(켜져 있으면 `agree`, 꺼졌는데 괜찮아요를 골랐으면 `decline`, 아니면 `unset`) |
| `course.setContinueMarketing` | `agree: boolean` | `void` | — | 고른 것을 저장하고, 앱 동의 기록이 있으면 `opt.mkt`와 `updatedAt`도 함께 바꾼다 |
| `course.hold` | 없음 | `CourseHold \| null` | — | 조제 보류(확인할 답 N건) · 진료 뒤 재방문 안내. 풀렸으면 `null`. 보류는 상담실이 건다 |
| `course.checkIns` | 없음 | `CheckInRecord[]` | — | 점검 · 지금 컨디션 기록, 보낸 순서 |
| `course.submitCheckIn` | `day: number, answers: CheckInAnswers` | `CheckInResult` | `conflict` `invalid-input` | 복약 중이 아니거나 그 날 점검이 없거나 **그 점검이 지금 열려 있지 않거나**(점검은 그날부터 다음 점검 날 전까지, 다 드신 뒤 점검은 다 드신 뒤 14일까지 — `openCheckIn`) 이미 답했으면 `conflict`, 덜 답했으면 `invalid-input`. **서버가 판정**: 핵심 점수 · 불편 합계 · 안전 신호(`safety`) · 경보 까닭(`reasons`). 까닭이 있으면 `연락 필요` 경보를 만든다. 다 드신 뒤 점검이고 경보가 없으면 경과 리포트를 보낸다 |
| `course.submitCondition` | `answers: CheckInAnswers` | `CheckInResult` | `conflict` `invalid-input` | 지금 컨디션 남기기(점검 날이 아니어도 됨). 복약 중이 아니면 `conflict`, 덜 답했으면 `invalid-input`. 판정은 점검과 같음(안전 신호는 점검에서만) |
| `course.alerts` | 없음 | `CourseAlert[]` | — | 경보 목록, 생긴 순서. `연락 필요` → `연락 완료`는 **약국이 연락한 뒤 서버(상담실)가 바꾼다** — 이 앱에는 바꾸는 함수가 없다 |
| `course.report` | 없음 | `CourseReport \| null` | — | 다 드신 뒤 점검에 답했고 `연락 필요` 경보가 하나도 없을 때만. 아니면 `null`(보류). 복용 전 기준이 없으면 `from: null`. 판정 문구는 담지 않는다 |

## 4. 서버가 맡을 것

화면이 못 하는 일이다. 가짜 구현은 흉내만 낸다.

| 일 | 어디서 부르나 | 지금(가짜) | 서버가 할 일 |
|---|---|---|---|
| 앱 연결 | `link.openLink` · `link.connect` | 시연 페이지 [네이버 예약 들어옴]이 예약마다 링크 코드(소문자 · 숫자 8자)를 만들고 `/r/코드` 링크 단추를 보인다. 연결은 예약자 이름 · 번호와 견준다. 다시 오는 고객은 브라우저 저장소의 연결 기록과 견준다 | 백오피스가 네이버 예약을 확인할 때 예약마다 짐작하기 어려운 링크 코드를 만들어 예약 확정 알림톡에 `우리 주소/r/코드`로 넣는다. 연결 세션 만들기 · 다시 오는 고객 확인. 인증번호 등 본인 확인을 더 세게 할지는 오픈 전에 회사와 정한다(#125) |
| 보호자 동의 문자 | `check.requestGuardian` · `check.resendGuardian` | 문자 없음. 시연 페이지(`/demo`) '보호자 동의함' · '보호자 동의 안 함'이 보호자 대신 누름 | 보호자 휴대폰에 동의 링크 문자 발송(링크 **10분**, 번호당 **최대 3번**, 번호가 바뀌면 1번째부터). **보호자가 여는 동의 페이지**(보호자 휴대폰 웹)와 동의 기록. 이 앱에는 그 페이지가 없다. 동의하면 `check.guardian`이 `agreed`를, **동의하지 않으면 `refused`**를 돌려준다(그때 보호자 이름 · 번호 · 저장한 생년월일을 지운다). 만료는 서버 시각 |
| 중간에 보낸 답 | `check.sendPartial` | 브라우저 저장소에 답 · 보낸 시각을 남기고 `check.status`의 `partial`로 돌려준다 | 한약사 PC에 '중간에 보낸 답'(멈춘 화면 · 시각과 함께)을 보인다. 끝까지 보내면(`check.submit`) 지운다. 다시 보내면 앞 것을 바꾼다 |
| 만 14세 미만 막기 | `check.saveDraft` · `check.sendPartial` · `check.submit` | 보호자 동의 전이면 `conflict` | 같은 규칙으로 막기(만 14세 미만 = 생년월일이 있으면 만 나이, 아직 없으면 아이 길의 '만 14세 미만인가요?' 답) |
| 알림(문자 · 푸시) — 회사가 정함 | (함수 없음) | **보내지 않는다.** 화면 안 알림 카드도 없다(원문 앱 화면에 없음 — 원문은 이런 소식을 앱 밖 카카오 알림톡으로 보낸다, 2026-12-15 결정). 바뀐 사실은 각 화면이 데이터로 보인다(아래 표 '화면에서 보이는 곳') | 아래 표의 때에 고객에게 알릴지 · 무엇으로(문자 · 알림톡 · 푸시) 보낼지는 회사가 정한다 |
| 점검 알림 시각 | (함수 없음) | **보내지 않는다.** 화면이 시계로 '오늘 점검'을 센다 | 점검 날(`Course.checks[].date` = 수령일 + (N−1)일)에 알림을 보낼지 · **몇 시에 보낼지는 정해지지 않았다**(원문은 점검 알림톡 `raw/assignment/v3/ownherb-pharmacy-v13.15R.html:2300` · `:4706`, 알림 동의를 안 한 고객에게는 보내지 않음 `:1781`). 보낸다면 `AppConsent.opt.noti`가 켜진 고객에게만. 참고로 복약 시각표는 아침 08:00 · 점심 12:30 · 저녁 18:30 · 자기 전 22:00(`src/mock/course.ts`) |
| 판정 · 계산 | `check.submit` · `course.submitCheckIn` · `course.submitCondition` · `course.ask` · `course.report` | 가짜 구현이 규칙 모듈(`src/rules/check/*`, `src/rules/course/*`)을 불러 계산 | 서버가 같은 결과를 내야 한다. 아래 '규칙을 서버도 맞춰야 하는 곳' |
| 시계 | 모든 함수 | 브라우저 시각 + 시연 페이지 '날짜 넘기기' | **서버 시각 하나**로 판정(점검 날 · 보호자 링크 만료 · 질문 답 시각). 화면의 `systemClock`은 표시용 |

### 알림을 보낼 만한 때 (보낼지 · 수단은 회사가 정함)

| 때 | 알림 예시 문구 | 화면에서 보이는 곳 |
|---|---|---|
| 백오피스가 네이버 예약을 확인 | 예약 확정 알림톡 (`예약 시간` · 그 예약의 링크) | 2단계 홈 '상담까지 n일' · '상담 전 체크하기' 칸이 열림 |
| 수령 완료(복약 문서 생김) | 복약이 시작됐어요 | 6단계 복약 중 홈 |
| 한약사가 질문에 답함 | 한약사가 질문에 답했어요 | 상담 목록의 '새 답'(`course.markAnswerRead`로 읽음) |
| 경과 리포트가 보내짐 | 경과 리포트가 왔어요 | 내 경과 '경과 리포트' |

### 규칙을 서버도 맞춰야 하는 곳

판정 규칙은 화면도 쓰기 때문에 `src/rules/check/*` · `src/rules/course/*`(순수 함수, 서버 호출 없음)에 있다. 걷어 내도 지워지지 않는다. 서버가 같은 값을 내도록 이 모듈을 보고 구현하거나(또는 공유 패키지로 뽑기 — 결정 필요) 같은 시험 값으로 맞춘다.

| 서버가 계산하는 값 | 규칙 위치 |
|---|---|
| 체크 보낸 답의 `core`(핵심 18문항 점수 · 불편 합계), `life` · `health` 채우기, 보낼 수 있는지 검사 | `src/rules/check/core.ts` · `life.ts` · `order.ts`(`submitError`) |
| 보호자 동의가 필요한 나이 · 링크 10분 · 3번 | `src/rules/check/guardian.ts` |
| 앱 동의 필수 3 · 선택 5 | `src/rules/check/consent.ts` |
| 점검 일정(수령일 = 1일째, 3 · 7 · 15 · 30(· 45)일째 중 복용 기간 안 + 다 드신 뒤는 마지막 날 + 7) | `src/rules/course/schedule.ts` |
| 점검 · 지금 컨디션의 점수 · 안전 신호 3단계 · 경보 까닭 | `src/rules/course/checkin.ts` · `safety.ts` |
| 경과 리포트 발송 조건(다 드신 뒤 점검 + `연락 필요` 경보 없음)과 내용 | `src/rules/course/checkin.ts`(`reportGate`) · `report.ts` |
| 질문 답 기한(영업시간 · 분야별 30분 / 2시간) | `src/rules/course/ask.ts` |
| 예약 규칙(홈 단계 · 진행 중 예약) | `src/rules/booking.ts` |

## 5. 상담실이 하던 일 (시연 페이지 → 실제)

시연 페이지(`/demo`, `src/demo/DemoPage.tsx`)는 상담실 · 매장 · 보호자가 하는 일을 대신 누른다. 실제로는 이 앱 밖의 시스템이 아래 일을 하고, 그 결과가 위 함수들의 출력으로 나타난다. **이 앱에 그 일을 하는 화면은 없다.**

| 시연 페이지 단추 | 실제로 누가 | 바뀌는 것 |
|---|---|---|
| 네이버 예약 들어옴(이름 · 휴대폰 · 날짜 · 시간) → 알림톡 링크 열기 | 고객(네이버 예약) + 백오피스(확인 · 예약 확정 알림톡) | 그 이름 · 휴대폰의 `확정` 예약과 링크 `/r/코드`가 생김 → 링크로 `link.openLink` · `link.connect` → `booking.mine`에 보임 |
| 보호자 동의함 | 보호자(문자 링크 페이지) | `check.guardian` → `agreed` |
| 보호자 동의 안 함 | 보호자(문자 링크 페이지) | `check.guardian` → `refused` |
| 수령 완료(드릴 것 · 일수 · 수령일) | 매장(5단계 수령) | `course.current`가 생김: 복약 문서 + 점검 일정 + 복용 전 기준 |
| 답 넣기 | 상담실 한약사 | `course.questions`의 `answer` |
| 연락 완료 | 약국(경보 연락 뒤) | `course.alerts`의 `status` · `contactedAt` → 조건이 되면 경과 리포트 발송 |
| 조제 보류 · 진료 뒤 재방문 · 보류 풀기 | 상담실 | `course.hold` |
| 날짜 넘기기 · 처음으로 | (필요 없음) | 시연 전용 |

## 6. 아직 정해지지 않은 것 (회사가 정할 것)

- 연결 세션 방식 · 링크 예약코드 모양 · 이름 · 번호 연결보다 본인 확인을 더 세게 할지(지금은 인증번호 없음, #125 범위 밖)
- 알림(문자 · 알림톡 · 푸시)을 보낼지 · 수단과 비용, 점검 알림을 보낼지 · 보낸다면 시각 (화면 안 알림 카드는 없다)
- 규칙 모듈을 서버와 공유할지(공유 패키지) 서버에서 다시 구현할지
- 보호자 동의 링크 페이지의 주소 · 디자인(이 앱 밖)
- 약국의 실제 네이버 예약 주소(지금은 `src/config.ts`의 임시 주소)
- 서버가 바꾼 것을 화면에 바로 보일 방법(창으로 돌아올 때 새로 고침만 / 주기적 새로 고침 / 실시간 신호)

