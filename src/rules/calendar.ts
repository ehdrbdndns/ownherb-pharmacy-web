// 월 달력 계산 — 예약 날짜 고르기(app/booking/DayCalendar)가 쓴다. 날짜는 'YYYY-MM-DD', 달은 'YYYY-MM'. 요일은 일(0)~토(6).
import { addDays } from "./date";

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

/** 날짜가 든 달 'YYYY-MM' */
export const monthOf = (date: string): string => date.slice(0, 7);

/** 'YYYY년 M월' */
export const formatMonth = (month: string): string => `${Number(month.slice(0, 4))}년 ${Number(month.slice(5, 7))}월`;

/** 그 달의 날짜 칸: 7열(일~토)로 이어 붙인 목록. 달 앞 · 뒤 빈 칸은 null */
export function monthCells(month: string): (string | null)[] {
  const first = `${month}-01`;
  const lead = new Date(first + "T00:00:00Z").getUTCDay();
  const dates: string[] = [];
  for (let d = first; monthOf(d) === month; d = addDays(d, 1)) dates.push(d);
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...dates];
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** 날짜 목록이 걸친 달들 (오름차순, 중복 없음) */
export const monthsOf = (dates: string[]): string[] => [...new Set(dates.map(monthOf))].sort();
