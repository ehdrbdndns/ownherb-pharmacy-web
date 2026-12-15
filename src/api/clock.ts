// '지금 시각'은 이 시계 하나에서만 읽는다 (설계서 #102 — 시연 페이지 '날짜 넘기기' 때문).
// 화면은 new Date() · Date.now()를 직접 부르지 않고 useNow()를 쓴다.
import type { BookingSlotInput } from "./types";

export interface Clock {
  now(): Date;
  /**
   * 시각이 바뀌면(날짜 넘기기 · 처음으로) 부른다. 해지 함수를 돌려준다.
   * 시연 페이지 동작(예약 확정 …)으로 가짜 구현의 데이터가 바뀔 때도 부른다 — 화면은 useApiData로 다시 불러온다.
   */
  subscribe(listener: () => void): () => void;
}

/** 실제 시계: 전달 때 쓰는 기본값 */
export const systemClock: Clock = {
  now: () => new Date(),
  subscribe: () => () => {},
};

const KST = "Asia/Seoul";

/** 한국 시각 기준 '12월 14일 (월)' */
export function formatKstDate(d: Date): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: KST, month: "long", day: "numeric", weekday: "short" }).format(d);
}

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

/** API 날짜 글자 'YYYY-MM-DD' → '12월 15일 (화)' */
export function formatDay(date: string): string {
  const d = new Date(date + "T00:00:00Z");
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${DOW[d.getUTCDay()]})`;
}

/** '12월 15일 (화) 11:00' */
export function formatSlot(s: BookingSlotInput): string {
  return `${formatDay(s.date)} ${s.time}`;
}
