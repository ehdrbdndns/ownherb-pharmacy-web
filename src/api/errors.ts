// API 묶음이 내는 오류. 화면은 message를 그대로 보여 주고, 갈래가 필요하면 code를 본다.
// 실제 API를 끼울 때도 서버 오류를 이 모양으로 바꿔 던진다.

export type ApiErrorCode =
  /** 입력 모양이 틀림 (이름 · 휴대폰 …) */
  | "invalid-input"
  /** 앱 연결: 링크의 예약과 이름 · 번호가 맞지 않음 (링크 없이면 열 수 있는 네이버 예약 · 전에 연결한 이름 · 번호 어디와도 맞지 않음) */
  | "no-match"
  /** 앱 연결이 필요함 */
  | "not-linked"
  /** 지금 상태에서는 할 수 없음 (예: 이미 진행 중인 예약이 있음) */
  | "conflict"
  /** 찾는 것이 없음 */
  | "not-found";

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** 화면에 보일 오류 글. ApiError가 아니면 일반 안내 */
export function errorMessage(e: unknown): string {
  return e instanceof ApiError ? e.message : "잠시 문제가 생겼어요. 다시 눌러 주세요";
}
