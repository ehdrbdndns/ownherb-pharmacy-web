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

서버에 묻는 것 전부: 2단계까지 ServerApi 셋 + 6단계 CourseApi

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
| `updateOptional` | `opt: Partial<Record<AppOptKey, boolean>>` | `AppConsent` | 선택 동의 바꾸기 ('내 정보'). 동의 기록이 없으면 ApiError("not-found") |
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

### `CourseBaseline`

복용 전 기준 — 상담 전 체크의 핵심 18문항 · 1순위 고민. 체크 답이 이어지면 채운다 (복약 중 점검 티켓 #114)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `core` | `Record<string, number>` | 예 | 핵심 18문항 점수 (문항 id → 점수) |
| `priority` | `{ label: string; value: number } \| null` | 예 | 1순위 고민과 그 1~10 값 |
| `sex` | `CheckSex \| null` | 예 | 체크에서 답한 성별 (생리통 · 임신 질문을 물을지) |
| `birth` | `string` | 예 | 체크에서 답한 생년월일 YYYYMMDD ("" = 모름) |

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
| `baseline` | `CourseBaseline \| null` | 예 | 복용 전 기준. 아직 없으면 null |

### `QuestionCategory`

질문 분야 (한약사에게 묻기). 이름 · 자주 묻는 문장은 src/rules/course/ask.ts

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
| `answerBy` | `BookingSlotInput` | 예 | 이때까지 답을 드려요 (영업시간 10:30~20:00 기준, 불편 · 부작용 30분 · 그 밖 2시간) |
| `answer` | `{ text: string; by: string; answeredAt: string }` | 아니오 | 한약사의 답 (아직 없으면 undefined) |
| `readAt` | `string` | 아니오 | 고객이 답을 읽음으로 표시한 때 ISO 문자열 (답이 있고 아직 안 읽었으면 undefined) |

### `ContinueMarketing`

이어서 받기 카드의 광고 수신(선택) 고름. unset = 아직 안 고름 (카드가 묻는다)

```ts
type ContinueMarketing = "unset" | "agree" | "decline";
```

### `CourseHold`

홈에 뜨는 보류 안내: 조제 보류(확인할 답 N건) · 진료 뒤 재방문

```ts
type CourseHold = { kind: "hold"; checkCount: number } | { kind: "defer" };
```

### `CourseApi`

6단계 복약 중: 복약 문서 조회 · 한약사에게 묻기 · 이어서 받기 광고 수신 · 보류 안내 · 점검 · 지금 컨디션 · 경보

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `info` | 없음 | `CourseInfo \| null` | 복약 정보 받기 (#145): 복약 문서 · 점검과 지금 컨디션 기록 · 질문과 답을 한 번에. 수령 완료 전이면 null. 처방 이름은 담지 않는다 |
| `current` | 없음 | `Course \| null` | 지금 복약 중인 문서. 수령 완료 전이면 null |
| `ask` | `input: { cat: QuestionCategory; text: string }` | `Question` | 한약사에게 질문 보내기. 분야를 안 골랐거나 내용이 비면 ApiError("invalid-input"), 복약 중이 아니면 ApiError("conflict") |
| `questions` | 없음 | `Question[]` | 보낸 질문과 답, 새것부터 |
| `markAnswerRead` | `id: string` | `void` | 한약사의 답을 읽음으로 표시한다. 답이 없는 질문이면 ApiError("not-found") |
| `continueMarketing` | 없음 | `ContinueMarketing` | 이어서 받기 카드의 광고 수신(선택). 앱 동의 기록(link.consent)의 '광고성 정보 받기'와 같은 값 — 그 기록에서 받겠다고 했으면 'agree' |
| `setContinueMarketing` | `agree: boolean` | `void` | 받을게요(true) · 괜찮아요(false). 앱 동의 기록이 있으면 그 선택 항목에도 함께 저장하고 고른 때를 남긴다 |
| `hold` | 없음 | `CourseHold \| null` | 조제 보류 · 진료 뒤 재방문이면 그 안내, 아니면(풀렸으면) null |
| `checkIns` | 없음 | `CheckInRecord[]` | 점검 · 지금 컨디션 기록, 보낸 순서 (#114). 열린 점검은 src/rules/course/checkin.ts openCheckIn으로 센다 |
| `submitCheckIn` | `day: number, answers: CheckInAnswers` | `CheckInResult` | 점검 보내기 (#114). 오늘이 그 점검 날이 아니거나 이미 답했으면 ApiError("conflict"), 덜 답했으면 ApiError("invalid-input"). 안전 신호 · 경보를 판정해 기록하고, 경보가 생기면 '연락 필요' 경보를 하나 남긴다 (규칙 src/rules/course/safety.ts) |
| `submitCondition` | `answers: CheckInAnswers` | `CheckInResult` | 지금 컨디션 남기기 (#114). 점검 날이 아니어도 된다. 덜 답했으면 ApiError("invalid-input") |
| `alerts` | 없음 | `CourseAlert[]` | 경보 목록, 생긴 순서 (#114). 연락 완료는 #115가 더한다 — 연락 필요 경보가 있으면 경과 리포트는 보류 (src/rules/course/checkin.ts reportGate) |
| `report` | 없음 | `CourseReport \| null` | 경과 리포트 (#115). 다 드신 뒤 점검에 답했고 연락 필요 경보가 하나도 없을 때만, 아니면 null (보류 규칙 src/rules/course/checkin.ts reportGate) |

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
| `urgent` | `string[]` | 아니오 | '바로 진료가 먼저인 증상'(위험 신호) 증상 id (고른 순). 몸 그림 부위 화면에 따로 있다 — 자세히 묻지 않고 1순위 고민 후보도 아니다 (#110, N:22182) |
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

생활 한 칸의 저장 값 (고객이 직접 고른 것만). 하나 고르기 = 보기 번호 · 여러 개 = 보기 번호 목록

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

## src/api/checkin.ts

### `CheckInStage`

```ts
type CheckInStage = (typeof CHECK_IN_STAGES)[number];
```

### `CheckInKind`

기록 종류 — 점검(정해진 날) · 지금 컨디션(언제든)

```ts
type CheckInKind = "check-in" | "condition";
```

### `SafetyLevel`

안전 신호 3단계 (GLOSSARY): 119 · 오늘 연락 · 알려 주세요

```ts
type SafetyLevel = "119" | "today" | "tell";
```

### `CoreAnswer`

핵심 문항 하나의 답. K01~K15 · W01 = 며칠(0 없었어요 ~ 4 매일) + 얼마나(1~10, 며칠이 0이면 없음) / A01 · A02 = 어느 쪽(dir)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `days` | `number` | 아니오 | — |
| `intensity` | `number` | 아니오 | — |
| `direction` | `number` | 아니오 | — |

### `CheckInAnswers`

점검 · 지금 컨디션 답 (화면이 모으는 그대로). 묻지 않은 칸은 비어 있다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `take` | `number` | 아니오 | 얼마나 챙겨 드셨나요? 0 거의 안 빠뜨림 · 1 2~3번 빠뜨림 · 2 절반쯤 · 3 거의 못 먹음 (다 드신 뒤에는 묻지 않음) |
| `sideAny` | `boolean` | 아니오 | 복용 후 새로 생긴 증상이 있나요? |
| `side` | `string[]` | 예 | 고른 새 증상 (안전 3단계 목록의 글 그대로) |
| `core` | `Record<string, CoreAnswer>` | 예 | 핵심 문항 id → 답 |
| `priority` | `number` | 아니오 | 1순위 고민 0~10 (0 없었어요 · 1 가벼움 ~ 10 견디기 힘듦) |
| `overall` | `number` | 아니오 | 복용 전과 비교한 전반 변화 0 많이 좋아짐 · 1 조금 좋아짐 · 2 비슷함 · 3 조금 나빠짐 · 4 많이 나빠짐 |
| `star` | `number` | 아니오 | 만족 별 1~5 (다 드실 즈음만) |
| `loose` | `boolean` | 아니오 | 하루 3번 이상 묽은 변을 본 날이 있었나요? |
| `newMed` | `boolean` | 아니오 | 새로 시작한 약 · 건강기능식품 · 치료 · 시술 |
| `pregnant` | `boolean` | 아니오 | 생리 예정일이 지났거나 임신 가능성 (여성 15~55세만) |
| `surgery` | `boolean` | 아니오 | 수술 · 치과 발치 예정 |
| `taste` | `number` | 아니오 | (지금 컨디션) 약 맛 0 아주 써요 ~ 4 맛있어요 |
| `ease` | `number` | 아니오 | (지금 컨디션) 복용 편의 0 매우 불편 ~ 4 매우 편함 |

### `AlertReason`

경보 까닭 하나 (약국이 연락해야 하는 이유). kind는 원문 경보 조건 이름

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `kind` | `"side" \| "worse" \| "severe" \| "overall" \| "star" \| "loose" \| "pregnancy"` | 예 | — |
| `text` | `string` | 예 | 화면 · 약국 알림에 보일 글 ('2단계 이상 악화: 잠들기 1 → 3') |

### `CheckInRecord`

점검 · 지금 컨디션 기록 하나 (보낸 뒤 바뀌지 않는다)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | `string` | 예 | — |
| `kind` | `CheckInKind` | 예 | — |
| `day` | `number` | 예 | N일째 (수령일 = 1일째). 점검이면 그 점검 날 |
| `stage` | `CheckInStage` | 아니오 | 점검 단계 (점검만) |
| `at` | `string` | 예 | 보낸 때 ISO |
| `answers` | `CheckInAnswers` | 예 | — |
| `core` | `Record<string, number>` | 예 | 핵심 문항 점수 0~4 (A01 · A02는 어느 쪽 값) — 답에서 계산 |
| `sum` | `number \| null` | 예 | 불편 합계 K01~K15 (값이 없으면 null) |
| `safety` | `SafetyLevel \| null` | 예 | 안전 신호 (없으면 null) |
| `reasons` | `AlertReason[]` | 예 | 경보 까닭 (없으면 빈 목록) |

### `CourseAlert`

경보 하나 — 약국이 고객에게 연락해야 하는 상태. 연락 완료는 #115가 바꾼다

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | `string` | 예 | — |
| `recordId` | `string` | 예 | 경보를 만든 기록 |
| `kind` | `CheckInRecord["kind"]` | 예 | — |
| `day` | `number` | 예 | — |
| `stage` | `CheckInRecord["stage"]` | 아니오 | — |
| `safety` | `SafetyLevel \| null` | 예 | — |
| `reasons` | `AlertReason[]` | 예 | — |
| `at` | `string` | 예 | 만든 때 ISO |
| `status` | `"연락 필요" \| "연락 완료"` | 예 | — |
| `contactedAt` | `string` | 아니오 | 연락 완료한 때 ISO (#115) |

### `ReportGate`

경과 리포트 발송 상태 — 다 드신 뒤 점검 전 · 보류(연락 완료 전 경보가 있음) · 보낼 수 있음 (#115가 리포트를 만든다)

```ts
type ReportGate = { state: "not-yet" } | { state: "hold"; alertIds: string[] } | { state: "ready" };
```

### `CheckInResult`

점검 · 지금 컨디션을 보낸 결과

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `record` | `CheckInRecord` | 예 | — |
| `alert` | `CourseAlert \| null` | 예 | 이 답으로 생긴 경보 (없으면 null) |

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

## src/api/report.ts

### `ReportItem`

핵심 문항 하나의 바뀐 값 (점수 0~4)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | `string` | 예 | — |
| `name` | `string` | 예 | 짧은 이름 ('잠들기') |
| `from` | `number` | 예 | — |
| `to` | `number` | 예 | — |

### `CourseReport`

경과 리포트 — 다 드신 뒤 점검에 답하면 받는 복용 전후 비교 한 장 (GLOSSARY). 판정 문구(좋아짐 · 나빠짐 · 효과 …)는 담지 않는다. 답하신 값과 그 차이만.

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `day` | `number` | 예 | 다 드신 뒤 점검 날 (N일째) |
| `sentAt` | `string` | 예 | 보낸 때 ISO (경보가 있었으면 연락 완료 때) |
| `from` | `{ label: "복용 전" } \| null` | 예 | 비교 기준. 복용 전 기준(상담 전 체크)이 없으면 null — 다 드신 뒤 값만 보인다 |
| `to` | `{ label: string }` | 예 | — |
| `priority` | `{ label: string; from: number \| null; to: number \| null }` | 예 | 가장 불편했던 것 (1순위 고민) 0~10. 이름을 모르면 '가장 불편한 것' |
| `sum` | `{ from: number \| null; to: number \| null }` | 예 | 불편 합계 K01~K15 (0~60) |
| `changed` | `ReportItem[]` | 예 | 바뀐 문항 — 불편해진 것(많이 늘어난 것부터) 먼저, 그다음 줄어든 것(많이 줄어든 것부터) |
| `sameCount` | `number` | 예 | 비교한 문항 가운데 같은 것 수 |

## src/api/stage6.ts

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

### `CourseAnswer`

답 하나 (점검 또는 지금 컨디션). scores는 리포트 불편 순서대로 0~10

```ts
type CourseAnswer = | { kind: "check-in"; day: number; scores: number[]; overall: Overall; /** 물은 것은 모두 있어야 한다 */ safety: Partial<Record<SafetyKey, boolean>>; /** 바로 앞 점검을 놓쳤을 때만 — 점수만 있고 전반 답은 없다 */ missed?: { day: number; scores: number[] }; } | { kind: "condition"; scores: number[] };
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
| `pharmacist` | `string` | 예 | 담당 한약사 이름 |
| `firstVisit` | `string` | 예 | 첫 상담 날 'YYYY-MM-DD' |
| `age` | `number \| null` | 예 | — |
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
