// API 묶음 — 화면이 부르는 유일한 이음매 (ADR 0002 · 설계서 #102 '구현 결정').
// 2단계까지는 이 묶음의 대부분을 휴대폰 안(src/client)이 맡고, 서버에는 src/api/server.ts의 셋만 묻는다 (사용자 결정 2026-12-21).
// 화면은 이 파일의 타입과 src/api/context.tsx의 useApi()만 쓴다. 가짜 구현(src/mock)을 직접 가져오지 않는다.
// 영역마다 인터페이스 하나. 다음 티켓이 자기 영역 인터페이스에 함수를 더한다.
// 실제 서버로 바꿀 때는 이 인터페이스를 구현한 객체를 src/boot.tsx에서 끼우면 된다.

// 날짜는 한국 날짜 'YYYY-MM-DD', 시간은 'HH:MM' 글자로 주고받는다 (시간대 혼동을 막으려고 Date를 넘기지 않는다).
import type { AppConsent, AppConsentInput, AppOptKey, CheckAnswers, CheckSex, CheckStatus } from "./check";
import type { CheckInAnswers, CheckInRecord, CheckInStage, CheckInResult, CourseAlert } from "./checkin";
import type { GuardianConsent } from "./guardian";
import type { CourseReport } from "./report";
import type { ConsentChanges, CourseConsents, CourseDocument, CourseInfo } from "./stage6";

export type * from "./check";
export type * from "./checkin";
export type * from "./guardian";
export type * from "./report";
export type * from "./stage6";

/**
 * 예약 상태 — 네이버 예약을 읽은 결과 (ADR 0003). 고객 웹 안에서는 예약하지 않는다: 신청 · 바꾸기 · 취소는 모두 네이버 예약에서 한다.
 * 확정 = 약국(백오피스)이 확인한 예약. 취소 = 네이버에서 취소됨.
 * 완료 = 상담을 받고 약을 받았다(수령 완료) — 수령 때 진행 중이던 예약은 날짜가 수령일 뒤여도 모두 완료. 수령 뒤에 들어온 예약만 다음 상담
 */
export type BookingStatus = "확정" | "취소" | "완료";

/** 대상 = 상담을 받을 사람. 본인 · 휴대폰 없는 아이 · 다른 분 (GLOSSARY) */
export type BookingTargetKind = "본인" | "아이" | "다른 분";

/** 예약자 바꾸기 때 고르는 대상. 아이 = 이름만(휴대폰은 보호자 번호 그대로), 다른 분 = 그분 이름 · 휴대폰(그분이 예약자가 된다) */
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
  /** 숫자만 (01012345678). '-'는 화면이 보일 때 넣는다 (#129) */
  phone: string;
  /** 대상이 아이일 때 보호자 (연결한 사람) 이름 */
  guardianName?: string;
  /** 예약이 들어온 때 ISO 문자열 (목록 순서) */
  requestedAt: string;
}

export interface BookingSlotInput {
  date: string;
  time: string;
}

/** 예약: 네이버 예약을 읽기만 한다 (ADR 0003). 남은 쓰기는 상담 전 체크의 '다른 분이 방문'(예약자 바꾸기) 하나 */
export interface BookingApi {
  /** 내 예약 전부, 들어온 순서 (앞이 먼저) */
  mine(): Promise<Booking[]>;
  /** 대상 바꾸기 (예약자 이름 · 휴대폰도 따라 바뀐다). 시간 · 상태는 그대로. 진행 중 예약만, 이미 진행 중 예약이 있는 대상으로는 conflict */
  changeTarget(id: string, target: BookingTarget): Promise<Booking>;
}

/** 앱 연결 상태. 연결하면 이름 · 휴대폰이 예약자가 된다. 휴대폰은 숫자만 (#129) */
export type LinkStatus = { linked: false } | { linked: true; name: string; phone: string };

/** 앱 연결하기 입력. linkCode = 예약 확정 알림톡 링크(/r/예약코드)의 예약코드(방문 예약번호 Booking.code와 다르다), 링크 없이 시작했으면 null */
export interface ConnectInput {
  linkCode: string | null;
  name: string;
  /** 숫자만 (01012345678) — 화면은 '-' 없이 보낸다 (#129) */
  phone: string;
}

/** 2단계 앱 연결 (#127): 알림톡 링크 열기 · 이름 · 번호로 연결하기 · 앱 동의 저장 · 바꾸기. 인증번호는 받지 않는다 */
export interface LinkApi {
  status(): Promise<LinkStatus>;
  /** 연결하기 — 링크의 예약과 이름 · 번호가 맞으면 연결. 링크 없이(linkCode null) · 링크의 예약이 그새 취소 · 지났으면 전에 연결한 이름 · 번호이거나 열 수 있는 네이버 예약(확정 · 날짜가 지나지 않음)의 예약자와 같은 이름 · 번호 (사용자 결정 2026-12-18). 맞지 않으면 ApiError("no-match"), 이름 · 번호 모양이 틀리면 ApiError("invalid-input") */
  connect(input: ConnectInput): Promise<LinkStatus>;
  /** 앱 동의 기록 (아직 안 했으면 null). 처음 한 번만 받는다 (#109) */
  consent(): Promise<AppConsent | null>;
  /** 앱 동의 저장 (처음). 필수 셋이 다 아니면 ApiError("invalid-input"), 연결 전이면 ApiError("not-linked") */
  saveConsent(input: AppConsentInput): Promise<AppConsent>;
  /** 선택 동의 바꾸기 ('내 정보'). 동의 기록이 없으면 ApiError("not-found") */
  updateOptional(opt: Partial<Record<AppOptKey, boolean>>): Promise<AppConsent>;
  // ── 약을 받은 뒤 '내 정보' · '동의 내역' (#145). 이 휴대폰 안에만 둔다 ──
  /** 동의 내역 — 앱 동의 기록과 같은 항목은 그 값. course = 지금 복약 문서 (아이 약이면 보호자 줄을 넣는다) */
  courseConsents(course: Pick<CourseDocument, "name" | "forChild" | "age">): Promise<CourseConsents>;
  /** 선택 동의 바꾸기. from = 바꾼 곳: list = 동의 내역의 저장 · switch = 내 정보의 켜기 */
  saveCourseConsents(changes: ConsentChanges, from: "list" | "switch"): Promise<void>;
  /** 동의 확인 칸의 '확인했어요' */
  confirmConsents(): Promise<void>;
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
  /**
   * 여기까지 보내기 (원문 '저장' → '여기까지 보내기' :54561-54571 · saveNow :25567) — 덜 된 답도 지금까지 쓴 만큼 한약사에게 보낸다.
   * 남은 질문은 상담 때. 이어서 하기 답으로도 저장해 끝까지 이어 할 수 있다(끝까지 보내면 이 기록은 지운다). 앱 동의 · 보호자 동의 전이면 ApiError("conflict")
   */
  sendPartial(answers: CheckAnswers): Promise<void>;
  // ── 보호자 동의 (#112). 만 14세 미만 답은 동의 전에는 saveDraft · submit 모두 ApiError("conflict") ──
  /** 지금 체크(확정 예약)의 보호자 동의 상태 (휴대폰 안에 둔다) */
  guardian(): Promise<GuardianConsent>;
  /** 보호자가 곁에 있어 이 화면에서 직접 동의 (보호자 휴대폰 문자 동의는 뺌 — 사용자 결정 2026-12-21) */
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
  /** 복약 정보 받기 (#145): 복약 문서 · 점검과 지금 컨디션 기록 · 질문과 답을 한 번에. 수령 완료 전이면 null. 처방 이름은 담지 않는다 */
  info(): Promise<CourseInfo | null>;
  /** 지금 복약 중인 문서. 수령 완료 전이면 null */
  current(): Promise<Course | null>;
  /** 한약사에게 질문 보내기. 분야를 안 골랐거나 내용이 비면 ApiError("invalid-input"), 복약 중이 아니면 ApiError("conflict") */
  ask(input: { cat: QuestionCategory; text: string }): Promise<Question>;
  /** 보낸 질문과 답, 새것부터 */
  questions(): Promise<Question[]>;
  /** 한약사의 답을 읽음으로 표시한다. 답이 없는 질문이면 ApiError("not-found") */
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

export interface PharmacyApi {
  booking: BookingApi;
  link: LinkApi;
  check: CheckApi;
  course: CourseApi;
}
