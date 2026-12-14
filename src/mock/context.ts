// 가짜 구현 영역 파일(booking.ts · notices.ts …)이 함께 쓰는 도구. 영역 파일은 이것만 받아 API · 시연 동작을 만든다.
import type { NoticeCard } from "../api/types";
import type { MockStore } from "./store";

export interface MockContext {
  store: MockStore;
  /** 지금 시각 (시계 하나 — 넘긴 날짜 포함) */
  now(): Date;
  /** 데이터가 바뀌었다고 화면에 알린다 (시연 판 동작 뒤). 화면은 useApiData가 다시 불러온다 */
  notify(): void;
  /** 화면 안 알림 카드 하나 더하기 (서버가 보내는 알림 흉내) */
  addNotice(card: Omit<NoticeCard, "id" | "createdAt">): void;
  /** 겹치지 않는 id */
  newId(prefix: string): string;
}

/** 한국 날짜 'YYYY-MM-DD' · 시각 'HH:MM' */
export const kstDate = (d: Date) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
export const kstTime = (d: Date) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(11, 16);
/** 날짜 글자에 n일 더하기 */
export const addDays = (date: string, n: number) => new Date(Date.parse(date + "T00:00:00Z") + n * 86400e3).toISOString().slice(0, 10);
