// API 묶음 — 화면이 부르는 유일한 이음매 (ADR 0002 · 설계서 #102 '구현 결정').
// 2단계까지는 이 묶음의 대부분을 휴대폰 안(src/client)이 맡고, 서버에는 src/api/server.ts의 셋만 묻는다 (사용자 결정 2026-12-21).
// 화면은 이 파일의 타입과 src/api/context.tsx의 useApi()만 쓴다. 가짜 구현(src/mock)을 직접 가져오지 않는다.
// 영역마다 인터페이스 하나. 다음 티켓이 자기 영역 인터페이스에 함수를 더한다.
// 실제 서버로 바꿀 때는 이 인터페이스를 구현한 객체를 src/boot.tsx에서 끼우면 된다.

// 날짜는 한국 날짜 'YYYY-MM-DD', 시간은 'HH:MM' 글자로 주고받는다 (시간대 혼동을 막으려고 Date를 넘기지 않는다).
import type { AppConsent, AppConsentInput, AppOptKey, CheckAnswers, CheckStatus } from "./check";
import type { GuardianConsent } from "./guardian";
import type { ConsentChanges, CheckInStage, CourseAnswer, CourseConsents, CourseDocument, CourseInfo, SettingsChanges } from "./stage6";

export type * from "./check";
export type * from "./guardian";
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
  /** 선택 동의 바꾸기 ('내 정보'). 이미 체크를 보냈으면 서버에도 알린다. 동의 기록이 없으면 ApiError("not-found") */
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
}

/** 질문 분야 (한약사에게 묻기). 이름 · 자주 묻는 문장은 src/rules/stage6/ask.ts */
export type QuestionCategory = "how" | "side" | "drug" | "life" | "order" | "etc";

/** 한약사에게 보낸 질문 하나와 (있다면) 그 답 */
export interface Question {
  id: string;
  cat: QuestionCategory;
  text: string;
  /** 보낸 때 ISO 문자열 */
  askedAt: string;
  /** 한약사의 답 (아직 없으면 undefined) */
  answer?: { text: string; by: string; answeredAt: string };
}

/** 6단계 복약 중 — 서버 함수 넷 (#137): 복약 정보 받기 · 답 보내기 · 질문 보내기 · 설정 바꾸기 */
export interface CourseApi {
  /** 복약 정보 받기 (#145): 복약 문서(복용법 포함) · 점검과 지금 컨디션 기록 · 질문과 답 · 복용 시간 알림 설정 · 복용 기록을 한 번에. 수령 완료 전이면 null. 처방 이름은 담지 않는다 */
  info(): Promise<CourseInfo | null>;
  /**
   * 답 보내기 (#146): 점검 또는 지금 컨디션. contact = 연락 필요(안전 확인에 '예'가 있거나 전반 답이 '불편해졌어요') — 서버가 정한다. 지금 컨디션은 늘 false.
   * 덜 답했거나 점수가 0~10을 벗어나거나 없는 점검 날이면 ApiError("invalid-input"), 이미 답했거나 아직 오지 않은 점검 · 수령 완료 전이면 ApiError("conflict").
   * 단, 이미 받은 것과 똑같은 점검 답을 다시 보내면(저장됐는데 응답을 못 받음) 오류 대신 처음과 같은 결과를 주고, 또 남기지 않는다
   */
  answer(answer: CourseAnswer): Promise<{ contact: boolean }>;
  /**
   * 설정 바꾸기 (사용자 결정(2026-12-28): 옛 '선택 동의 바꾸기'를 넓혔다) — 선택 동의(consents)와 복용 시간 알림(alarm) 가운데 바꾼 것만 온다. 받지 못하면 화면이 앞 값으로 돌아간다.
   * alarm: 앞 설정에 덮어쓴다(manual · meals · guardian은 통째로). 복용법이 없는데 켜거나, 보호자 없이 받는 사람이 보호자거나, 번호가 휴대폰 꼴이 아니면 ApiError("invalid-input"), 약을 받기 전이면 ApiError("conflict"). 새 약에서 없어진 때의 manual은 서버가 버린다.
   * consents (#146 · 사용자 결정(2026-12-23)): 점검 알림톡 · 점검 기록 저장 · 본사 제공 · 광고 · 건강 앱 · 카카오. 앞서 받은 값(체크와 함께 온 앱 동의)을 바꾼다.
   * 수령 완료 전에도 받는다. 체크를 보내지 않고 약을 받은 손님은 앱을 처음 열 때 고른 선택 동의 5개가 한 번에 온다. 연결 전이면 ApiError("not-linked"). 화면은 link.updateOptional · link.saveCourseConsents를 부르고, 휴대폰 안 층이 이 함수를 부른다
   */
  changeSettings(changes: SettingsChanges): Promise<void>;
  /** 한약사에게 질문 보내기. 분야를 안 골랐거나 내용이 비었거나 500자가 넘으면 ApiError("invalid-input"), 복약 중이 아니면 ApiError("conflict") */
  ask(input: { cat: QuestionCategory; text: string }): Promise<Question>;
}

export interface PharmacyApi {
  booking: BookingApi;
  link: LinkApi;
  check: CheckApi;
  course: CourseApi;
}
