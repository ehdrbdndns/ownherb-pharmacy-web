// 서버 API — 2단계(알림톡 링크 · 본인 인증 · 사전 문진)까지 서버에 묻는 것은 이 셋뿐이다 (사용자 결정 2026-12-21).
//   connect = 본인 인증 · submitCheck = 사전 문진 보내기 · changeTarget = 상담 받을 사람 바꾸기('다른 분이 방문').
// 나머지(이어서 하기 답 · 앱 동의 · 보호자 동의 · 연결 상태)는 휴대폰 안(src/client)에 두고, 체크를 보낼 때 함께 보낸다.
// 6단계(복약 중)는 CourseApi(types.ts) 그대로 — 아직 손보는 중이라 줄이지 않았다.
// 실제 서버를 끼울 때는 이 ServerApi와 CourseApi를 구현한 객체를 src/boot.tsx에서 createClient에 넘긴다.
import type { AppConsent, CheckAnswers } from "./check";
import type { GuardianConsent } from "./guardian";
import type { Booking, BookingTarget, ConnectInput, CourseApi } from "./types";

/** 서버가 받아 둔 상담 전 체크 — sent = 다 보냄 · partial = '여기까지 보내기'로 덜 된 답 */
export interface ServerCheck {
  bookingId: string;
  kind: "sent" | "partial";
  /** 보낸 때 (ISO) */
  sentAt: string;
  /** 보낸 답. sent면 서버가 핵심 18문항 · 생활 · 안전 답을 채운 모양 */
  answers: CheckAnswers;
  guardian?: GuardianConsent;
}

/** 본인 인증 결과 — 연결한 사람 · 그 사람의 예약 전부 · 이미 보낸 체크 */
export interface ConnectResult {
  name: string;
  /** 숫자만 (01012345678) */
  phone: string;
  /** 연결한 사람의 예약 전부, 들어온 순서 (네이버 예약을 읽은 결과) */
  bookings: Booking[];
  /** 그 예약들에 이미 보낸 체크 (다른 기기에서 보낸 것 포함) */
  checks: ServerCheck[];
}

/** 사전 문진 보내기 입력 */
export interface SubmitCheckInput {
  bookingId: string;
  answers: CheckAnswers;
  /** 휴대폰에서 받은 앱 동의 (필수 3개가 모두 true여야 한다) */
  consent: AppConsent;
  /** 만 14세 미만이면 보호자 동의 (곁에서 동의한 때) */
  guardian?: GuardianConsent;
  /** true = '여기까지 보내기'(덜 된 답). 다시 보내면 덮어쓴다 */
  partial?: boolean;
}

export interface ServerApi {
  /**
   * 본인 인증. 알림톡 링크의 예약코드(linkCode)의 예약자와 이름 · 번호가 맞으면 이어진다 (인증번호 없음).
   * 링크가 없거나 그새 취소 · 지났으면 전에 연결한 이름 · 번호, 또는 열 수 있는 네이버 예약의 예약자와 같으면 이어진다.
   * 연결한 뒤에도 같은 이름 · 번호(linkCode null)로 다시 불러 최신 예약 · 보낸 체크를 받는다. 맞지 않으면 ApiError("no-match")
   */
  connect(input: ConnectInput): Promise<ConnectResult>;
  /** 사전 문진 보내기 — 서버가 체크 순서 규칙으로 다시 검사하고 핵심 18문항 · 생활 · 안전 답을 채워 둔다. 돌려주는 것은 서버가 받아 둔 모양 */
  submitCheck(input: SubmitCheckInput): Promise<ServerCheck>;
  /** 상담 받을 사람 바꾸기 (본인 · 아이 · 다른 분). 다른 분이면 그분 이름 · 휴대폰이 예약자가 되어, 그분 휴대폰으로 연결해 체크한다 */
  changeTarget(bookingId: string, target: BookingTarget): Promise<Booking>;
}

/** 서버에 묻는 것 전부: 2단계까지 ServerApi 셋 + 6단계 CourseApi */
export interface Server {
  server: ServerApi;
  course: CourseApi;
}
