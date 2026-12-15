// API 묶음 — 화면이 부르는 유일한 이음매 (ADR 0002 · 설계서 #102 '구현 결정').
// 화면은 이 파일의 타입과 src/api/context.tsx의 useApi()만 쓴다. 가짜 구현(src/mock)을 직접 가져오지 않는다.
// 영역마다 인터페이스 하나. 다음 티켓이 자기 영역 인터페이스에 함수를 더한다.
// 실제 서버로 바꿀 때는 이 인터페이스를 구현한 객체를 src/boot.tsx에서 끼우면 된다.

// 날짜는 한국 날짜 'YYYY-MM-DD', 시간은 'HH:MM' 글자로 주고받는다 (시간대 혼동을 막으려고 Date를 넘기지 않는다).
import type { AppConsent, AppConsentInput, AppOptKey, CheckAnswers, CheckSex, CheckStatus } from "./check";
import type { CheckInAnswers, CheckInRecord, CheckInStage, CheckInResult, CourseAlert } from "./checkin";
import type { GuardianConsent, GuardianRequestInput } from "./guardian";
import type { CourseReport } from "./report";

export type * from "./check";
export type * from "./checkin";
export type * from "./guardian";
export type * from "./report";

/**
 * 예약 상태. 승인 대기 → 확정 · 시간 제안 · 거절 (예약 승인 = 상담실 한약사). 취소 = 고객이 취소.
 * 만료 = 승인 대기인 채로 expiresAt(신청 · 바꾸기 때부터 4시간, 예약 시각이 먼저면 그때)이 지남 — 서버가 바꾼다 (rules/booking PENDING_EXPIRE_MIN)
 */
export type BookingStatus = "승인 대기" | "확정" | "시간 제안" | "거절" | "취소" | "만료";

/** 시간 칸 하나. taken = 다른 예약이 있음(마감), past = 지났거나 곧(20분 안) */
export interface Slot {
  time: string;
  state: "free" | "taken" | "past";
}

/** 예약할 수 있는 날 하나와 그날 시간 칸 */
export interface BookingDay {
  date: string;
  slots: Slot[];
}

/** 대상 = 상담을 받을 사람. 본인 · 휴대폰 없는 아이 · 다른 분 (GLOSSARY) */
export type BookingTargetKind = "본인" | "아이" | "다른 분";

/** 예약 신청 때 고르는 대상. 아이 = 이름만(휴대폰은 보호자 번호 그대로), 다른 분 = 그분 이름 · 휴대폰(그분이 예약자가 된다) */
export type BookingTarget = { kind: "본인" } | { kind: "아이"; name: string } | { kind: "다른 분"; name: string; phone: string };

export interface Booking {
  id: string;
  /** 매장에서 방문 등록할 때 쓰는 4자리 예약번호 */
  code: string;
  date: string;
  time: string;
  status: BookingStatus;
  /** 대상. 한 연결(휴대폰)에 대상마다 진행 중 예약이 하나씩 있을 수 있다 */
  target: BookingTargetKind;
  /**
   * 예약에 올라 있는 이름 · 휴대폰 (예약자).
   * 본인 = 연결한 이름 · 휴대폰, 아이 = 아이 이름 + 보호자(연결한) 휴대폰, 다른 분 = 그분 이름 · 휴대폰
   */
  name: string;
  phone: string;
  /** 대상이 아이일 때 보호자 (연결한 사람) 이름 */
  guardianName?: string;
  /** 한약사가 제안한 시간 (상태 '시간 제안'일 때만) */
  proposed?: BookingSlotInput;
  /** 거절 사유 (상태 '거절'일 때만) */
  declineReason?: string;
  /** 취소 이유 (상태 '취소'이고 고객이 골랐을 때만. 목록은 rules/booking의 CANCEL_REASONS) */
  cancelReason?: string;
  /** 방문 전 확인 카드에서 '그대로 갈게요'를 눌렀다 */
  visitConfirmed?: boolean;
  /** 신청한 때 ISO 문자열 */
  requestedAt: string;
  /** 승인 대기일 때만: 이때까지 확정되지 않으면 '만료' (ISO). 신청 · 바꾸기 때 4시간 뒤로(예약 시각이 먼저면 예약 시각) */
  expiresAt?: string;
}

export interface BookingSlotInput {
  date: string;
  time: string;
}

/** 신청 입력: 날짜 · 시간 + 대상 (안 고르면 본인) */
export interface BookingRequestInput extends BookingSlotInput {
  target?: BookingTarget;
}

/** 1단계 예약: 빈 시간 조회 · 신청 · 바꾸기 · 취소 · 내 예약 */
export interface BookingApi {
  /** 오늘부터 고를 수 있는 날과 시간 칸. changing = 바꾸려는 내 예약 id (그 예약이 잡은 시간은 비어 있는 것으로 본다) */
  days(opts?: { changing?: string }): Promise<BookingDay[]>;
  /** 내 예약 전부, 신청한 순서 (앞이 먼저). expiresAt이 지난 승인 대기는 '만료'로 돌려준다 */
  mine(): Promise<Booking[]>;
  /** 예약 신청 → '승인 대기' (expiresAt = 4시간 뒤). 앱 연결이 먼저 돼 있어야 한다. 찬 시간이면 ApiError("slot-taken") */
  request(input: BookingRequestInput): Promise<Booking>;
  /** 시간 바꾸기 → 다시 '승인 대기' (한약사가 새로 승인, expiresAt 새로). 시간 제안에서 '다른 시간 고르기'도 이것. 확정은 예약 4시간 전까지만(conflict) */
  change(id: string, input: BookingSlotInput): Promise<Booking>;
  /** 취소 → '취소'. 진행 중 예약만(아니면 conflict). reason은 생략하거나 CANCEL_REASONS 중 하나(아니면 invalid-input) */
  cancel(id: string, reason?: string): Promise<Booking>;
  /** 대상 바꾸기 (예약자 이름 · 휴대폰도 따라 바뀐다). 시간 · 상태는 그대로. 진행 중 예약만, 이미 진행 중 예약이 있는 대상으로는 conflict */
  changeTarget(id: string, target: BookingTarget): Promise<Booking>;
  /** 방문 전 확인 '그대로 갈게요'. 카드가 뜨는 때(시작 4시간 전 ~ 1시간 전, 확정)가 아니면 conflict */
  confirmVisit(id: string): Promise<Booking>;
  /** 한약사가 제안한 시간 받기 → '확정' */
  acceptProposal(id: string): Promise<Booking>;
}

/** 앱 연결 상태. 연결하면 이름 · 휴대폰이 예약자가 된다 */
export type LinkStatus = { linked: false } | { linked: true; name: string; phone: string };

/** 2단계 앱 연결: 인증번호 요청 · 확인 · 앱 동의 저장 · 바꾸기 */
export interface LinkApi {
  status(): Promise<LinkStatus>;
  /** 인증번호 문자 보내기 (보내기는 서버 몫). 이름 · 휴대폰이 틀리면 ApiError("invalid-input") */
  requestCode(input: { name: string; phone: string }): Promise<void>;
  /** 인증번호 확인 → 연결. 틀리면 ApiError("wrong-code"), 요청 없이 부르면 ApiError("no-code") */
  confirm(input: { name: string; phone: string; code: string }): Promise<LinkStatus>;
  /** 앱 동의 기록 (아직 안 했으면 null). 처음 한 번만 받는다 (#109) */
  consent(): Promise<AppConsent | null>;
  /** 앱 동의 저장 (처음). 필수 셋이 다 아니면 ApiError("invalid-input"), 연결 전이면 ApiError("not-linked") */
  saveConsent(input: AppConsentInput): Promise<AppConsent>;
  /** 선택 동의 바꾸기 ('내 정보'). 동의 기록이 없으면 ApiError("not-found") */
  updateOptional(opt: Partial<Record<AppOptKey, boolean>>): Promise<AppConsent>;
}

/** 2단계 상담 전 체크: 이어서 하기 저장 · 보내기 · 상태 (#109). 보호자 동의 요청은 #112. 답 모양은 api/check.ts */
export interface CheckApi {
  /** 지금 체크 상태 — 확정된 예약이 있어야 체크를 한다 */
  status(): Promise<CheckStatus>;
  /** 이어서 하기: 저장된 답 (없으면 null) */
  draft(): Promise<CheckAnswers | null>;
  /** 이어서 하기 저장. 앱 동의 전에는 저장하지 않는다 → ApiError("conflict"). 확정 예약이 없으면 ApiError("not-found") */
  saveDraft(answers: CheckAnswers): Promise<void>;
  /** 보내기 — 덜 된 곳이 있으면 ApiError("invalid-input", 첫 안내). 보내면 저장된 답은 지운다 */
  submit(answers: CheckAnswers): Promise<void>;
  // ── 보호자 동의 (#112). 만 14세 미만 답은 동의 전에는 saveDraft · submit 모두 ApiError("conflict") ──
  /** 지금 체크(확정 예약)의 보호자 동의 상태 — 링크 만료는 서버 시각으로 정한다 */
  guardian(): Promise<GuardianConsent>;
  /** 보호자 휴대폰으로 동의 요청 보내기 (문자는 서버가 보냄). 번호가 바뀌면 먼저 보낸 링크는 닫고 1번째부터 · 같은 번호면 다시 보내기와 같다 */
  requestGuardian(input: GuardianRequestInput): Promise<GuardianConsent>;
  /** 같은 번호로 다시 보내기 — 최대 3번, 넘으면 ApiError("conflict") */
  resendGuardian(): Promise<GuardianConsent>;
  /** 보호자가 곁에 있어 이 화면에서 직접 동의 */
  agreeGuardianHere(): Promise<GuardianConsent>;
}

/** 하루 복용 시간표 한 줄 (고객 화면 '오늘 복약'. 누르는 단추 없음) */
export interface CourseDose {
  /** 아침 · 점심 · 저녁 · 자기 전 */
  slot: "아침" | "점심" | "저녁" | "자기 전";
  /** 'HH:MM' (한국 시각) */
  time: string;
  /** 무엇을 얼마나 ('탕약 1봉') */
  what: string;
}

/** 점검 일정 한 줄. 규칙은 src/rules/course/schedule.ts (수령일 = 1일째) */
export interface CourseCheck {
  /** N일째 */
  day: number;
  /** 그 날짜 'YYYY-MM-DD' = 수령일 + (N − 1)일 */
  date: string;
  stage: CheckInStage;
}

/** 복용 전 기준 — 상담 전 체크의 핵심 18문항 · 1순위 고민. 체크 답이 이어지면 채운다 (복약 중 점검 티켓 #114) */
export interface CourseBaseline {
  /** 핵심 18문항 점수 (문항 id → 점수) */
  core: Record<string, number>;
  /** 1순위 고민과 그 1~10 값 */
  priority: { label: string; value: number } | null;
  /** 체크에서 답한 성별 (생리통 · 임신 질문을 물을지) */
  sex: CheckSex | null;
  /** 체크에서 답한 생년월일 YYYYMMDD ("" = 모름) */
  birth: string;
}

/**
 * 복약 문서 — 수령 완료 때 한 상담에 하나 생긴다. 고객 화면에는 처방 이름이 없다('맞춤 한약').
 * n일째 · 다음 점검은 저장하지 않고 화면이 시계로 센다 (src/rules/course/schedule.ts).
 */
export interface Course {
  id: string;
  /** 고객 이름 ('○○님을 위한 맞춤 한약'). 아이 계정이면 아이 이름 */
  name: string;
  /** 아이(자녀) 계정의 복약 문서 — 홈에 '자녀 ○○ 님의 기록이에요' 띠가 뜬다 (#117) */
  forChild?: boolean;
  /** 주 제형 ('탕' · '정' · '과립제') */
  form: string;
  /** 복용 일수 ('14일치') */
  days: number;
  /** 수령일 = 1일째, 'YYYY-MM-DD' */
  startDate: string;
  /** '식후 30분' */
  timing: string;
  doses: CourseDose[];
  checks: CourseCheck[];
  /** 복용 전 기준. 아직 없으면 null */
  baseline: CourseBaseline | null;
}

/** 질문 분야 (한약사에게 묻기). 이름 · 자주 묻는 문장은 src/rules/course/ask.ts */
export type QuestionCategory = "how" | "side" | "drug" | "life" | "order" | "etc";

/** 한약사에게 보낸 질문 하나와 (있다면) 그 답 */
export interface Question {
  id: string;
  cat: QuestionCategory;
  text: string;
  /** 보낸 때 ISO 문자열 */
  askedAt: string;
  /** 이때까지 답을 드려요 (영업시간 10:30~20:00 기준, 불편 · 부작용 30분 · 그 밖 2시간) */
  answerBy: BookingSlotInput;
  /** 한약사의 답 (아직 없으면 undefined) */
  answer?: { text: string; by: string; answeredAt: string };
  /** 고객이 답을 읽음으로 표시한 때 ISO 문자열 (답이 있고 아직 안 읽었으면 undefined) */
  readAt?: string;
}

/** 이어서 받기 카드의 광고 수신(선택) 고름. unset = 아직 안 고름 (카드가 묻는다) */
export type ContinueMarketing = "unset" | "agree" | "decline";

/** 홈에 뜨는 보류 안내: 조제 보류(확인할 답 N건) · 진료 뒤 재방문 */
export type CourseHold = { kind: "hold"; checkCount: number } | { kind: "defer" };

/** 6단계 복약 중: 복약 문서 조회 · 한약사에게 묻기 · 이어서 받기 광고 수신 · 보류 안내 · 점검 · 지금 컨디션 · 경보 */
export interface CourseApi {
  /** 지금 복약 중인 문서. 수령 완료 전이면 null */
  current(): Promise<Course | null>;
  /** 한약사에게 질문 보내기. 분야를 안 골랐거나 내용이 비면 ApiError("invalid-input"), 복약 중이 아니면 ApiError("conflict") */
  ask(input: { cat: QuestionCategory; text: string }): Promise<Question>;
  /** 보낸 질문과 답, 새것부터 */
  questions(): Promise<Question[]>;
  /** 한약사의 답을 읽음으로 표시한다 (답이 왔다는 알림 카드도 함께 닫힌다). 답이 없는 질문이면 ApiError("not-found") */
  markAnswerRead(id: string): Promise<void>;
  /** 이어서 받기 카드의 광고 수신(선택). 앱 동의 기록(link.consent)의 '광고성 정보 받기'와 같은 값 — 그 기록에서 받겠다고 했으면 'agree' */
  continueMarketing(): Promise<ContinueMarketing>;
  /** 받을게요(true) · 괜찮아요(false). 앱 동의 기록이 있으면 그 선택 항목에도 함께 저장하고 고른 때를 남긴다 */
  setContinueMarketing(agree: boolean): Promise<void>;
  /** 조제 보류 · 진료 뒤 재방문이면 그 안내, 아니면(풀렸으면) null */
  hold(): Promise<CourseHold | null>;
  /** 점검 · 지금 컨디션 기록, 보낸 순서 (#114). 열린 점검은 src/rules/course/checkin.ts openCheckIn으로 센다 */
  checkIns(): Promise<CheckInRecord[]>;
  /**
   * 점검 보내기 (#114). 오늘이 그 점검 날이 아니거나 이미 답했으면 ApiError("conflict"), 덜 답했으면 ApiError("invalid-input").
   * 안전 신호 · 경보를 판정해 기록하고, 경보가 생기면 '연락 필요' 경보를 하나 남긴다 (규칙 src/rules/course/safety.ts)
   */
  submitCheckIn(day: number, answers: CheckInAnswers): Promise<CheckInResult>;
  /** 지금 컨디션 남기기 (#114). 점검 날이 아니어도 된다. 덜 답했으면 ApiError("invalid-input") */
  submitCondition(answers: CheckInAnswers): Promise<CheckInResult>;
  /** 경보 목록, 생긴 순서 (#114). 연락 완료는 #115가 더한다 — 연락 필요 경보가 있으면 경과 리포트는 보류 (src/rules/course/checkin.ts reportGate) */
  alerts(): Promise<CourseAlert[]>;
  /** 경과 리포트 (#115). 다 드신 뒤 점검에 답했고 연락 필요 경보가 하나도 없을 때만, 아니면 null (보류 규칙 src/rules/course/checkin.ts reportGate) */
  report(): Promise<CourseReport | null>;
}

/** 화면 안 알림 카드 하나 */
export interface NoticeCard {
  id: string;
  /** 카드 제목 (화면에 그대로 보인다) */
  title: string;
  body?: string;
  /** 카드 종류 (없으면 info). ui의 Notice tone과 같은 말 */
  tone?: "info" | "ok" | "warn" | "danger";
  /** 만든 때 ISO 문자열 */
  createdAt: string;
}

/** 알림: 화면 안 알림 카드 목록 */
export interface NoticesApi {
  /** 아직 닫지 않은 카드, 새것부터 */
  list(): Promise<NoticeCard[]>;
  /** [확인했어요]로 닫기 */
  dismiss(id: string): Promise<void>;
}

export interface PharmacyApi {
  booking: BookingApi;
  link: LinkApi;
  check: CheckApi;
  course: CourseApi;
  notices: NoticesApi;
}
