// API 묶음 — 보호자 동의 (티켓 #112). types.ts의 CheckApi가 이 파일의 타입을 쓴다.
// 사용자 결정(2026-12-21): 보호자 휴대폰으로 동의 문자를 보내는 길(원문 N:1855 · N:28186-28230 요청 · 기다림 · 다시 보내기 · 거절)은 뺀다 —
//   문자는 서버가 보내야 해서 API가 늘어난다. 보호자가 곁에서 이 화면에서 직접 동의하고, 그 기록은 상담 전 체크를 보낼 때 함께 간다.

/** 보호자 동의 방법: here = 보호자가 곁에서 이 화면에서 직접 동의 */
export type GuardianHow = "here";

/** 지금 체크(확정 예약 하나)의 보호자 동의. none = 아직 없음 · agreed = 동의 받음 (휴대폰 안에 두고, 체크를 보낼 때 함께 보낸다) */
export interface GuardianConsent {
  state: "none" | "agreed";
  how?: GuardianHow;
  /** 동의한 때 (ISO) */
  agreedAt?: string;
}
