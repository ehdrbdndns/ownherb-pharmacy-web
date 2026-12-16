// 예약 화면 이동: /book(날짜 · 시간) → /book/link(앱 연결, 안 했을 때만) → /book/consent(앱 동의, 안 했을 때만) → /book/confirm(확인 · 신청) → / (홈 상태)
// 앱 시작의 '아직 예약 전이에요 · 상담 예약' 단추로 온 사람도 이 길이다 (#123): 고른 날짜 · 시간은 연결 · 동의를 거치는 동안 주소에 남는다.
// 고른 날짜 · 시간과 바꾸는 예약 id는 주소 뒤 ?date=&time=&change= 로 넘긴다 (뒤로 가기 · 새로 고침에도 남게).
// 다른 화면에서 예약으로 보낼 때: bookPath() (새 예약) · bookPath({ change: id }) (바꾸기, #108 · 시간 제안 '다른 시간 고르기').
import type { BookingSlotInput } from "../../api/types";

export interface BookParams {
  date?: string;
  time?: string;
  /** 바꾸는 내 예약 id. 있으면 신청 대신 바꾸기 */
  change?: string;
}

export function readBookParams(search: URLSearchParams): BookParams {
  return { date: search.get("date") ?? undefined, time: search.get("time") ?? undefined, change: search.get("change") ?? undefined };
}

/** 주소 뒤 검색 값 (?date=&time=&change=) — /book이 고르는 대로 바꿔 끼울 때도 쓴다 */
export function bookSearch(p: BookParams): URLSearchParams {
  const q = new URLSearchParams();
  if (p.date) q.set("date", p.date);
  if (p.time) q.set("time", p.time);
  if (p.change) q.set("change", p.change);
  return q;
}

function query(p: BookParams): string {
  const s = bookSearch(p).toString();
  return s ? `?${s}` : "";
}

export const bookPath = (p: BookParams = {}) => `/book${query(p)}`;
export const bookLinkPath = (p: BookParams) => `/book/link${query(p)}`;
export const bookConsentPath = (p: BookParams) => `/book/consent${query(p)}`;
export const bookConfirmPath = (p: BookParams) => `/book/confirm${query(p)}`;

/** 날짜 · 시간을 다 골랐으면 그 값 */
export const chosenSlot = (p: BookParams): BookingSlotInput | null => (p.date && p.time ? { date: p.date, time: p.time } : null);
