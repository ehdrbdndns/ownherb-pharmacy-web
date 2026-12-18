// 생년월일 · 만 나이 · 키 · 몸무게 규칙 (티켓 #109). consult-app/src/domain/check.ts(birthState · ageOf)를 복사해 고침 — 원본은 고치지 않는다.
// 근거: 생년월일은 동의 앞 · 나이 확인용 N:28116 · N:28170, 키 · 몸무게 범위 N:1754 · :59067-59078, 기본정보 · BMI 막대 #133 (원문 줄은 아래 각 함수).

export type BirthState = "empty" | "short" | "bad" | "ok";

/** 생년월일 표시: '1990년 5월 1일' */
export const birthText = (b: string) => (b.length === 8 ? `${+b.slice(0, 4)}년 ${+b.slice(4, 6)}월 ${+b.slice(6)}일` : b);
/** 기본정보 위 줄의 생년월일: '1990년 5월생' (원문 b91 :29036). 8자리가 아니면 '-' */
export const birthMonthText = (b: string) => (b.length === 8 ? `${+b.slice(0, 4)}년 ${+b.slice(4, 6)}월생` : "-");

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
/** 나이대 (원문 ageBand :2797) — 13세 미만 소아 · 19세 미만 청소년 · 그 위는 '30대 중반'처럼 */
export const ageBand = (a: number) => (a < 13 ? "소아" : a < 19 ? "청소년" : `${Math.floor(a / 10) * 10}대 ${a % 10 < 4 ? "초반" : a % 10 < 7 ? "중반" : "후반"}`);

/** 생년월일 칸 값 — 점을 찍어 보인다 (원문 fmtBd :28172 '1995.06.12') */
export function birthDots(b: string): string {
  const d = b.replace(/\D/g, "").slice(0, 8);
  return d.length > 6 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : d.length > 4 ? `${d.slice(0, 4)}.${d.slice(4)}` : d;
}

/** 생년월일 아래 한 줄 (원문 birthHTML :28176 '만 36세 · 30대 중반') */
export function birthMessage(b: string, today: string): string {
  const st = birthState(b, today);
  if (st === "ok") {
    const a = ageOf(b, today)!;
    return `만 ${a}세 · ${ageBand(a)}`;
  }
  return st === "bad" ? "날짜를 다시 확인해 주세요" : "8자리를 다 넣으면 만 나이가 나와요";
}

/** 키 · 몸무게 넣을 수 있는 범위 (원문 :59073-59074): 기본 120~220cm · 30~200kg, 만 13세 미만 50~200cm · 3~150kg */
export function sizeRange(age: number | null): { height: [number, number]; weight: [number, number] } {
  return age != null && age < 13 ? { height: [50, 200], weight: [3, 150] } : { height: [120, 220], weight: [30, 200] };
}

/** 칸을 떠날 때 원문이 값을 끌어다 놓는 끝값 (원문 :59042 — 위 '넣을 수 있는 범위'보다 넓다) */
export const SIZE_CLAMP = { height: [50, 230], weight: [10, 250] } as const;

/** 칸마다 범위 밖인지 (칸 테를 빨갛게) */
export function sizeBad(height: number | null, weight: number | null, age: number | null): { height: boolean; weight: boolean } {
  return { height: sizeError(height, null, age) != null, weight: sizeError(null, weight, age) != null };
}

/** 키 · 몸무게 범위 검사 — 넣은 값만 본다. 통과면 null (문구 원문 :59075-59076) */
export function sizeError(height: number | null, weight: number | null, age: number | null): string | null {
  const r = sizeRange(age);
  if (height != null && (height < r.height[0] || height > r.height[1])) return `키를 다시 확인해 주세요 · ${r.height[0]}~${r.height[1]}cm`;
  if (weight != null && (weight < r.weight[0] || weight > r.weight[1])) return `몸무게를 다시 확인해 주세요 · ${r.weight[0]}~${r.weight[1]}kg`;
  return null;
}

/** 성인 자녀는 본인 동의 (원문 ikCan basic :3056 글 그대로). 원문 '동의 단계'(대리 동의)는 휴대폰 아이 길에서 숨으므로(:24072),
 * 우리 앱에서는 '‹ 이전'으로 대상 화면('누가 상담받으세요?')에 가서 본인 · 다른 분으로 바꾸는 것이 나가는 길이다 (#133 사용자 결정) */
export const ADULT_KID_ERROR = "성인 자녀는 본인 동의가 필요해요 · 동의 단계에서 체크해 주세요";

/**
 * 기본정보 화면 [다음] (원문 순서): 키 · 몸무게 비었으면 '키와 몸무게를 적어 주세요'(한-17 :54597-54602) → 성별(ikCan basic :3056)
 * → 아이 대상인데 만 19세 이상(minor :2799)이면 ADULT_KID_ERROR(같은 줄 :3056) → 범위(:59067-59078). 통과면 null
 */
export function basicError(
  a: { target?: string; sex: string | null; height: number | null; weight: number | null },
  age: number | null,
): string | null {
  if (a.height == null || a.weight == null) return "키와 몸무게를 적어 주세요";
  if (!a.sex) return "성별을 골라 주세요";
  if (a.target === "kid" && age != null && age >= 19) return ADULT_KID_ERROR;
  return sizeError(a.height, a.weight, age);
}

// ── 키 · 몸무게 칸 (원문 :19990-20000 · :59040-59044: type=number step 0.1, 소수 한 자리로 반올림, 칸을 떠날 때 50~230 · 10~250 안으로) ──
const round1 = (v: number) => Math.round(v * 10) / 10;

/** 칸 글 → 수 (소수 한 자리 반올림). 쉼표 소수점도 받는다. 비었거나 수가 아니면 null */
export function parseSize(text: string): number | null {
  const v = parseFloat(text.replace(",", "."));
  return Number.isFinite(v) ? round1(v) : null;
}

/** 칸을 떠날 때 원문처럼 끝값 안으로 (키 50~230 · 몸무게 10~250) */
export function settleSize(field: "height" | "weight", v: number | null): number | null {
  if (v == null) return null;
  const [lo, hi] = SIZE_CLAMP[field];
  return round1(Math.max(lo, Math.min(hi, v)));
}

/** 빈 칸의 옅은 예시 글 값 [키, 몸무게] — 원문 hwDefault(:2925) 나이 · 성별 기본값 */
export function hwExample(age: number | null, sex: string | null): [number, number] {
  const a = age ?? 30;
  if (a < 8) return [118, 22];
  if (a < 13) return [138, 33];
  if (a < 19) return sex === "남" ? [168, 58] : [158, 50];
  if (a >= 60) return sex === "남" ? [168, 66] : [155, 56];
  return sex === "남" ? [174, 72] : [162, 56];
}

// ── BMI 막대 (원문 G-ik3 :35387-35400 '키·몸무게 지수') ──
/** 눈금 15 · 18.5 · 23 · 25 · 35 (대한비만학회 아시아 · 태평양 기준 구간) */
export const BMI_SCALE = [15, 18.5, 23, 25, 35] as const;
/** 막대 아래 경계 글자 */
export const BMI_TICKS = [BMI_SCALE[1], BMI_SCALE[2], BMI_SCALE[3]];

/** BMI = 몸무게 ÷ 키(m)², 소수 한 자리. 둘 중 하나라도 없으면 null */
export function bmiOf(height: number | null, weight: number | null): number | null {
  return height && weight && height > 0 && weight > 0 ? round1(weight / ((height / 100) * (height / 100))) : null;
}

/** 구간 번호 0~3 (값 없으면 -1) */
export function bmiZone(v: number | null): number {
  if (v == null) return -1;
  return v < BMI_SCALE[1] ? 0 : v < BMI_SCALE[2] ? 1 : v < BMI_SCALE[3] ? 2 : 3;
}

/** 막대 위 위치 % (15 → 0, 35 → 100, 밖은 끝) */
export function bmiPos(x: number): number {
  return Math.max(0, Math.min(100, ((x - BMI_SCALE[0]) / (BMI_SCALE[4] - BMI_SCALE[0])) * 100));
}

/** 만 18세 이하는 어른 기준 막대를 숨기고 안내 한 줄 (원문 고-3 :54423-54432). 나이를 모르면 막대 */
export const showBmiBar = (age: number | null) => age == null || age > 18;
export const KID_BMI_NOTE = "아이는 나이 · 성별 기준으로 한약사가 봐요";
