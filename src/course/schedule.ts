// 점검 일정 규칙 (6단계 복약 중). 화면과 가짜 구현이 함께 쓰는 순수 함수 — 날짜는 한국 날짜 'YYYY-MM-DD'.
// 규칙 원천: consult-app/src/domain/course.ts(checkDays)를 새 기준(v13.15R)으로 고침.
//   수령일 = 1일째 · 첫날 안부 없음 · BASE 3·7·15·30일째 중 복용 기간 안 · 46일치 이상이면 45일째 · 다 드신 뒤(마지막 날 + 7)는 항상
//   근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:1842 (점검 날짜) · :18943 (BASE · AFTER) · :18963 · :56133-56150 (45일째)

export type CheckStage = "첫 반응" | "중간 점검" | "다 드실 즈음" | "다 드신 뒤";

export interface CheckPoint {
  /** N일째 (수령일 = 1일째) */
  day: number;
  stage: CheckStage;
}

const BASE = [3, 7, 15, 30];
const EXTRA_DAY = 45;
const AFTER = 7;
/** 마지막 날 앞 이 날수 안의 점검은 '다 드실 즈음' (옛 '소진 직전' 규칙: 마지막 날 − 3일 이후) */
const NEAR_END = 3;
const DAY_MS = 86400e3;

/** 복용 일수 → 점검 일정. 단계 이름은 3일째 첫 반응 · 끝날 즈음 다 드실 즈음 · 그 밖 중간 점검 · 마지막 다 드신 뒤 */
export function checkSchedule(days: number): CheckPoint[] {
  const inside = BASE.filter((d) => d <= days);
  if (days >= EXTRA_DAY + 1) inside.push(EXTRA_DAY);
  const points: CheckPoint[] = inside.map((day) => ({
    day,
    stage: day === BASE[0] ? "첫 반응" : day >= days - NEAR_END ? "다 드실 즈음" : "중간 점검",
  }));
  return [...points, { day: days + AFTER, stage: "다 드신 뒤" }];
}

/** 날짜 글자에 n일 더하기 */
const addDays = (date: string, n: number) => new Date(Date.parse(date + "T00:00:00Z") + n * DAY_MS).toISOString().slice(0, 10);

/** N일째의 날짜 = 수령일 + (N − 1)일 */
export function checkDate(startDate: string, day: number): string {
  return addDays(startDate, day - 1);
}

/** 오늘이 몇 일째인가 (수령일 = 1일째) */
export function dayNumber(startDate: string, today: string): number {
  return Math.round((Date.parse(today + "T00:00:00Z") - Date.parse(startDate + "T00:00:00Z")) / DAY_MS) + 1;
}

/** 오늘(또는 그 뒤)의 가장 가까운 점검과 남은 날. done = 이미 답한 점검 날(#114, 빼고 센다). 마지막 점검이 지났으면 null */
export function nextCheck(plan: CheckPoint[], today: number, done: number[] = []): (CheckPoint & { left: number }) | null {
  const next = plan.find((c) => c.day >= today && !done.includes(c.day));
  return next ? { ...next, left: next.day - today } : null;
}

/** 한국 날짜 'YYYY-MM-DD' (시계의 Date → 글자) */
export const kstDay = (d: Date): string => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);

/** 한국 시각 'HH:MM' */
export const kstHHMM = (d: Date): string => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(11, 16);
