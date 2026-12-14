// API 묶음 — 화면이 부르는 유일한 이음매 (ADR 0002 · 설계서 #102 '구현 결정').
// 화면은 이 파일의 타입과 src/api/context.tsx의 useApi()만 쓴다. 가짜 구현(src/mock)을 직접 가져오지 않는다.
// 영역마다 인터페이스 하나. 다음 티켓이 자기 영역 인터페이스에 함수를 더한다.
// 실제 서버로 바꿀 때는 이 인터페이스를 구현한 객체를 src/boot.tsx에서 끼우면 된다.

// 날짜는 한국 날짜 'YYYY-MM-DD', 시간은 'HH:MM' 글자로 주고받는다 (시간대 혼동을 막으려고 Date를 넘기지 않는다).
import type { AppConsent, AppConsentInput, AppOptKey, CheckAnswers, CheckStatus } from "./check";

export type * from "./check";

/** 예약 상태. 승인 대기 → 확정 · 시간 제안 · 거절 (예약 승인 = 상담실 한약사). 취소는 #108 */
export type BookingStatus = "승인 대기" | "확정" | "시간 제안" | "거절" | "취소";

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

export interface Booking {
  id: string;
  /** 매장에서 방문 등록할 때 쓰는 4자리 예약번호 */
  code: string;
  date: string;
  time: string;
  status: BookingStatus;
  /** 예약자 (앱 연결한 이름 · 휴대폰) */
  name: string;
  phone: string;
  /** 한약사가 제안한 시간 (상태 '시간 제안'일 때만) */
  proposed?: { date: string; time: string };
  /** 거절 사유 (상태 '거절'일 때만) */
  declineReason?: string;
  /** 신청한 때 ISO 문자열 */
  requestedAt: string;
}

export interface BookingSlotInput {
  date: string;
  time: string;
}

/** 1단계 예약: 빈 시간 조회 · 신청 · 바꾸기 · 취소 · 내 예약 */
export interface BookingApi {
  /** 오늘부터 고를 수 있는 날과 시간 칸. changing = 바꾸려는 내 예약 id (그 예약이 잡은 시간은 비어 있는 것으로 본다) */
  days(opts?: { changing?: string }): Promise<BookingDay[]>;
  /** 내 예약 전부, 신청한 순서 (앞이 먼저) */
  mine(): Promise<Booking[]>;
  /** 예약 신청 → '승인 대기'. 앱 연결이 먼저 돼 있어야 한다. 찬 시간이면 ApiError("slot-taken") */
  request(input: BookingSlotInput): Promise<Booking>;
  /** 시간 바꾸기 → 다시 '승인 대기' (한약사가 새로 승인). 시간 제안에서 '다른 시간 고르기'도 이것 */
  change(id: string, input: BookingSlotInput): Promise<Booking>;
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
}

/** 6단계 복약 중: 복약 문서 조회 · 점검 답 · 지금 컨디션 · 질문 · 답 읽음 · 이어서 받기 광고 동의 (복약 중 티켓이 채운다) */
export interface CourseApi {}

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
