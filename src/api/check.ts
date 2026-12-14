// API 묶음 — 상담 전 체크 · 앱 동의 영역의 데이터 모양 (티켓 #109). types.ts의 CheckApi · LinkApi가 이 파일의 타입을 쓴다.
// 다른 영역 티켓과 types.ts에서 부딪히지 않게 체크 쪽 모양은 여기에 모았다.
// 근거: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html — 생년월일 먼저 N:28116 · N:28170, 며칠 1~4 N:1854 · N:32822,
//       몸 그림 건너뛰기 없음 N:1854, 1순위 고민 = 몸 그림 1~10 N:1853-1854, 앱 동의 필수 3 · 선택 5 N:18607-18609.

import type { GuardianConsent } from "./guardian";

/** 누가 상담받나 — 본인 · 휴대폰 없는 아이 · 다른 분. 고르는 화면은 #112 (지금은 늘 본인) */
export type CheckTarget = "self" | "kid" | "other";
/** '무엇부터 이야기할까요?' 두 갈래: 고민 분야로 시작 · 불편한 곳으로 시작 */
export type CheckStart = "goal" | "body";
/** 성별 (화면 표기는 나이와 상관없이 '여자 · 남자', N:1855) */
export type CheckSex = "여" | "남";

/**
 * 고른 증상 하나의 답. 원문 저장 이름과의 짝: since = sn(언제부터 0~4) · days = bf(지난 7일 중 며칠 1~4) · sev = s(강도 1~10)
 * · dir = 추위 · 더위 '어느 쪽' 0~5(증상 6.2.0만) · shape = 대변 모양 0~2(증상 4.2.0만)
 */
export interface SymptomAnswer {
  since?: number;
  days?: number;
  sev?: number;
  dir?: number;
  shape?: number;
}

/** 몸 그림 답. none = '불편한 곳 없어요'(따로 저장 — 건너뛴 것과 구별) · regions = 고른 부위 번호(고른 순) · picks = 고른 증상 id → 답(고른 순) */
export interface CheckBody {
  none: boolean;
  regions: number[];
  picks: Record<string, SymptomAnswer>;
}

/** 상담 전 체크 답 전체 (이어서 하기 저장 · 보내기에 그대로 쓴다). 다음 티켓(#110 · #111 · #112)이 칸을 더한다 */
export interface CheckAnswers {
  ver: 3;
  target: CheckTarget;
  /** 생년월일 8자리 YYYYMMDD (없으면 ""). 앱 동의 전에는 저장하지 않는다 */
  birth: string;
  sex: CheckSex | null;
  /** 키 cm · 몸무게 kg (모르면 null) */
  height: number | null;
  weight: number | null;
  start: CheckStart | null;
  body: CheckBody;
  /** 1순위 고민: 고른 증상 id와 그 강도 1~10 (몸 그림에서 매긴 값 그대로 — 복용 전 기준) */
  pri: { id: string; value: number } | null;
  /** 이어서 하기: 마지막으로 연 화면 id (체크 순서 규칙 모듈의 Screen.id) */
  at?: string;
  /** 대상이 아이일 때 '아이가 만 14세 미만인가요?' 답 (#112). 생년월일은 보호자 동의 뒤에 받는다 N:56973 */
  under14?: boolean;
}

/** 체크 상태. no-booking = 확정된 예약이 없음 · ready = 시작 전 · in-progress = 저장된 답 있음 · sent = 보냄 */
export type CheckStatus =
  | { state: "no-booking" }
  | { state: "ready" | "in-progress"; bookingId: string; target: CheckTarget }
  | { state: "sent"; bookingId: string; sentAt: string; answers: CheckAnswers; guardian?: GuardianConsent };

/** 앱 동의 필수 3 · 선택 5 (원문 키 그대로) */
export type AppReqKey = "age" | "basic" | "sens";
export type AppOptKey = "noti" | "track" | "hq" | "mkt" | "wear";

/** 앱 동의 기록 (연결한 사람 하나에 하나). at = 처음 동의한 때, updatedAt = 마지막으로 바꾼 때 (ISO) */
export interface AppConsent {
  ver: string;
  req: Record<AppReqKey, boolean>;
  opt: Record<AppOptKey, boolean>;
  at: string;
  updatedAt: string;
}

export interface AppConsentInput {
  req: Record<AppReqKey, boolean>;
  opt: Record<AppOptKey, boolean>;
}
