# 주고받는 데이터 모양 (자동 생성)

> 이 파일은 `src/api/*.ts` 타입에서 `npm run docs:api`가 만든다. **손으로 고치지 않는다** — 타입을 고치고 다시 만든다.
> 시험(`npm test`의 `src/apiDocs.test.ts`)이 이 파일이 최신인지 확인한다. 함수별 오류 · 서버 몫은 [api-bundle.md](api-bundle.md).
> 날짜는 한국 날짜 글자 `YYYY-MM-DD`, 시각은 `HH:MM`(한국 시각) 또는 ISO 8601 글자. `Date` 객체를 넘기지 않는다.

## src/api/server.ts

### `ServerCheck`

서버가 받아 둔 상담 전 체크 — sent = 다 보냄 · partial = '여기까지 보내기'로 덜 된 답

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `bookingId` | `string` | 예 | — |
| `kind` | `"sent" \| "partial"` | 예 | — |
| `sentAt` | `string` | 예 | 보낸 때 (ISO) |
| `answers` | `CheckAnswers` | 예 | 보낸 답. sent면 서버가 핵심 18문항 · 생활 · 안전 답을 채운 모양 |
| `guardian` | `GuardianConsent` | 아니오 | — |

### `ConnectResult`

본인 인증 결과 — 연결한 사람 · 그 사람의 예약 전부 · 이미 보낸 체크

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `name` | `string` | 예 | — |
| `phone` | `string` | 예 | 숫자만 (01012345678) |
| `bookings` | `Booking[]` | 예 | 연결한 사람의 예약 전부, 들어온 순서 (네이버 예약을 읽은 결과) |
| `checks` | `ServerCheck[]` | 예 | 그 예약들에 이미 보낸 체크 (다른 기기에서 보낸 것 포함) |

### `SubmitCheckInput`

사전 문진 보내기 입력

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `bookingId` | `string` | 예 | — |
| `answers` | `CheckAnswers` | 예 | — |
| `consent` | `AppConsent` | 예 | 휴대폰에서 받은 앱 동의 (필수 3개가 모두 true여야 한다) |
| `guardian` | `GuardianConsent` | 아니오 | 만 14세 미만이면 보호자 동의 (곁에서 동의한 때) |
| `partial` | `boolean` | 아니오 | true = '여기까지 보내기'(덜 된 답). 다시 보내면 덮어쓴다 |

### `ServerApi`

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `connect` | `input: ConnectInput` | `ConnectResult` | 본인 인증. 알림톡 링크의 예약코드(linkCode)의 예약자와 이름 · 번호가 맞으면 이어진다 (인증번호 없음). 링크가 없거나 그새 취소 · 지났으면 전에 연결한 이름 · 번호, 또는 열 수 있는 네이버 예약의 예약자와 같으면 이어진다. 연결한 뒤에도 같은 이름 · 번호(linkCode null)로 다시 불러 최신 예약 · 보낸 체크를 받는다. 맞지 않으면 ApiError("no-match") |
| `submitCheck` | `input: SubmitCheckInput` | `ServerCheck` | 사전 문진 보내기 — 서버가 체크 순서 규칙으로 다시 검사하고 핵심 18문항 · 생활 · 안전 답을 채워 둔다. 돌려주는 것은 서버가 받아 둔 모양 |
| `changeTarget` | `bookingId: string, target: BookingTarget` | `Booking` | 상담 받을 사람 바꾸기 (본인 · 아이 · 다른 분). 다른 분이면 그분 이름 · 휴대폰이 예약자가 되어, 그분 휴대폰으로 연결해 체크한다 |

### `Server`

서버에 묻는 것 전부: 2단계까지 ServerApi 셋 + 6단계 CourseApi 넷

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `server` | `ServerApi` | 예 | — |
| `course` | `CourseApi` | 예 | — |

## src/api/types.ts

### `BookingStatus`

예약 상태 — 네이버 예약을 읽은 결과 (ADR 0003). 고객 웹 안에서는 예약하지 않는다: 신청 · 바꾸기 · 취소는 모두 네이버 예약에서 한다. 확정 = 약국(백오피스)이 확인한 예약. 취소 = 네이버에서 취소됨. 완료 = 상담을 받고 약을 받았다(수령 완료) — 수령 때 진행 중이던 예약은 날짜가 수령일 뒤여도 모두 완료. 수령 뒤에 들어온 예약만 다음 상담

```ts
type BookingStatus = "확정" | "취소" | "완료";
```

### `BookingTargetKind`

대상 = 상담을 받을 사람. 본인 · 휴대폰 없는 아이 · 다른 분 (GLOSSARY)

```ts
type BookingTargetKind = "본인" | "아이" | "다른 분";
```

### `BookingTarget`

예약자 바꾸기 때 고르는 대상. 아이 = 이름만(휴대폰은 보호자 번호 그대로), 다른 분 = 그분 이름 · 휴대폰(그분이 예약자가 된다)

```ts
type BookingTarget = { kind: "본인" } | { kind: "아이"; name: string } | { kind: "다른 분"; name: string; phone: string };
```

### `Booking`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | `string` | 예 | — |
| `code` | `string` | 예 | 매장에서 방문 등록할 때 쓰는 4자리 예약번호 |
| `date` | `string` | 예 | — |
| `time` | `string` | 예 | — |
| `status` | `BookingStatus` | 예 | — |
| `target` | `BookingTargetKind` | 예 | 대상. 한 연결(휴대폰)에 대상마다 진행 중 예약이 하나씩 있을 수 있다 |
| `name` | `string` | 예 | 예약에 올라 있는 이름 · 휴대폰 (예약자). 본인 = 연결한 이름 · 휴대폰, 아이 = 아이 이름 + 보호자(연결한) 휴대폰, 다른 분 = 그분 이름 · 휴대폰 |
| `phone` | `string` | 예 | 숫자만 (01012345678). '-'는 화면이 보일 때 넣는다 (#129) |
| `guardianName` | `string` | 아니오 | 대상이 아이일 때 보호자 (연결한 사람) 이름 |
| `requestedAt` | `string` | 예 | 예약이 들어온 때 ISO 문자열 (목록 순서) |

### `BookingSlotInput`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `date` | `string` | 예 | — |
| `time` | `string` | 예 | — |

### `BookingApi`

예약: 네이버 예약을 읽기만 한다 (ADR 0003). 남은 쓰기는 상담 전 체크의 '다른 분이 방문'(예약자 바꾸기) 하나

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `mine` | 없음 | `Booking[]` | 내 예약 전부, 들어온 순서 (앞이 먼저) |
| `changeTarget` | `id: string, target: BookingTarget` | `Booking` | 대상 바꾸기 (예약자 이름 · 휴대폰도 따라 바뀐다). 시간 · 상태는 그대로. 진행 중 예약만, 이미 진행 중 예약이 있는 대상으로는 conflict |

### `LinkStatus`

앱 연결 상태. 연결하면 이름 · 휴대폰이 예약자가 된다. 휴대폰은 숫자만 (#129)

```ts
type LinkStatus = { linked: false } | { linked: true; name: string; phone: string };
```

### `ConnectInput`

앱 연결하기 입력. linkCode = 예약 확정 알림톡 링크(/r/예약코드)의 예약코드(방문 예약번호 Booking.code와 다르다), 링크 없이 시작했으면 null

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `linkCode` | `string \| null` | 예 | — |
| `name` | `string` | 예 | — |
| `phone` | `string` | 예 | 숫자만 (01012345678) — 화면은 '-' 없이 보낸다 (#129) |

### `LinkApi`

2단계 앱 연결 (#127): 알림톡 링크 열기 · 이름 · 번호로 연결하기 · 앱 동의 저장 · 바꾸기. 인증번호는 받지 않는다

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `status` | 없음 | `LinkStatus` | — |
| `connect` | `input: ConnectInput` | `LinkStatus` | 연결하기 — 링크의 예약과 이름 · 번호가 맞으면 연결. 링크 없이(linkCode null) · 링크의 예약이 그새 취소 · 지났으면 전에 연결한 이름 · 번호이거나 열 수 있는 네이버 예약(확정 · 날짜가 지나지 않음)의 예약자와 같은 이름 · 번호 (사용자 결정 2026-12-18). 맞지 않으면 ApiError("no-match"), 이름 · 번호 모양이 틀리면 ApiError("invalid-input") |
| `consent` | 없음 | `AppConsent \| null` | 앱 동의 기록 (아직 안 했으면 null). 처음 한 번만 받는다 (#109) |
| `saveConsent` | `input: AppConsentInput` | `AppConsent` | 앱 동의 저장 (처음). 필수 셋이 다 아니면 ApiError("invalid-input"), 연결 전이면 ApiError("not-linked") |
| `updateOptional` | `opt: Partial<Record<AppOptKey, boolean>>` | `AppConsent` | 선택 동의 바꾸기 ('내 정보'). 이미 체크를 보냈으면 서버에도 알린다. 동의 기록이 없으면 ApiError("not-found") |
| `courseConsents` | `course: Pick<CourseDocument, "name" \| "forChild" \| "age">` | `CourseConsents` | 동의 내역 — 앱 동의 기록과 같은 항목은 그 값. course = 지금 복약 문서 (아이 약이면 보호자 줄을 넣는다) |
| `saveCourseConsents` | `changes: ConsentChanges, from: "list" \| "switch"` | `void` | 선택 동의 바꾸기. from = 바꾼 곳: list = 동의 내역의 저장 · switch = 내 정보의 켜기 |
| `confirmConsents` | 없음 | `void` | 동의 확인 칸의 '확인했어요' |

### `CheckApi`

2단계 상담 전 체크: 이어서 하기 저장 · 보내기 · 상태 (#109). 보호자 동의 요청은 #112. 답 모양은 api/check.ts

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `status` | 없음 | `CheckStatus` | 지금 체크 상태 — 확정된 예약이 있어야 체크를 한다 |
| `draft` | 없음 | `CheckAnswers \| null` | 이어서 하기: 저장된 답 (없으면 null) |
| `saveDraft` | `answers: CheckAnswers` | `void` | 이어서 하기 저장. 앱 동의 전에는 저장하지 않는다 → ApiError("conflict"). 확정 예약이 없으면 ApiError("not-found") |
| `submit` | `answers: CheckAnswers` | `void` | 보내기 — 덜 된 곳이 있으면 ApiError("invalid-input", 첫 안내). 보내면 저장된 답은 지운다 |
| `sendPartial` | `answers: CheckAnswers` | `void` | 여기까지 보내기 (원문 '저장' → '여기까지 보내기' :54561-54571 · saveNow :25567) — 덜 된 답도 지금까지 쓴 만큼 한약사에게 보낸다. 남은 질문은 상담 때. 이어서 하기 답으로도 저장해 끝까지 이어 할 수 있다(끝까지 보내면 이 기록은 지운다). 앱 동의 · 보호자 동의 전이면 ApiError("conflict") |
| `guardian` | 없음 | `GuardianConsent` | 지금 체크(확정 예약)의 보호자 동의 상태 (휴대폰 안에 둔다) |
| `agreeGuardianHere` | 없음 | `GuardianConsent` | 보호자가 곁에 있어 이 화면에서 직접 동의 (보호자 휴대폰 문자 동의는 뺌 — 사용자 결정 2026-12-21) |

### `CourseDose`

하루 복용 시간표 한 줄 (고객 화면 '오늘 복약'. 누르는 단추 없음)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `slot` | `"아침" \| "점심" \| "저녁" \| "자기 전"` | 예 | 아침 · 점심 · 저녁 · 자기 전 |
| `time` | `string` | 예 | 'HH:MM' (한국 시각) |
| `what` | `string` | 예 | 무엇을 얼마나 ('탕약 1봉') |

### `CourseCheck`

점검 일정 한 줄. 규칙은 src/rules/course/schedule.ts (수령일 = 1일째)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `day` | `number` | 예 | N일째 |
| `date` | `string` | 예 | 그 날짜 'YYYY-MM-DD' = 수령일 + (N − 1)일 |
| `stage` | `CheckInStage` | 예 | — |

### `Course`

복약 문서 — 수령 완료 때 한 상담에 하나 생긴다. 고객 화면에는 처방 이름이 없다('맞춤 한약'). n일째 · 다음 점검은 저장하지 않고 화면이 시계로 센다 (src/rules/course/schedule.ts).

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | `string` | 예 | — |
| `name` | `string` | 예 | 고객 이름 ('○○님을 위한 맞춤 한약'). 아이 계정이면 아이 이름 |
| `forChild` | `boolean` | 아니오 | 아이(자녀) 계정의 복약 문서 — 홈에 '자녀 ○○ 님의 기록이에요' 띠가 뜬다 (#117) |
| `form` | `string` | 예 | 주 제형 ('탕' · '정' · '과립제') |
| `days` | `number` | 예 | 복용 일수 ('14일치') |
| `startDate` | `string` | 예 | 수령일 = 1일째, 'YYYY-MM-DD' |
| `timing` | `string` | 예 | '식후 30분' |
| `doses` | `CourseDose[]` | 예 | — |
| `checks` | `CourseCheck[]` | 예 | — |

### `QuestionCategory`

질문 분야 (한약사에게 묻기). 이름 · 자주 묻는 문장은 src/rules/stage6/ask.ts

```ts
type QuestionCategory = "how" | "side" | "drug" | "life" | "order" | "etc";
```

### `Question`

한약사에게 보낸 질문 하나와 (있다면) 그 답

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | `string` | 예 | — |
| `cat` | `QuestionCategory` | 예 | — |
| `text` | `string` | 예 | — |
| `askedAt` | `string` | 예 | 보낸 때 ISO 문자열 |
| `answer` | `{ text: string; by: string; answeredAt: string }` | 아니오 | 한약사의 답 (아직 없으면 undefined) |

### `CourseApi`

6단계 복약 중 — 서버 함수 넷 (#137): 복약 정보 받기 · 답 보내기 · 질문 보내기 · 설정 바꾸기

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `info` | 없음 | `CourseInfo \| null` | 복약 정보 받기 (#145): 복약 문서(복용법 포함) · 점검과 지금 컨디션 기록 · 질문과 답 · 복용 시간 알림 설정 · 복용 기록을 한 번에. 수령 완료 전이면 null. 처방 이름은 담지 않는다 |
| `answer` | `answer: CourseAnswer` | `{ contact: boolean }` | 답 보내기 (#146): 점검 또는 지금 컨디션. contact = 연락 필요(안전 확인에 '예'가 있거나 전반 답이 '불편해졌어요') — 서버가 정한다. 지금 컨디션은 늘 false. 덜 답했거나 점수가 0~10을 벗어나거나 없는 점검 날이면 ApiError("invalid-input"), 이미 답했거나 아직 오지 않은 점검 · 수령 완료 전이면 ApiError("conflict"). 단, 이미 받은 것과 똑같은 점검 답을 다시 보내면(저장됐는데 응답을 못 받음) 오류 대신 처음과 같은 결과를 주고, 또 남기지 않는다 |
| `changeSettings` | `changes: SettingsChanges` | `void` | 설정 바꾸기 (사용자 결정(2026-12-28): 옛 '선택 동의 바꾸기'를 넓혔다) — 선택 동의(consents)와 복용 시간 알림(alarm) 가운데 바꾼 것만 온다. 받지 못하면 화면이 앞 값으로 돌아간다. alarm: 앞 설정에 덮어쓴다(manual · meals · guardian은 통째로). 복용법이 없는데 켜거나, 보호자 없이 받는 사람이 보호자거나, 번호가 휴대폰 꼴이 아니면 ApiError("invalid-input"), 약을 받기 전이면 ApiError("conflict"). 새 약에서 없어진 때의 manual은 서버가 버린다. consents (#146 · 사용자 결정(2026-12-23)): 점검 알림톡 · 점검 기록 저장 · 본사 제공 · 광고 · 건강 앱 · 카카오. 앞서 받은 값(체크와 함께 온 앱 동의)을 바꾼다. 수령 완료 전에도 받는다. 체크를 보내지 않고 약을 받은 손님은 앱을 처음 열 때 고른 선택 동의 5개가 한 번에 온다. 연결 전이면 ApiError("not-linked"). 화면은 link.updateOptional · link.saveCourseConsents를 부르고, 휴대폰 안 층이 이 함수를 부른다 |
| `ask` | `input: { cat: QuestionCategory; text: string }` | `Question` | 한약사에게 질문 보내기. 분야를 안 골랐거나 내용이 비었거나 500자가 넘으면 ApiError("invalid-input"), 복약 중이 아니면 ApiError("conflict") |

### `PharmacyApi`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `booking` | `BookingApi` | 예 | — |
| `link` | `LinkApi` | 예 | — |
| `check` | `CheckApi` | 예 | — |
| `course` | `CourseApi` | 예 | — |

## src/api/check.ts

### `CheckTarget`

누가 상담받나 — 본인 · 휴대폰 없는 아이 · 다른 분. 체크 맨 앞 '누가 상담받으세요?'(#130)에서 골라 예약에 올린다(booking.changeTarget)

```ts
type CheckTarget = "self" | "kid" | "other";
```

### `CheckStart`

'무엇부터 이야기할까요?' 두 갈래: 고민 분야로 시작 · 불편한 곳으로 시작

```ts
type CheckStart = "goal" | "body";
```

### `GoalKey`

고민 분야 8개 (원문 GOALS, N:2713). 한 사람에게는 나이 · 성별에 맞는 6개 안팎만 카드로 보인다

```ts
type GoalKey = "뷰티" | "다이어트" | "여성" | "수면" | "원기" | "소화" | "남성" | "아이";
```

### `ExtraId`

추가 안전 확인 질문 (먹고 토함 · 피임약 · 주의력결핍 약, N:55910) — 값 0 아니요 · 1 예 · 2 모름

```ts
type ExtraId = "purge" | "oc" | "adhd" | "hrt";
```

### `GoalQId`

분야 추가 질문 (원문 QBANK :2763 · 고객 화면 분야 추가 확인, 사용자 결정 2026-12-18) — 질문 · 보기는 rules/check/goalQs.ts

```ts
type GoalQId = | "dtTerm" | "dtPrior" | "dtWater" | "dtBinge" | "dtThy" | "dtMens" | "fmCycle" | "fmPainkill" | "fmAmt" | "fmFibroid" | "kdParent" | "kdYear" | "kdPuberty" | "kdClinic" | "kdGh" | "enStart" | "enCaf" | "enSkip" | "enCheckup" | "mlNight" | "mlAlc" | "mlRecov" | "mlUro" | "btArea" | "btWater" | "btStool" | "btMens" | "digestWhen" | "dgStool" | "dgAlc" | "dgCold" | "slFall" | "slWake" | "slCaf" | "slNight" | "slPill" | "slStress" | "slSnore" | "slShift";
```

### `PregId`

생리 · 임신 · 수유 질문 (N:56000 부근 PGQ) — 값 0 아니요 · 1 예 · 2 모름. 만 15~18세는 maybe 하나만

```ts
type PregId = "now" | "plan" | "lact" | "ivf" | "maybe";
```

### `CheckSex`

성별 (화면 표기는 나이와 상관없이 '여자 · 남자', N:1855)

```ts
type CheckSex = "여" | "남";
```

### `SymptomAnswer`

고른 증상 하나의 답. 원문 저장 이름과의 짝: since = sn(언제부터 0~4) · days = bf(지난 7일 중 며칠 1~4) · tod = td(하루 중 언제, 여러 개) · sev = s(강도 1~10) · dir = 추위 · 더위 '어느 쪽' 0~5(증상 6.2.0만) · shape = 대변 모양 0~2(증상 4.2.0만)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `since` | `number` | 아니오 | — |
| `days` | `number` | 아니오 | — |
| `tod` | `number[]` | 아니오 | 하루 중 언제 (#132, 원문 td :22089 TOD) — 0 아침 · 1 오후 · 2 저녁 · 3 밤 · 4 식후 · 5 때 없음(혼자만). 여러 개 · 고른 순 · 비워도 된다 |
| `intensity` | `number` | 아니오 | — |
| `direction` | `number` | 아니오 | — |
| `shape` | `number` | 아니오 | — |
| `fromGoalCheck` | `true` | 아니오 | 분야 체크에서 고른 증상 (몸 그림에는 부위를 켜지 않고 증상만 이어 둠, 원문 c6 표시 · 우리 이름 fromGoalCheck) — 자세히는 분야 체크 뒤에서 물음 |

### `CheckBody`

몸 그림 답. none = '불편한 곳 없어요'(따로 저장 — 건너뛴 것과 구별) · regions = 고른 부위 번호(고른 순) · picks = 고른 증상 id → 답(고른 순)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `none` | `boolean` | 예 | — |
| `regions` | `number[]` | 예 | — |
| `picks` | `Record<string, SymptomAnswer>` | 예 | — |
| `urgent` | `string[]` | 아니오 | '바로 진료가 먼저인 증상'(위험 신호) 증상 id (고른 순). 지금은 고르는 상자를 원문대로 손님 화면에서 숨겨 새로 채워지지 않는다(2026-12-30) — 자세히 묻지 않고 1순위 고민 후보도 아니다 (#110, N:22182) |
| `etc` | `Record<string, string>` | 아니오 | '그 밖에 · 직접 쓰기': 부위 번호(글자) → 목록에 없는 불편함 (#110, N:22183) |
| `done` | `number[]` | 아니오 | 답한 부위 번호 (#132, 원문 doneR) — 부위 화면과 그 증상 질문을 마치고 넘어간 부위. '다른 부위는 어떠세요?'에서 색칠 · 'n가지 답함' · 다시 누르면 고치러 연다 |
| `ok1` | `boolean` | 아니오 | 몸 그림 확인 칸 (#132, 원문 okInline :26909-26916) — ok1 '표시된 부위와 답이 맞아요' · ok2 '진단이 아닌 상담 참고임을 확인했어요'. 다음을 막지 않는다 |
| `ok2` | `boolean` | 아니오 | — |
| `confirmed` | `boolean` | 아니오 | 몸 그림 확인 '이렇게 보낼게요'를 마쳤나 (#134, 원문 b.done :22222-22224). false = 확인에서 부위를 고치러 갔거나 '다른 부위 더 고르기'를 눌렀음 — 확인으로 돌아오면 [다음] 대신 '확인했어요'(두 칸 다 눌러야). 없으면 마친 것. 앞으로 지나가면(다른 부위 '더 없어요 · 다음') 다시 마친 것 |

### `CheckReturn`

고치러 들어간 화면에서 돌아갈 곳 (#134, 이어서 하기에 저장). review = 확인 화면의 [고치기]로 들어옴(goal = 그때 분야 — 바뀌면 새 분야 체크를 거쳐 확인으로) · via = 몸 그림 '다른 부위는 어떠세요?'(more, 원문 b.ret 'more') · '이렇게 보낼게요'(map, 원문 b81Edit b.ret 'map' :22222)에서 부위로 들어옴 — 그 부위의 ‹ 이전 · 마친 뒤 그리로

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `review` | `{ goal: GoalKey \| null }` | 아니오 | — |
| `via` | `"more" \| "map"` | 아니오 | — |

### `CheckClock`

하루 시계: 한 시(0~23, 글자 키)에 잠 · 식사 · 커피·차 중 하나 + 바깥 줄 '불편이 심한 때'(여럿 가능). edited = 고객이 눌러 내 값으로 정함 (#110, N:1805)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `h` | `Record<string, "slp" \| "meal" \| "caf">` | 예 | — |
| `bad` | `number[]` | 예 | — |
| `edited` | `boolean` | 예 | — |
| `under` | `Record<string, "slp">` | 아니오 | 식사 · 커피·차를 칠해 가려진 잠 칸 — 그 칸을 지우면 잠이 돌아온다 (버그 고침 2026-12-21: 지우면 잠도 사라졌다). 잠 시간은 h의 잠 칸만 센다 |

### `LifeAnswers`

생활 한 칸의 저장 값 (고객이 직접 고른 것만). 하나 고르기 = 보기 번호 · 여러 개 = 보기 번호 목록. 쓰는 중에는 sleepHr(수면 막대에서 고른 시간 4~10)이 더 있고, 보낸 답에는 구간 sleepH5만 있다

```ts
type LifeAnswers = Record<string, number | number[]>;
```

### `CheckHealth`

건강 · 질병과 안전 7문항. dx = 고른 질환(없음 포함) · thy = 갑상선 종류 0~3 · safety = 안전 문항 키 → 0 아니요 · 1 예 · 2 모름

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `dx` | `string[]` | 예 | — |
| `thy` | `number \| null` | 예 | — |
| `safety` | `Record<string, number>` | 예 | — |
| `detail` | `CheckSafetyDetail` | 아니오 | 안전 문항에 '예'라고 한 뒤 창에서 고른 자세한 답. 고르지 않아도 되고, 하나도 없으면 통째로 없다 |

### `CheckSafetyDetail`

'예' 창의 답 — 고른 보기의 글 그대로 (여러 개). 답이 '예'가 아니면 그 문항의 것은 없다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `meds` | `string[]` | 아니오 | 지금 먹는 약 · 건강기능식품 |
| `diet` | `string[]` | 아니오 | 최근 3개월 비만치료제 · 식욕억제제 |
| `dietUse` | `"using" \| "stopped"` | 아니오 | 그 약을 지금도 쓰는지: using 쓰고 있음 · stopped 그만둠 |
| `dietLast` | `number` | 아니오 | 그만뒀을 때 마지막으로 쓴 달 1~12 |
| `herbx` | `string[]` | 아니오 | 한약을 먹고 불편했던 점 |
| `allergy` | `string[]` | 아니오 | 약재 · 음식 알레르기 |

### `CheckCore`

핵심 18문항 점수(0~4)와 불편 합계(K01~K15만 더함, 0~60). 보낼 때 서버가 계산해 붙인다 (#110)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `scores` | `Record<string, number>` | 예 | — |
| `sum` | `number \| null` | 예 | — |

### `CheckAnswers`

상담 전 체크 답 전체 (이어서 하기 저장 · 보내기에 그대로 쓴다). 다음 티켓(#110 · #111 · #112)이 칸을 더한다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `ver` | `3` | 예 | — |
| `target` | `CheckTarget` | 예 | — |
| `birth` | `string` | 예 | 생년월일 8자리 YYYYMMDD (없으면 ""). 앱 동의 전에는 저장하지 않는다 |
| `sex` | `CheckSex \| null` | 예 | — |
| `height` | `number \| null` | 예 | 키 cm · 몸무게 kg, 소수 한 자리까지 (적기 전 null — 기본정보 화면은 둘 다 적어야 다음, #133) |
| `weight` | `number \| null` | 예 | — |
| `start` | `CheckStart \| null` | 예 | — |
| `body` | `CheckBody` | 예 | — |
| `priority` | `{ id: string; value: number } \| null` | 예 | 1순위 고민: 고른 증상 id와 그 강도 1~10 (몸 그림에서 매긴 값 그대로 — 복용 전 기준) |
| `clock` | `CheckClock` | 아니오 | 하루 시계 · 생활 · 건강 · 안전 (#110). 안 건드렸으면 없음 |
| `life` | `LifeAnswers` | 아니오 | — |
| `lifeOpen` | `string[]` | 아니오 | [고치기]로 펴 둔 생활 칸 키 (앞 답이 있어도 접지 않음) |
| `health` | `CheckHealth` | 아니오 | — |
| `core` | `CheckCore` | 아니오 | 보낼 때만 붙는다 (보낸 뒤 읽기용) |
| `goal` | `GoalKey \| null` | 예 | 고민 분야로 시작했을 때 고른 분야 하나 (불편한 곳으로 시작하면 null) |
| `skipChk` | `true` | 아니오 | '추가 질문 모두 건너뛰기'(원문 '이 단계 건너뛰기')를 눌렀나 — 분야 추가 확인 · 고른 증상 자세히를 상담 때 한약사와 (원문 pro56Skip :20294 · skip56). 자세히 빈 칸이 막지 않는다 |
| `chk` | `string[]` | 예 | 분야 체크 가운데 '체크만 하는 칸'(몸 그림 증상과 안 이어진 칸) 이름표. 이어진 칸은 body.picks에서 읽는다 |
| `extra` | `Partial<Record<ExtraId, 0 \| 1 \| 2>>` | 예 | 추가 안전 확인 답. 피임약 · 토함은 예일 때 chk에도 켜진다 |
| `goalQ` | `Partial<Record<GoalQId, number>>` | 아니오 | 분야 추가 질문 답 — 보기 번호 (보기는 goalQs.ts GOAL_QS). 안 골라도 된다. 글 칸 질문은 '모름'만 여기에 |
| `goalMemo` | `Partial<Record<GoalQId, string>>` | 아니오 | 분야 추가 질문의 글 칸 답 (아이 '최근 1년 키 변화' — 원문 qt54) |
| `parentH` | `{ f?: number; m?: number }` | 아니오 | 아이 부모 키 cm (원문 ph72: 아빠 f · 엄마 m) — 한약사가 중간 부모 키를 계산한다 |
| `mens` | `number \| null` | 예 | 지난 생리 양: 0 없음 · 1 적음 · 2 보통 · 3 많음 (여자 만 15~55세) |
| `mensDetail` | `{ lmp?: string; col?: number; clot?: number }` | 아니오 | 생리 자세히 (생리 양이 '없음'이 아닐 때, 원문 g6 서랍 :36252 · MQ :25412). lmp = 마지막 생리 시작일 YYYY-MM-DD 또는 "unknown"(모름) · col = 생리혈 색 MENS_COLOR 번호 · clot = 덩어리 MENS_CLOT 번호. 생리 양을 '없음'으로 고르면 지운다 |
| `preg` | `Partial<Record<PregId, 0 \| 1 \| 2>>` | 예 | — |
| `at` | `string` | 아니오 | 이어서 하기: 마지막으로 연 화면 id (체크 순서 규칙 모듈의 Screen.id) |
| `ret` | `CheckReturn` | 아니오 | 이어서 하기: 고치러 들어간 화면에서 돌아갈 곳 (#134). 보낼 때는 뺀다 |
| `under14` | `boolean` | 아니오 | 대상이 아이일 때 '아이가 만 14세 미만인가요?' 답 (#112 · 대상 화면 안 #130). 생년월일은 보호자 동의 뒤에 받는다 N:56973 |

### `CheckStatus`

체크 상태. no-booking = 확정된 예약이 없음 · ready = 시작 전 · in-progress = 저장된 답 있음 · sent = 보냄

```ts
type CheckStatus = | { state: "no-booking" } /** 체크할 확정 예약이 '다른 분' 예약뿐 — 예약자(그분)의 휴대폰에서 연결해 체크한다. 이 기기에서는 체크를 열지 않는다 (GLOSSARY 예약자) */ | { state: "elsewhere"; bookingId: string; name: string } /** partial = '여기까지 보내기'로 덜 된 답을 보낸 때 · 어느 화면까지 (원문 partial56 · partStep56) — 이어서 끝까지 할 수 있다 */ | { state: "ready" | "in-progress"; bookingId: string; target: CheckTarget; partial?: { sentAt: string; at: string } } | { state: "sent"; bookingId: string; sentAt: string; answers: CheckAnswers; guardian?: GuardianConsent };
```

### `AppReqKey`

앱 동의 필수 3 · 선택 5 (원문 키 그대로)

```ts
type AppReqKey = "age" | "basic" | "sens";
```

### `AppOptKey`

```ts
type AppOptKey = "noti" | "track" | "hq" | "mkt" | "wear";
```

### `AppConsent`

앱 동의 기록 (연결한 사람 하나에 하나). at = 처음 동의한 때, updatedAt = 마지막으로 바꾼 때 (ISO)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `ver` | `string` | 예 | — |
| `req` | `Record<AppReqKey, boolean>` | 예 | — |
| `opt` | `Record<AppOptKey, boolean>` | 예 | — |
| `ageByGuardian` | `true` | 아니오 | 본인이 만 14세 미만이라 '만 14세 이상입니다'(req.age) 대신 보호자 동의를 근거로 받았다 |
| `at` | `string` | 예 | — |
| `updatedAt` | `string` | 예 | — |

### `AppConsentInput`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `req` | `Record<AppReqKey, boolean>` | 예 | — |
| `opt` | `Record<AppOptKey, boolean>` | 예 | — |
| `ageByGuardian` | `boolean` | 아니오 | 본인 대상이 만 14세 미만: '만 14세 이상입니다'(req.age) 대신 체크에서 받은 보호자 동의를 근거로 한다. 지금 체크(확정 예약)의 보호자 동의가 끝나 있어야 한다 — 아니면 ApiError("invalid-input") |

## src/api/guardian.ts

### `GuardianHow`

보호자 동의 방법: here = 보호자가 곁에서 이 화면에서 직접 동의

```ts
type GuardianHow = "here";
```

### `GuardianConsent`

지금 체크(확정 예약 하나)의 보호자 동의. none = 아직 없음 · agreed = 동의 받음 (휴대폰 안에 두고, 체크를 보낼 때 함께 보낸다)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `state` | `"none" \| "agreed"` | 예 | — |
| `how` | `GuardianHow` | 아니오 | — |
| `agreedAt` | `string` | 아니오 | 동의한 때 (ISO) |

## src/api/stage6.ts

### `CheckInStage`

점검 단계 이름 — 복약 문서의 점검 일정이 담아 준다

```ts
type CheckInStage = "첫 반응" | "중간 점검" | "다 드실 즈음" | "다 드신 뒤";
```

### `Overall`

전반 답: 편해졌어요 · 비슷해요 · 불편해졌어요

```ts
type Overall = "better" | "same" | "worse";
```

### `SafetyKey`

안전 확인: 새로 생긴 이상 · 묽은 변 · 새 약 · 임신 가능성(대상만)

```ts
type SafetyKey = "new" | "dia" | "med" | "pg";
```

### `OnTime`

정해진 때에 챙겨 드셨나: 대체로 그랬어요 · 가끔 달랐어요 · 자주 달랐어요. 연락 필요를 정하는 데는 쓰지 않는다

```ts
type OnTime = "mostly" | "sometimes-off" | "often-off";
```

### `CourseAnswer`

답 하나 (점검 또는 지금 컨디션). scores는 리포트 불편 순서대로 0~10

```ts
type CourseAnswer = | { kind: "check-in"; day: number; scores: number[]; overall: Overall; /** 정한 때에 먹었나 — 점검마다 꼭 묻는다 (놓친 점검 채우기에서는 묻지 않는다) */ onTime: OnTime; /** 물은 것은 모두 있어야 한다 */ safety: Partial<Record<SafetyKey, boolean>>; /** 바로 앞 점검을 놓쳤을 때만 — 점수만 있고 전반 답은 없다 */ missed?: { day: number; scores: number[] }; } | { kind: "condition"; scores: number[] };
```

### `ReportDiscomfort`

리포트 불편 하나. 한약사가 정하고 고객 웹은 읽기만 한다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `name` | `string` | 예 | — |
| `pre` | `number \| null` | 예 | 상담 전 점수. 상담에서 새로 정했으면 null |
| `consult` | `number` | 예 | 상담 날 점수 |
| `bodyId` | `string \| null` | 예 | 몸 그림 자리 = 증상 번호('0.7.0'). 그림에 자리가 없으면 null (몸 전체를 옅게 칠한다) |

### `Prescription`

처방 — 이름은 없다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `form` | `"탕" \| "정" \| "환" \| "가루"` | 예 | — |
| `date` | `string` | 예 | 조제일 'YYYY-MM-DD' |
| `herbs` | `{ name: string; raised?: boolean }[]` | 예 | raised = 늘린 약재 |

### `DoseSlot`

약을 먹는 때

```ts
type DoseSlot = "아침" | "점심" | "저녁" | "자기 전";
```

### `DoseTiming`

한약사가 고르는 복용 시점 10가지

```ts
type DoseTiming = "식전 1시간" | "식전 30분" | "식사 직전" | "빈속 (기상 직후)" | "식후 바로" | "식후 30분" | "식후 1시간" | "식간 (식후 2시간)" | "자기 전 30분" | "시간 상관없음";
```

### `Dosing`

복용법 — 상담에서 한약사가 정한다. 고객 웹은 읽기만 한다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `slots` | `{ slot: DoseSlot; timing: DoseTiming }[]` | 예 | 때마다 정한 시점, 하루 1~4번 |
| `amount` | `string` | 예 | 한 번 양 ('1팩 (100ml)' · '1포') |
| `how` | `string` | 예 | 먹는 법 ('가볍게 데워서') |

### `AlarmMeal`

식사 · 잠 시각 'HH:MM' — 알림 시각을 셈하는 바탕

```ts
type AlarmMeal = "wake" | "breakfast" | "lunch" | "dinner" | "bed";
```

### `AlarmGuardian`

복용 시간 알림을 대신 받는 보호자. 손님이 직접 등록하고 동의한다 (문자 인증 없음)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `name` | `string` | 예 | — |
| `relation` | `string` | 예 | 관계 ('딸') |
| `phone` | `string` | 예 | 숫자만 (01012345678). 화면에는 이름과 관계만 보인다 |
| `agreedAt` | `string` | 예 | '보호자께 제 복용 시간을 알리는 데 동의해요'를 체크하고 등록한 때 (ISO) |

### `AlarmSettings`

복용 시간 알림 설정. 알림톡은 앱이 닫혀 있을 때 서버가 보낸다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `on` | `boolean` | 예 | — |
| `channel` | `"kakao" \| "app"` | 예 | 받는 곳. 웹에서는 카카오톡만 고를 수 있다 — app은 설치하는 앱이 생기면 쓴다 |
| `to` | `"self" \| "guardian"` | 예 | 받는 사람. guardian은 보호자를 등록했을 때만 |
| `meals` | `Record<AlarmMeal, string>` | 예 | — |
| `manual` | `Partial<Record<DoseSlot, string>>` | 예 | 손님이 직접 바꾼 시각 'HH:MM' — 바꾼 때만. 나머지는 식사 · 잠 시각과 복용 시점으로 셈한다 (src/rules/stage6/alarm.ts) |
| `guardian` | `AlarmGuardian \| null` | 예 | — |

### `IntakeRecord`

복용 기록 하나. no-answer = 그날 밤 12시까지 답이 없음. 아직 기다리는 때는 담지 않는다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `day` | `number` | 예 | 며칠째 (수령일 = 1) |
| `slot` | `DoseSlot` | 예 | — |
| `result` | `"taken" \| "no-answer"` | 예 | — |

### `SettingsChanges`

'설정 바꾸기'가 받는 것 — 바꾼 것만

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `consents` | `OptionalConsents` | 아니오 | — |
| `alarm` | `Partial<AlarmSettings>` | 아니오 | — |

### `CourseStore`

약을 받은 지점

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `name` | `string` | 예 | 찾아오는 곳 ('현대백화점 판교점 지하 1층') |
| `branch` | `string` | 예 | 짧은 이름 ('판교점') — 전화 단추에 쓴다 |
| `hours` | `string` | 예 | 영업시간 '10:30~20:00' |
| `tel` | `string` | 예 | 전화번호, 숫자만 |

### `Stage6CourseInfo`

복약 문서에 더하는 것

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `discomforts` | `ReportDiscomfort[]` | 예 | 1~4개, 순서 있음 |
| `prescription` | `Prescription` | 예 | — |
| `dosing` | `Dosing \| null` | 예 | 복용법. 아직 정하지 않았으면 null — 상담 탭은 복약 안내서와 전화를 안내한다 |
| `pharmacist` | `string` | 예 | 담당 한약사 이름 |
| `firstVisit` | `string` | 예 | 첫 상담 날 'YYYY-MM-DD' |
| `age` | `number \| null` | 예 | — |
| `sex` | `CheckSex \| null` | 예 | 성별. 모르면 null — 나이와 함께 임신 가능성을 물을지 정한다 (여성 만 15~55세) |
| `store` | `CourseStore` | 예 | — |

### `CourseDocument`

새 네 탭이 쓰는 복약 문서

```ts
type CourseDocument = Course & Stage6CourseInfo;
```

### `CourseInfo`

'복약 정보 받기'가 한 번에 주는 것

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `course` | `CourseDocument` | 예 | — |
| `answers` | `CourseAnswer[]` | 예 | 점검 · 지금 컨디션 기록, 보낸 순서 |
| `questions` | `Question[]` | 예 | 한약사에게 한 질문과 답, 새것부터 |
| `alarm` | `AlarmSettings \| null` | 예 | 복용 시간 알림 설정. 아직 바꾼 적이 없으면 null — 꺼진 채로 시작한다 |
| `intake` | `IntakeRecord[]` | 예 | 지금 약의 복용 기록 (알림톡의 '먹었어요'와 답 없음) |

### `ConsentKey`

동의 내역의 항목. guard = 보호자(법정대리인) 동의

```ts
type ConsentKey = "pi" | "health" | "guard" | "kakao" | "noti" | "track" | "wear" | "mkt" | "hq";
```

### `Consents`

항목마다 동의했나. guard는 만 14세 미만 아이의 약일 때만 있다

```ts
type Consents = Record<Exclude<ConsentKey, "guard">, boolean> & { guard?: boolean };
```

### `ConsentChanges`

저장하기 전에 바꾼 것만

```ts
type ConsentChanges = Partial<Consents>;
```

### `OptionalConsents`

서버에 알리는 선택 동의 — 바꾼 것만. 필수(pi · health · guard)는 바꿀 수 없어 없다

```ts
type OptionalConsents = Partial<Record<Exclude<ConsentKey, "pi" | "health" | "guard">, boolean>>;
```

### `ConsentRecord`

바뀐 기록 하나. at = 바꾼 때('14:32'). 때가 없는 기록은 원문처럼 글이 왼쪽 좁은 칸(64px)에 접힌다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `at` | `string` | 아니오 | — |
| `text` | `string` | 예 | — |

### `CourseConsents`

이 휴대폰에 둔 동의 내역 (서버에 묻지 않는다)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `consents` | `Consents` | 예 | — |
| `history` | `ConsentRecord[]` | 예 | 바뀐 기록, 새것부터 |
| `ask` | `boolean` | 예 | 동의 기록이 없고 아직 '확인했어요'도 누르지 않았나 — 내 정보 맨 위 동의 확인 칸 |
| `alertsOff` | `boolean` | 예 | 점검 알림을 끄기로 고른 기록이 있나 — 고른 적이 없으면 false다 (consents.noti는 그때도 false라 구별하지 못한다). 앱 동의에서 고르지 않고 저장한 것도 끈 것이다 |
