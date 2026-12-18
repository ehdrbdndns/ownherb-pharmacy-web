// API 묶음 — 보호자 동의 (티켓 #112). types.ts의 CheckApi가 이 파일의 타입을 쓴다.
// 근거: 보호자 동의 방법 2가지(함께 있음 · 휴대폰 요청) · 링크 10분 · 최대 3번 N:1855 · N:28186-28230.
// 실제 문자 발송 · 링크 페이지는 서버 몫. 고객 웹은 요청 · 기다림 · 완료만 보이고, 시연에서는 시연 페이지 '보호자 동의함'이 보호자 대신 누른다.

/** 보호자 동의 방법: here = 보호자가 곁에서 이 화면에서 직접 동의 · phone = 보호자 휴대폰으로 동의 요청 */
export type GuardianHow = "here" | "phone";

/**
 * 지금 체크(확정 예약 하나)의 보호자 동의 상태. 서버가 시각으로 정한다.
 * none = 아직 없음 · waiting = 요청을 보내고 기다리는 중(링크 열림) · expired = 링크 시간이 지남 · agreed = 동의 받음
 * · refused = 보호자가 동의하지 않음 (원문 g184No :28227 — 문진을 여기서 마침. 서버는 생년월일 · 보호자 연락처를 지운다)
 */
export interface GuardianConsent {
  state: "none" | "waiting" | "expired" | "agreed" | "refused";
  how?: GuardianHow;
  /** 휴대폰 요청: 보호자 이름 · 휴대폰(숫자만, #129) (동의 전에는 이 둘만 받는다) */
  name?: string;
  phone?: string;
  /** 이 번호로 보낸 횟수 (최대 3) */
  sentCount: number;
  /** 마지막으로 보낸 때 · 링크가 닫히는 때 (ISO) */
  sentAt?: string;
  expiresAt?: string;
  /** 동의한 때 (ISO) */
  agreedAt?: string;
  /** 동의하지 않은 때 (ISO) */
  refusedAt?: string;
}

export interface GuardianRequestInput {
  name: string;
  /** 숫자만 (01012345678) — 화면은 '-' 없이 보낸다 (#129) */
  phone: string;
}
