// '지금 시각'은 이 시계 하나에서만 읽는다 (설계서 #102 — 시연 판 '날짜 넘기기' 때문).
// 화면은 new Date() · Date.now()를 직접 부르지 않고 useNow()를 쓴다.

export interface Clock {
  now(): Date;
  /** 시각이 바뀌면(날짜 넘기기 · 처음으로) 부른다. 해지 함수를 돌려준다. */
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
