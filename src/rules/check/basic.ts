// 생년월일 · 만 나이 · 키 · 몸무게 규칙 (티켓 #109). consult-app/src/domain/check.ts(birthState · ageOf)를 복사해 고침 — 원본은 고치지 않는다.
// 근거: 생년월일은 동의 앞 · 나이 확인용 N:28116 · N:28170, 키 · 몸무게 범위 N:1754 (#111이 나이별 범위를 다듬는다).

export type BirthState = "empty" | "short" | "bad" | "ok";

/** 한국 날짜 'YYYY-MM-DD' (나이 계산의 '오늘') */
export const kstToday = (d: Date) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);

/** 생년월일 표시: '1990년 5월 1일' */
export const birthText = (b: string) => (b.length === 8 ? `${+b.slice(0, 4)}년 ${+b.slice(4, 6)}월 ${+b.slice(6)}일` : b);

/** 생년월일 8자리(YYYYMMDD) 검사. today = 한국 날짜 'YYYY-MM-DD'. 없는 날 · 1900년 전 · 미래는 bad */
export function birthState(b: string, today: string): BirthState {
  if (!b) return "empty";
  if (!/^\d{8}$/.test(b)) return /^\d{0,7}$/.test(b) ? "short" : "bad";
  const y = +b.slice(0, 4);
  const m = +b.slice(4, 6);
  const d = +b.slice(6, 8);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return "bad";
  if (y < 1900) return "bad";
  return `${b.slice(0, 4)}-${b.slice(4, 6)}-${b.slice(6)}` > today ? "bad" : "ok";
}

/** 만 나이 (오늘이 생일이면 그 해 나이). 생년월일이 맞지 않으면 null */
export function ageOf(b: string, today: string): number | null {
  if (birthState(b, today) !== "ok") return null;
  const md = today.slice(5, 7) + today.slice(8, 10);
  return +today.slice(0, 4) - +b.slice(0, 4) - (md < b.slice(4) ? 1 : 0);
}

/** 생년월일 칸 아래 안내 */
export function birthMessage(b: string, today: string): string {
  const st = birthState(b, today);
  if (st === "ok") return `만 ${ageOf(b, today)}세`;
  return st === "bad" ? "날짜를 다시 확인해 주세요" : "8자리를 다 넣으면 만 나이가 나와요";
}

/** 키 · 몸무게 넣을 수 있는 범위 (N:1754): 기본 120~220cm · 30~200kg, 만 13세 미만 50~200cm · 3~150kg */
export function sizeRange(age: number | null): { height: [number, number]; weight: [number, number] } {
  return age != null && age < 13 ? { height: [50, 200], weight: [3, 150] } : { height: [120, 220], weight: [30, 200] };
}

/** 키 · 몸무게 검사 — 비워 두면 통과(모르면 괜찮음), 넣었으면 범위 안이어야 한다. 통과면 null */
export function sizeError(height: number | null, weight: number | null, age: number | null): string | null {
  const r = sizeRange(age);
  if (height != null && (height < r.height[0] || height > r.height[1])) return `키는 ${r.height[0]}~${r.height[1]}cm 안에서 넣어 주세요`;
  if (weight != null && (weight < r.weight[0] || weight > r.weight[1])) return `몸무게는 ${r.weight[0]}~${r.weight[1]}kg 안에서 넣어 주세요`;
  return null;
}
