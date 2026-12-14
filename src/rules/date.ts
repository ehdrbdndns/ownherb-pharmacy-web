// 한국 날짜 · 시각 글자 — 화면 · 규칙 · 가짜 구현이 함께 쓰는 하나뿐인 곳. 날짜는 'YYYY-MM-DD', 시각은 'HH:MM' (한국 시각, UTC+9).
// 표시용 글('12월 15일 (화)')은 src/api/clock.ts의 formatDay · formatKstDate.

const KST_MS = 9 * 3600e3;
const DAY_MS = 86400e3;

const shifted = (t: Date | string) => new Date((typeof t === "string" ? Date.parse(t) : t.getTime()) + KST_MS).toISOString();

/** 한국 날짜 'YYYY-MM-DD' (Date 또는 ISO 글자) */
export const kstDate = (t: Date | string): string => shifted(t).slice(0, 10);

/** 한국 시각 'HH:MM' (Date 또는 ISO 글자) */
export const kstTime = (t: Date | string): string => shifted(t).slice(11, 16);

/** 날짜 글자에 n일 더하기 */
export const addDays = (date: string, n: number): string => new Date(Date.parse(date + "T00:00:00Z") + n * DAY_MS).toISOString().slice(0, 10);

/** 두 날짜 글자 사이 날수 (to − from) */
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / DAY_MS);
