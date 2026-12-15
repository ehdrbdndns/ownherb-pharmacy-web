# 주고받는 데이터 모양 (자동 생성)

> 이 파일은 `src/api/*.ts` 타입에서 `npm run docs:api`가 만든다. **손으로 고치지 않는다** — 타입을 고치고 다시 만든다.
> 시험(`npm test`의 `src/apiDocs.test.ts`)이 이 파일이 최신인지 확인한다. 함수별 오류 · 서버 몫은 [api-bundle.md](api-bundle.md).
> 날짜는 한국 날짜 글자 `YYYY-MM-DD`, 시각은 `HH:MM`(한국 시각) 또는 ISO 8601 글자. `Date` 객체를 넘기지 않는다.

## src/api/types.ts

### `BookingStatus`

예약 상태. 승인 대기 → 확정 · 시간 제안 · 거절 (예약 승인 = 상담실 한약사). 취소 = 고객이 취소. 만료 = 승인 대기인 채로 expiresAt(신청 · 바꾸기 때부터 4시간, 예약 시각이 먼저면 그때)이 지남 — 서버가 바꾼다 (rules/booking PENDING_EXPIRE_MIN)

```ts
type BookingStatus = "승인 대기" | "확정" | "시간 제안" | "거절" | "취소" | "만료";
```

### `Slot`

시간 칸 하나. taken = 다른 예약이 있음(마감), past = 지났거나 곧(20분 안)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `time` | `string` | 예 | — |
| `state` | `"free" \| "taken" \| "past"` | 예 | — |

### `BookingDay`

예약할 수 있는 날 하나와 그날 시간 칸

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `date` | `string` | 예 | — |
| `slots` | `Slot[]` | 예 | — |

### `BookingTargetKind`

대상 = 상담을 받을 사람. 본인 · 휴대폰 없는 아이 · 다른 분 (GLOSSARY)

```ts
type BookingTargetKind = "본인" | "아이" | "다른 분";
```

### `BookingTarget`

예약 신청 때 고르는 대상. 아이 = 이름만(휴대폰은 보호자 번호 그대로), 다른 분 = 그분 이름 · 휴대폰(그분이 예약자가 된다)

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
| `phone` | `string` | 예 | — |
| `guardianName` | `string` | 아니오 | 대상이 아이일 때 보호자 (연결한 사람) 이름 |
| `proposed` | `BookingSlotInput` | 아니오 | 한약사가 제안한 시간 (상태 '시간 제안'일 때만) |
| `declineReason` | `string` | 아니오 | 거절 사유 (상태 '거절'일 때만) |
| `cancelReason` | `string` | 아니오 | 취소 이유 (상태 '취소'이고 고객이 골랐을 때만. 목록은 rules/booking의 CANCEL_REASONS) |
| `visitConfirmed` | `boolean` | 아니오 | 방문 전 확인 카드에서 '그대로 갈게요'를 눌렀다 |
| `requestedAt` | `string` | 예 | 신청한 때 ISO 문자열 |
| `expiresAt` | `string` | 아니오 | 승인 대기일 때만: 이때까지 확정되지 않으면 '만료' (ISO). 신청 · 바꾸기 때 4시간 뒤로(예약 시각이 먼저면 예약 시각) |

### `BookingSlotInput`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `date` | `string` | 예 | — |
| `time` | `string` | 예 | — |

### `BookingRequestInput` (`BookingSlotInput` 포함)

신청 입력: 날짜 · 시간 + 대상 (안 고르면 본인)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `target` | `BookingTarget` | 아니오 | — |

### `BookingApi`

1단계 예약: 빈 시간 조회 · 신청 · 바꾸기 · 취소 · 내 예약

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `days` | `opts?: { changing?: string }` | `BookingDay[]` | 오늘부터 고를 수 있는 날과 시간 칸. changing = 바꾸려는 내 예약 id (그 예약이 잡은 시간은 비어 있는 것으로 본다) |
| `mine` | 없음 | `Booking[]` | 내 예약 전부, 신청한 순서 (앞이 먼저). expiresAt이 지난 승인 대기는 '만료'로 돌려준다 |
| `request` | `input: BookingRequestInput` | `Booking` | 예약 신청 → '승인 대기' (expiresAt = 4시간 뒤). 앱 연결이 먼저 돼 있어야 한다. 찬 시간이면 ApiError("slot-taken") |
| `change` | `id: string, input: BookingSlotInput` | `Booking` | 시간 바꾸기 → 다시 '승인 대기' (한약사가 새로 승인, expiresAt 새로). 시간 제안에서 '다른 시간 고르기'도 이것. 확정은 예약 4시간 전까지만(conflict) |
| `cancel` | `id: string, reason?: string` | `Booking` | 취소 → '취소'. 진행 중 예약만(아니면 conflict). reason은 생략하거나 CANCEL_REASONS 중 하나(아니면 invalid-input) |
| `changeTarget` | `id: string, target: BookingTarget` | `Booking` | 대상 바꾸기 (예약자 이름 · 휴대폰도 따라 바뀐다). 시간 · 상태는 그대로. 진행 중 예약만, 이미 진행 중 예약이 있는 대상으로는 conflict |
| `confirmVisit` | `id: string` | `Booking` | 방문 전 확인 '그대로 갈게요'. 카드가 뜨는 때(시작 4시간 전 ~ 1시간 전, 확정)가 아니면 conflict |
| `acceptProposal` | `id: string` | `Booking` | 한약사가 제안한 시간 받기 → '확정' |

### `LinkStatus`

앱 연결 상태. 연결하면 이름 · 휴대폰이 예약자가 된다

```ts
type LinkStatus = { linked: false } | { linked: true; name: string; phone: string };
```

### `LinkApi`

2단계 앱 연결: 인증번호 요청 · 확인 · 앱 동의 저장 · 바꾸기

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `status` | 없음 | `LinkStatus` | — |
| `requestCode` | `input: { name: string; phone: string }` | `void` | 인증번호 문자 보내기 (보내기는 서버 몫). 이름 · 휴대폰이 틀리면 ApiError("invalid-input") |
| `confirm` | `input: { name: string; phone: string; code: string }` | `LinkStatus` | 인증번호 확인 → 연결. 틀리면 ApiError("wrong-code"), 요청 없이 부르면 ApiError("no-code") |
| `consent` | 없음 | `AppConsent \| null` | 앱 동의 기록 (아직 안 했으면 null). 처음 한 번만 받는다 (#109) |
| `saveConsent` | `input: AppConsentInput` | `AppConsent` | 앱 동의 저장 (처음). 필수 셋이 다 아니면 ApiError("invalid-input"), 연결 전이면 ApiError("not-linked") |
| `updateOptional` | `opt: Partial<Record<AppOptKey, boolean>>` | `AppConsent` | 선택 동의 바꾸기 ('내 정보'). 동의 기록이 없으면 ApiError("not-found") |

### `CheckApi`

2단계 상담 전 체크: 이어서 하기 저장 · 보내기 · 상태 (#109). 보호자 동의 요청은 #112. 답 모양은 api/check.ts

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `status` | 없음 | `CheckStatus` | 지금 체크 상태 — 확정된 예약이 있어야 체크를 한다 |
| `draft` | 없음 | `CheckAnswers \| null` | 이어서 하기: 저장된 답 (없으면 null) |
| `saveDraft` | `answers: CheckAnswers` | `void` | 이어서 하기 저장. 앱 동의 전에는 저장하지 않는다 → ApiError("conflict"). 확정 예약이 없으면 ApiError("not-found") |
| `submit` | `answers: CheckAnswers` | `void` | 보내기 — 덜 된 곳이 있으면 ApiError("invalid-input", 첫 안내). 보내면 저장된 답은 지운다 |
| `guardian` | 없음 | `GuardianConsent` | 지금 체크(확정 예약)의 보호자 동의 상태 — 링크 만료는 서버 시각으로 정한다 |
| `requestGuardian` | `input: GuardianRequestInput` | `GuardianConsent` | 보호자 휴대폰으로 동의 요청 보내기 (문자는 서버가 보냄). 번호가 바뀌면 먼저 보낸 링크는 닫고 1번째부터 · 같은 번호면 다시 보내기와 같다 |
| `resendGuardian` | 없음 | `GuardianConsent` | 같은 번호로 다시 보내기 — 최대 3번, 넘으면 ApiError("conflict") |
| `agreeGuardianHere` | 없음 | `GuardianConsent` | 보호자가 곁에 있어 이 화면에서 직접 동의 |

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
| `current` | 없음 | `Course \| null` | 지금 복약 중인 문서. 수령 완료 전이면 null |
| `ask` | `input: { cat: QuestionCategory; text: string }` | `Question` | 한약사에게 질문 보내기. 분야를 안 골랐거나 내용이 비면 ApiError("invalid-input"), 복약 중이 아니면 ApiError("conflict") |
| `questions` | 없음 | `Question[]` | 보낸 질문과 답, 새것부터 |
| `markAnswerRead` | `id: string` | `void` | 한약사의 답을 읽음으로 표시한다 (답이 왔다는 알림 카드도 함께 닫힌다). 답이 없는 질문이면 ApiError("not-found") |
| `continueMarketing` | 없음 | `ContinueMarketing` | 이어서 받기 카드의 광고 수신(선택). 앱 동의 기록(link.consent)의 '광고성 정보 받기'와 같은 값 — 그 기록에서 받겠다고 했으면 'agree' |
| `setContinueMarketing` | `agree: boolean` | `void` | 받을게요(true) · 괜찮아요(false). 앱 동의 기록이 있으면 그 선택 항목에도 함께 저장하고 고른 때를 남긴다 |
| `hold` | 없음 | `CourseHold \| null` | 조제 보류 · 진료 뒤 재방문이면 그 안내, 아니면(풀렸으면) null |
| `checkIns` | 없음 | `CheckInRecord[]` | 점검 · 지금 컨디션 기록, 보낸 순서 (#114). 열린 점검은 src/rules/course/checkin.ts openCheckIn으로 센다 |
| `submitCheckIn` | `day: number, answers: CheckInAnswers` | `CheckInResult` | 점검 보내기 (#114). 오늘이 그 점검 날이 아니거나 이미 답했으면 ApiError("conflict"), 덜 답했으면 ApiError("invalid-input"). 안전 신호 · 경보를 판정해 기록하고, 경보가 생기면 '연락 필요' 경보를 하나 남긴다 (규칙 src/rules/course/safety.ts) |
| `submitCondition` | `answers: CheckInAnswers` | `CheckInResult` | 지금 컨디션 남기기 (#114). 점검 날이 아니어도 된다. 덜 답했으면 ApiError("invalid-input") |
| `alerts` | 없음 | `CourseAlert[]` | 경보 목록, 생긴 순서 (#114). 연락 완료는 #115가 더한다 — 연락 필요 경보가 있으면 경과 리포트는 보류 (src/rules/course/checkin.ts reportGate) |
| `report` | 없음 | `CourseReport \| null` | 경과 리포트 (#115). 다 드신 뒤 점검에 답했고 연락 필요 경보가 하나도 없을 때만, 아니면 null (보류 규칙 src/rules/course/checkin.ts reportGate) |

### `NoticeCard`

화면 안 알림 카드 하나

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | `string` | 예 | — |
| `title` | `string` | 예 | 카드 제목 (화면에 그대로 보인다) |
| `body` | `string` | 아니오 | — |
| `tone` | `"info" \| "ok" \| "warn" \| "danger"` | 아니오 | 카드 종류 (없으면 info). ui의 Notice tone과 같은 말 |
| `createdAt` | `string` | 예 | 만든 때 ISO 문자열 |

### `NoticesApi`

알림: 화면 안 알림 카드 목록

| 함수 | 입력 | 출력 | 설명 |
|---|---|---|---|
| `list` | 없음 | `NoticeCard[]` | 아직 닫지 않은 카드, 새것부터 |
| `dismiss` | `id: string` | `void` | [확인했어요]로 닫기 |

### `PharmacyApi`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `booking` | `BookingApi` | 예 | — |
| `link` | `LinkApi` | 예 | — |
| `check` | `CheckApi` | 예 | — |
| `course` | `CourseApi` | 예 | — |
| `notices` | `NoticesApi` | 예 | — |

## src/api/check.ts

### `CheckTarget`

누가 상담받나 — 본인 · 휴대폰 없는 아이 · 다른 분. 고르는 화면은 #112 (지금은 늘 본인)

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
type ExtraId = "purge" | "oc" | "adhd";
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

고른 증상 하나의 답. 원문 저장 이름과의 짝: since = sn(언제부터 0~4) · days = bf(지난 7일 중 며칠 1~4) · sev = s(강도 1~10) · dir = 추위 · 더위 '어느 쪽' 0~5(증상 6.2.0만) · shape = 대변 모양 0~2(증상 4.2.0만)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `since` | `number` | 아니오 | — |
| `days` | `number` | 아니오 | — |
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

### `CheckClock`

하루 시계: 한 시(0~23, 글자 키)에 잠 · 식사 · 커피·차 중 하나 + 바깥 줄 '불편이 심한 때'(여럿 가능). edited = 고객이 눌러 내 값으로 정함 (#110, N:1805)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `h` | `Record<string, "slp" \| "meal" \| "caf">` | 예 | — |
| `bad` | `number[]` | 예 | — |
| `edited` | `boolean` | 예 | — |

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
| `height` | `number \| null` | 예 | 키 cm · 몸무게 kg (모르면 null) |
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
| `chk` | `string[]` | 예 | 분야 체크 가운데 '체크만 하는 칸'(몸 그림 증상과 안 이어진 칸) 이름표. 이어진 칸은 body.picks에서 읽는다 |
| `extra` | `Partial<Record<ExtraId, 0 \| 1 \| 2>>` | 예 | 추가 안전 확인 답. 피임약 · 토함은 예일 때 chk에도 켜진다 |
| `mens` | `number \| null` | 예 | 지난 생리 양: 0 없음 · 1 적음 · 2 보통 · 3 많음 (여자 만 15~55세) |
| `preg` | `Partial<Record<PregId, 0 \| 1 \| 2>>` | 예 | — |
| `at` | `string` | 아니오 | 이어서 하기: 마지막으로 연 화면 id (체크 순서 규칙 모듈의 Screen.id) |
| `under14` | `boolean` | 아니오 | 대상이 아이일 때 '아이가 만 14세 미만인가요?' 답 (#112). 생년월일은 보호자 동의 뒤에 받는다 N:56973 |

### `CheckStatus`

체크 상태. no-booking = 확정된 예약이 없음 · ready = 시작 전 · in-progress = 저장된 답 있음 · sent = 보냄

```ts
type CheckStatus = | { state: "no-booking" } /** 체크할 확정 예약이 '다른 분' 예약뿐 — 예약자(그분)의 휴대폰에서 연결해 체크한다. 이 기기에서는 체크를 열지 않는다 (GLOSSARY 예약자) */ | { state: "elsewhere"; bookingId: string; name: string } | { state: "ready" | "in-progress"; bookingId: string; target: CheckTarget } | { state: "sent"; bookingId: string; sentAt: string; answers: CheckAnswers; guardian?: GuardianConsent };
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

보호자 동의 방법: here = 보호자가 곁에서 이 화면에서 직접 동의 · phone = 보호자 휴대폰으로 동의 요청

```ts
type GuardianHow = "here" | "phone";
```

### `GuardianConsent`

지금 체크(확정 예약 하나)의 보호자 동의 상태. 서버가 시각으로 정한다. none = 아직 없음 · waiting = 요청을 보내고 기다리는 중(링크 열림) · expired = 링크 시간이 지남 · agreed = 동의 받음

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `state` | `"none" \| "waiting" \| "expired" \| "agreed"` | 예 | — |
| `how` | `GuardianHow` | 아니오 | — |
| `name` | `string` | 아니오 | 휴대폰 요청: 보호자 이름 · 휴대폰 (동의 전에는 이 둘만 받는다) |
| `phone` | `string` | 아니오 | — |
| `sentCount` | `number` | 예 | 이 번호로 보낸 횟수 (최대 3) |
| `sentAt` | `string` | 아니오 | 마지막으로 보낸 때 · 링크가 닫히는 때 (ISO) |
| `expiresAt` | `string` | 아니오 | — |
| `agreedAt` | `string` | 아니오 | 동의한 때 (ISO) |

### `GuardianRequestInput`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `name` | `string` | 예 | — |
| `phone` | `string` | 예 | — |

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
