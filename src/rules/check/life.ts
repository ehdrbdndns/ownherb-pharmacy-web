// 하루 시계 · 생활 4화면 · 건강 · 안전 7문항 규칙 (티켓 #110) — 화면과 무관한 순수 함수.
// consult-app/src/domain/checkLife.ts를 복사해 새 기준(v13.15R)으로 고침 — 원본은 고치지 않는다.
// 근거(새 기준 N:): 하루 시계는 생활 앞 · 칠한 값으로 수면 시간 · 커피 문항을 미리 채움 N:1805 (v13.69R: 숨기지 않고 고칠 수 있게 보여 줌 N:36346 · N:36474) · '하루 시계에서 가져왔어요' N:29645 ·
//   보통 하루 예시(옅게) · [이대로 맞아요] · [모두 지우기] N:36028-36047 · 잠 구간 5칸 N:14708 · 커피 칸 수 → 0 · 1~2잔 · 3잔 이상 N:36074 ·
//   생활 4화면(식사 · 대변 · 소변 / 수면 · 운동 · 스트레스 / 술 · 담배 · 최근 변화 / 평소 몸의 경향) N:35859-35870 · 화면 문항 N:35962-35972 ·
//   술 질문 하나 · 식사 시간 질문 뺌 N:55907 · 해당 없으면 한 번에 고르기(아직 안 고른 줄만) N:1668 · N:59725-59757 ·
//   술 · 담배 만 13세 이상 · 카페인 문구 12세 이하 N:1855(v12.84) · 질환 · 갑상선 종류 N:26812 · 안전 문항 '예 · 아니요 · 모름' 모두 답해야 N:14267 · N:26814.
// 앞 답(몸 그림)으로 알 수 있는 칸은 저장하지 않고 읽을 때 계산한다 — 몸 그림이 바뀌어도 맞게 따라간다 (옛 구현과 같은 방식).
import type { CheckAnswers, CheckClock, CheckHealth, CheckSafetyDetail, CheckSex, CheckTarget, LifeAnswers } from "../../api/check";
import { coreOf } from "./core";
import { A01O, A02O, BOWEL, SYM_BY_ID } from "./symptoms";

/** 생활 · 건강 규칙이 읽는 사실 (체크 순서 규칙 모듈의 Facts의 부분집합) */
export interface LifeCtx {
  answers: CheckAnswers;
  age: number | null;
  sex: CheckSex | null;
  target?: CheckTarget;
}

// ═════════ 하루 시계 ═════════
export type Brush = "slp" | "meal" | "caf" | "bad";
export const BRUSHES: { k: Brush; t: string; unit: string }[] = [
  { k: "slp", t: "잠", unit: "시간" },
  { k: "meal", t: "식사", unit: "번" },
  { k: "caf", t: "커피 · 차", unit: "번" },
  { k: "bad", t: "불편이 심한 때", unit: "칸" },
];
export const HOURS = Array.from({ length: 24 }, (_, h) => h);

/** 지금 보이는 시계 — 안 건드렸으면 빈 원. 원문의 '보통 하루' 예시(N:36029 · 옅게 · [이대로 맞아요])는 뺐다: 남의 값이 내 답처럼 보여서 (사용자 결정 2026-12-21) */
const EMPTY: CheckClock = { h: {}, bad: [], edited: true };
export function clockView(a: CheckAnswers): { h: CheckClock["h"]; bad: number[]; under: NonNullable<CheckClock["under"]> } {
  return a.clock ? { h: a.clock.h, bad: a.clock.bad, under: a.clock.under ?? {} } : { h: {}, bad: [], under: {} };
}
export const clockCounts = (v: { h: CheckClock["h"]; bad: number[] }) => {
  const n = (b: string) => Object.values(v.h).filter((x) => x === b).length;
  return { slp: n("slp"), meal: n("meal"), caf: n("caf"), bad: v.bad.length };
};

/** 한 시 칠하기 · 지우기 (같은 붓으로 다시 누르면 지움) */
export function paintHour(a: CheckAnswers, brush: Brush, hour: number): CheckAnswers {
  const base = a.clock ?? EMPTY;
  const on = brush === "bad" ? base.bad.includes(hour) : base.h[String(hour)] === brush;
  return setHour(a, brush, hour, !on);
}
/** 하루 시계를 질문 4개로 나눔 — 칠할 것을 먼저 고르는 붓(모드)은 알아채기 어려워서 한 화면에 하나만 묻는다 (사용자 결정 2026-12-21, 원문 N:36028은 한 화면 + 붓 4개).
 *  잠은 원을 끌어 칠하거나 잠드는 · 일어나는 시각 두 칸으로 한 번에 정하고, 중간에 깬 시각은 눌러 비운다. 식사 · 커피 · 차 · 불편한 때는 원에서 그 시각을 누르거나 끈다 */
export const CLOCK_STEPS: { k: Brush; id: string; title: string; lead: string }[] = [
  { k: "slp", id: "clock", title: "보통 몇 시에 자고 몇 시에 일어나세요?", lead: "원을 끌어 칠하거나 아래에서 골라 주세요. 중간에 깬 시각은 눌러서 비워요." },
  { k: "meal", id: "clock:meal", title: "식사는 보통 몇 시에 하세요?", lead: "원에서 식사하는 시각을 누르거나 끌어 주세요." },
  { k: "caf", id: "clock:caf", title: "커피 · 차는 몇 시에 드세요?", lead: "원에서 마시는 시각을 누르거나 끌어 주세요." },
  { k: "bad", id: "clock:bad", title: "불편이 특히 심한 때가 있나요?", lead: "원에서 그 시각을 누르거나 끌어 주세요." },
];

/** 한 시를 켜거나 끄기 (끌어서 칠할 때 — 누른 첫 칸이 켜져 있었으면 지나가는 칸을 끄고, 아니면 켠다).
 *  잠 위에 식사 · 커피·차를 칠하면 잠을 under에 남겨 두고, 그 칸을 지우면 잠이 돌아온다 */
export function setHour(a: CheckAnswers, brush: Brush, hour: number, on: boolean): CheckAnswers {
  const base = a.clock ?? EMPTY;
  const k = String(hour);
  if (brush === "bad") {
    const bad = on ? [...new Set([...base.bad, hour])].sort((x, y) => x - y) : base.bad.filter((x) => x !== hour);
    return { ...a, clock: { ...base, bad, edited: true } };
  }
  const h = { ...base.h };
  const under = { ...base.under };
  if (on) {
    if (brush !== "slp" && h[k] === "slp") under[k] = "slp";
    if (brush === "slp") delete under[k];
    h[k] = brush;
  } else if (h[k] === brush) {
    if (under[k]) h[k] = under[k];
    else delete h[k];
    delete under[k];
  }
  return reclock(a, withUnder({ h, bad: base.bad, edited: true }, under));
}
/** 시계의 잠 · 커피 칸 수가 달라지면 따로 고쳐 둔 수면 시간 · 커피를 버리고 시계를 다시 따른다 (원문 :23965 — 나중에 만진 쪽이 이긴다).
 *  원문 커피는 한 번 채우면 시계를 고쳐도 안 바뀌는데, 앞뒤가 다른 답이 남아 잠과 같게 했다 */
function reclock(a: CheckAnswers, clock: CheckClock): CheckAnswers {
  const now = clockCounts(clock);
  const was = clockCounts(a.clock ?? EMPTY);
  if (!a.life) return { ...a, clock };
  const life = { ...a.life };
  if (now.slp && now.slp !== was.slp) {
    delete life.sleepH5;
    delete life.sleepHr;
  }
  if (now.caf !== was.caf) delete life.caf;
  return { ...a, life, clock };
}
const withUnder = (c: CheckClock, under: Record<string, "slp">): CheckClock => (Object.keys(under).length ? { ...c, under } : c);

/** 잠 구간: 잠드는 시각 ~ 일어나는 시각 (가장 긴 깨어 있는 때를 빼고 본 범위, 자정을 넘어도 하나) · n = 실제로 잔 시간 · wakes = 그 사이 깬 때 수.
 *  중간에 깨는 사람도 있어 잠은 여러 칸으로 나뉠 수 있다 (사용자 결정 2026-12-21). 잠이 없으면 null */
export function sleepRange(h: CheckClock["h"], under: CheckClock["under"] = {}): { from: number; to: number; n: number; wakes: number } | null {
  // 범위는 식사 · 커피에 가려진 잠(under)까지 보고, 잔 시간은 보이는 잠 칸만 센다
  const on = (x: number) => h[String((x + 24) % 24)] === "slp" || !!under?.[String((x + 24) % 24)];
  const n = HOURS.filter((x) => h[String(x)] === "slp").length;
  if (!n) return null;
  if (HOURS.every(on)) return { from: 0, to: 0, n, wakes: 0 };
  // 깨어 있는 덩어리들 (시작 · 길이)
  const gaps: { at: number; len: number }[] = [];
  for (const x of HOURS) {
    if (on(x) || !on(x - 1)) continue;
    let len = 0;
    while (!on(x + len)) len++;
    gaps.push({ at: x, len });
  }
  const big = gaps.reduce((a, b) => (b.len > a.len ? b : a));
  return { from: (big.at + big.len) % 24, to: big.at, n, wakes: gaps.length - 1 };
}

/** 잠을 잠드는 시각 ~ 일어나는 시각 한 덩어리로 칠한다 (다른 잠 칸은 지움). 그 사이 식사 · 커피 칸은 그대로 두고 밑에 잠을 남긴다. 같은 시각이면 잠 없음 */
export function setSleep(a: CheckAnswers, from: number, to: number): CheckAnswers {
  const base = a.clock ?? EMPTY;
  const h = Object.fromEntries(Object.entries(base.h).filter(([, v]) => v !== "slp"));
  const under: Record<string, "slp"> = {};
  for (let x = from; x !== to; x = (x + 1) % 24) {
    if (h[String(x)]) under[String(x)] = "slp";
    else h[String(x)] = "slp";
  }
  return reclock(a, withUnder({ h, bad: base.bad, edited: true }, under));
}

/** [안 마셔요] · [없어요] — 그 종류 칸을 모두 비운다 (식사 · 커피 · 차 · 불편한 때) */
export function clearBrush(a: CheckAnswers, brush: Brush): CheckAnswers {
  const base = a.clock ?? EMPTY;
  if (brush === "bad") return { ...a, clock: { h: base.h, bad: [], edited: true } };
  let out: CheckAnswers = a.clock ? a : { ...a, clock: EMPTY };
  if (brush === "caf" && out.life) {
    const { caf: _, ...life } = out.life; // '안 마셔요'가 마지막 답이다
    out = { ...out, life };
  }
  for (const [k, v] of Object.entries(base.h)) if (v === brush) out = setHour(out, brush, Number(k), false);
  return { ...out, clock: { ...out.clock!, edited: true } };
}

/** [모두 지우기] — 빈 시계를 내 값으로 (수면 시간 · 커피는 다시 묻는다) */
export const clearClock = (a: CheckAnswers): CheckAnswers => ({ ...a, clock: { h: {}, bad: [], edited: true } });

/** 잠 n시간 → 수면 시간 구간 0~4 (5시간 미만 · 5~6 · 6~7 · 7~8 · 8시간 이상) */
export const sleepBucket = (n: number) => (n < 5 ? 0 : n < 6 ? 1 : n < 7 ? 2 : n < 8 ? 3 : 4);
/** 커피 · 차 n칸 → 하루 커피 보기 값 (0 안 마심 · 1 1~2잔 · 3 3잔 이상) */
export const cafBucket = (n: number) => (n === 0 ? 0 : n <= 2 ? 1 : 3);

/** 시계에서 가져오는 값: 잠이 칠해져 있으면 수면 시간 · 무엇이든 칠해져 있으면 커피 (비운 시계는 채울 값이 없음) */
function fromClock(a: CheckAnswers): { sleepH5?: { v: number; n: number }; caf?: { v: number; n: number } } {
  if (!a.clock) return {};
  const c = clockCounts(a.clock);
  const out: ReturnType<typeof fromClock> = {};
  if (c.slp > 0) out.sleepH5 = { v: sleepBucket(c.slp), n: c.slp };
  if (Object.keys(a.clock.h).length > 0) out.caf = { v: cafBucket(c.caf), n: c.caf };
  return out;
}

// ═════════ 생활 4화면 ═════════
export type LifeScreenKey = "a" | "b" | "c" | "d";
export interface LifeQ {
  k: string;
  t: string;
  o: [number, string][];
  multi?: true;
  /** 고르면 다른 것을 빼는 보기 ('없음' · '잘 잠') */
  only?: number;
  /** 이 나이 이상만 묻는다 (만 13세 이상 술 · 담배) */
  minAge?: number;
}
export const LIFE_SCREENS: { key: LifeScreenKey; title: string; lead: string }[] = [
  { key: "a", title: "식사 · 소변", lead: "평소 모습에 가장 가까운 것을 골라 주세요." },
  // b · c는 원문 화면에 도움말이 없다 (ik-lifeB · ik-lifeC)
  // 둘로 나눴던 수면 · 운동 · 스트레스를 원문처럼 한 화면으로 되돌림 (사용자 결정(2026-12-30))
  { key: "b", title: "수면 · 운동 · 스트레스", lead: "" },
  { key: "c", title: "술 · 담배 · 최근 변화", lead: "" },
  { key: "d", title: "평소 몸의 경향", lead: "평소 모습에 가장 가까운 것을 하나씩 골라 주세요." },
];
/** 문항 정의 (화면 순서). 저장 키는 원문 이름 그대로: con{i} = 몸의 경향 · sleepH5 0~4 · stress5 1~3 · chg = 최근 3개월 바뀐 것 */
const Q: Record<string, LifeQ> = Object.fromEntries(
  (
    [
      { k: "mealAmt", t: "한 끼 식사량", o: [[0, "적은 편"], [1, "보통"], [2, "많은 편"]] },
      { k: "food", t: "자주 먹는 것", o: [[0, "단 음식"], [1, "밀가루"], [2, "야식"], [3, "간식"], [5, "외식·배달"]], multi: true },
      { k: "stool4", t: "대변 모양", o: [[0, "무른 편"], [1, "보통"], [2, "단단한 편"]] },
      { k: "con3", t: "소변 색", o: [[0, "맑다"], [1, "보통"], [2, "진하다"]] },
      { k: "sleepH5", t: "수면 시간", o: [[0, "5시간 미만"], [1, "5~6시간 미만"], [2, "6~7시간 미만"], [3, "7~8시간 미만"], [4, "8시간 이상"]] },
      {
        k: "sleepQ",
        t: "수면 상태",
        o: [[0, "잘 잠"], [1, "잠들기 어려움"], [2, "자주 깸"], [3, "자고 일어나도 피곤함"], [4, "꿈을 많이 꿈"], [5, "다시 잠들기 어려움"], [6, "코골이가 심함"]],
        multi: true,
        only: 0,
      },
      { k: "ex", t: "운동", o: [[0, "거의 안 함"], [1, "주 1~2회"], [2, "주 3회 이상"]] },
      { k: "stress5", t: "스트레스", o: [[1, "적음"], [2, "보통"], [3, "많음"]] },
      { k: "alc", t: "술", o: [[0, "거의 안 마심"], [2, "가끔"], [3, "주 3회 이상"]], minAge: 13 },
      { k: "smk", t: "담배 (전자담배 포함)", o: [[0, "아니요"], [1, "예"], [2, "끊은 지 1년 안"]], minAge: 13 },
      { k: "caf", t: "커피 · 에너지음료 · 진한 차 (하루)", o: [[0, "안 마심"], [1, "1~2잔"], [3, "3잔 이상"]] },
      { k: "chg", t: "최근 3개월 사이 바뀐 것", o: [[0, "학교 · 직장이 바뀜"], [1, "이사"], [2, "다이어트 시작"], [3, "운동 시작"], [4, "새 약 복용"], [5, "없음"]], multi: true, only: 5 },
      { k: "con1", t: "땀을 흘리고 나면 어떤가요?", o: [[0, "지친다"], [1, "변화 없음"], [2, "개운하다"]] },
      { k: "con2", t: "갈증은 어떤가요?", o: [[0, "드물다"], [1, "보통"], [2, "자주 난다"]] },
      { k: "con5", t: "입안 느낌은 어떤가요?", o: [[0, "마른다"], [1, "보통"], [2, "텁텁하다"]] },
      { k: "con0", t: "추위와 더위 중 무엇을 더 타나요?", o: [[0, "추위를 탄다"], [1, "비슷하다"], [2, "더위를 탄다"]] },
      { k: "con4", t: "평소 기력은 어떤가요?", o: [[0, "쉽게 지친다"], [1, "보통"], [2, "힘이 넘친다"]] },
      { k: "con6", t: "몸이 붓는 편인가요?", o: [[0, "거의 없다"], [1, "가끔"], [2, "자주 붓는다"]] },
    ] as LifeQ[]
  ).map((q) => [q.k, q]),
);
export const lifeQ = (k: string): LifeQ => Q[k];
/** 보기 번호 → 글자 */
export const lifeOpt = (k: string, v: number) => Q[k]?.o.find((o) => o[0] === v)?.[1] ?? "";
/** 카페인 문구: 만 12세 이하는 '콜라 · 초코음료 · 녹차' (N:1855) */
export const cafText = (age: number | null) => (age != null && age <= 12 ? "콜라 · 초코음료 · 녹차 (하루)" : Q.caf.t);

const SCREEN_KEYS: Record<Exclude<LifeScreenKey, "d">, string[]> = {
  // '대변 모양'(stool4)은 묻지 않는다 — 원문 noStool (:59082-59099, 12.11 결정). 몸 그림 '변비' 등에서 접어 채운 값(lifeFold)은 그대로 쓴다
  a: ["mealAmt", "food", "con3"],
  b: ["sleepH5", "sleepQ", "ex", "stress5"],
  c: ["alc", "smk", "caf", "chg"],
};

/** 몸의 경향은 핵심 문항이 비어 있을 때만 더 묻는다 (몸 그림을 끝냈으면 땀 · 갈증 · 입안). 대변(con7)은 '대변 모양'으로 이미 물어서 뺀다 */
function conAsk(c: LifeCtx): string[] {
  const s = coreOf({ body: c.answers.body, sex: c.sex, age: c.age }).scores;
  const out = ["con1", "con2", "con5"];
  if (s.A01 == null) out.push("con0");
  if (s.K01 == null) out.push("con4");
  if (s.K03 == null && s.K04 == null) out.push("con6");
  return out.sort(); // 원문은 문항 번호 순서
}

/** 이 사람에게 이 화면에서 묻는 문항 (나이 · 하루 시계 · 앞 답에 따라). 앞 답으로 접히는 문항도 목록에는 있다 */
export function lifeRows(c: LifeCtx, screen: LifeScreenKey): LifeQ[] {
  const keys = screen === "d" ? conAsk(c) : SCREEN_KEYS[screen];
  // 수면 시간 · 커피는 시계 값을 미리 골라 놓고 보여 준다 (원문 sleepBar :36346 · prefill :36474)
  return keys
    .map((k) => Q[k])
    .filter((q) => q.minAge == null || c.age == null || c.age >= q.minAge);
}

const own = (a: CheckAnswers, k: string): number | number[] | null => {
  const v = a.life?.[k];
  return Array.isArray(v) ? (v.length ? v : null) : typeof v === "number" ? v : null;
};
const pickOf = (a: CheckAnswers, id: string) => (a.body.none ? undefined : a.body.picks[id]);
const bodyOf = (id: string) => `몸 그림 ‘${SYM_BY_ID[id]?.t ?? id}’`;
const first = (a: CheckAnswers, ids: string[]) => ids.find((id) => pickOf(a, id));
const from1 = (a: CheckAnswers, ids: string[], v: number): { v: number; src: string } | null => {
  const id = first(a, ids);
  return id ? { v, src: bodyOf(id) } : null;
};

/** 앞 답(몸 그림 · 생활)으로 알 수 있는 값 — 고객이 직접 고르지 않았을 때만 쓴다 */
function fromFront(a: CheckAnswers, k: string): { v: number | number[]; src: string } | null {
  const bowel = pickOf(a, BOWEL);
  switch (k) {
    case "stool4": {
      if (bowel?.shape != null) return { v: bowel.shape, src: `몸 그림 ‘대변 불편’ ${A02O[bowel.shape]}` };
      const hard = pickOf(a, "4.2.1");
      const soft = pickOf(a, "4.2.2");
      return hard && !soft ? { v: 2, src: bodyOf("4.2.1") } : soft && !hard ? { v: 0, src: bodyOf("4.2.2") } : null;
    }
    case "sleepQ": {
      const m: [number, string][] = [[1, "6.1.0"], [2, "6.1.1"], [3, "6.1.3"]];
      const hit = m.filter(([, id]) => pickOf(a, id));
      return hit.length ? { v: hit.map(([i]) => i), src: "몸 그림 " + hit.map(([, id]) => `‘${SYM_BY_ID[id].t}’`).join(" · ") } : null;
    }
    case "con0": {
      const dir = pickOf(a, "6.2.0")?.direction;
      if (dir != null) {
        const v = [0, 0, 1, 2, 2, null][dir];
        if (v != null) return { v, src: `몸 그림 ‘추위 · 더위’ ${A01O[dir]}` };
      }
      return from1(a, ["6.2.9", "6.2.2"], 0);
    }
    case "con1": return from1(a, ["6.3.6"], 0);
    case "con2": return from1(a, ["6.4.0", "6.4.6", "6.4.7"], 2);
    case "con3": {
      const dark = pickOf(a, "4.3.3");
      const clear = pickOf(a, "4.3.5");
      return dark && !clear ? { v: 2, src: bodyOf("4.3.3") } : clear && !dark ? { v: 0, src: bodyOf("4.3.5") } : null;
    }
    case "con4": return from1(a, ["6.0.2", "6.0.8"], 0);
    case "con5": return (pickOf(a, "0.6.0")?.days ?? 0) >= 2 ? null : from1(a, ["0.6.0"], 0);
    case "con6": return from1(a, ["6.7.4", "5.0.0", "0.7.0", "5.2.3"], 2);
    default: return null;
  }
}

/** 접어서 보여 줄 앞 답: 고객이 직접 고르지 않았고 [고치기]로 펴지 않았을 때 */
export function lifeFold(c: LifeCtx, k: string): { v: number | number[]; src: string } | null {
  if (own(c.answers, k) != null || c.answers.lifeOpen?.includes(k)) return null;
  return fromFront(c.answers, k);
}

/** 그 칸의 값 = 고객이 고른 값 → 하루 시계 → 앞 답. 없으면 null (원문 setSleep :36403 · prefill :36474) */
export function lifeVal(c: LifeCtx, k: string): number | number[] | null {
  const clock = fromClock(c.answers) as Record<string, { v: number } | undefined>;
  return own(c.answers, k) ?? clock[k]?.v ?? fromFront(c.answers, k)?.v ?? null;
}

/** 하루 시계가 이 칸을 채웠으면 그 글 ('하루 시계 ‘잠’ 7시간'), 아니면 null */
export function clockSource(c: LifeCtx, k: string): string | null {
  const clock = fromClock(c.answers);
  if (own(c.answers, k) != null) return null;
  if (k === "sleepH5" && clock.sleepH5) return `하루 시계 ‘잠’ ${clock.sleepH5.n}시간`;
  if (k === "caf" && clock.caf) return `하루 시계 ‘커피 · 차’ ${clock.caf.n}번`;
  return null;
}

/** 값이 어디서 왔나 (화면 '앞에서 답함 · …' · '하루 시계에서 가져왔어요'). 고객이 직접 고른 값이면 null */
export function lifeSource(c: LifeCtx, k: string): { text: string } | null {
  const fromC = clockSource(c, k);
  if (fromC) return { text: fromC };
  if (k === "bleed") return safetyFold(c, k) ? { text: bodyOf(first(c.answers, BLEED_FROM)!) } : null;
  const f = own(c.answers, k) == null ? fromFront(c.answers, k) : null;
  return f ? { text: f.src } : null;
}

/** 한약사 PC가 읽는 생활 답: 보이는 문항의 값 (하루 시계 · 앞 답 포함) */
export function lifeEff(c: LifeCtx): Record<string, number | number[]> {
  const out: Record<string, number | number[]> = {};
  // 대변 모양은 묻지 않지만 몸 그림 답으로 알 수 있으면 그대로 넘긴다 (원문 noStool은 문항만 숨김, #135)
  const keys = [...LIFE_SCREENS.flatMap((s) => (s.key === "d" ? conAsk(c) : SCREEN_KEYS[s.key])), "stool4"];
  for (const k of keys) {
    const q = Q[k];
    if (q.minAge != null && c.age != null && c.age < q.minAge) continue;
    const v = lifeVal(c, k);
    if (v != null) out[k] = v;
  }
  return out;
}

/** 생활 칸 고르기. 여러 개는 지금 값(앞 답 포함)에서 시작해 켜고 끔 · only 보기는 혼자 */
export function setLife(a: CheckAnswers, k: string, v: number, c: LifeCtx): CheckAnswers {
  const q = Q[k];
  const life: LifeAnswers = { ...a.life };
  if (q.multi) {
    const cur = (lifeVal({ ...c, answers: a }, k) as number[] | null) ?? [];
    let n = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    if (q.only != null) n = v === q.only ? (n.includes(v) ? [v] : []) : n.filter((x) => x !== q.only);
    life[k] = n.sort((x, y) => x - y);
  } else life[k] = v;
  return { ...a, life };
}
/** 수면 막대 눈금 4 ~ 10시간 */
export const SLEEP_HOURS = [4, 5, 6, 7, 8, 9, 10];
/** 수면 막대의 시간 (원문 sleepHr :36338): 막대에서 고른 시간 → 시계에 칠한 시간 → 구간의 대표 시간. 아직 없으면 null.
 *  시계에 4시간보다 적게 · 10시간보다 많이 칠했으면 그 시간 그대로 (손잡이만 끝에 멈춘다) */
export function sleepHour(a: CheckAnswers): number | null {
  const n = fromClock(a).sleepH5?.n ?? null;
  const b = own(a, "sleepH5");
  if (typeof b !== "number") return n;
  const hr = own(a, "sleepHr");
  if (typeof hr === "number" && sleepBucket(hr) === b) return hr;
  return n != null && sleepBucket(n) === b ? n : SLEEP_HOURS[b];
}
/** 수면 막대에서 h시간 고르기. 보내는 값은 구간(sleepH5)이고, sleepHr은 막대 자리를 기억하려고 쓰는 중에만 둔다.
 *  시계에 잠을 칠해 두었으면 시계도 같은 시간으로 맞춘다 (사용자 지적 2026-12-30). 원문은 시계가 그대로 남고, 시계를 다시 지나가면 막대에서 고친 값이 사라진다 */
export function setSleepHour(a: CheckAnswers, h: number): CheckAnswers {
  const b = fitSleep(a, h);
  return { ...b, life: { ...b.life, sleepH5: sleepBucket(h), sleepHr: h } };
}
/** 시계의 잠을 h시간으로: 잠드는 시각은 그대로 두고 일어나는 시각만 당기거나 늦춘다. 칠한 잠이 없으면 언제 자는지 모르므로 그대로 둔다 */
function fitSleep(a: CheckAnswers, hours: number): CheckAnswers {
  const r = a.clock && sleepRange(a.clock.h, a.clock.under);
  if (!a.clock || !r || r.n === hours) return a;
  const h = { ...a.clock.h };
  const under = { ...a.clock.under };
  let n = r.n;
  let to = r.to;
  for (let step = 0; n < hours && step < 24; step++) {
    // 식사 · 커피 칸은 그대로 두고 밑에 잠을 남긴다 (setSleep과 같음)
    if (!h[String(to)]) {
      h[String(to)] = "slp";
      n++;
    } else if (h[String(to)] !== "slp") under[String(to)] = "slp";
    to = (to + 1) % 24;
  }
  // 줄일 때는 끝에서부터 지우고, 끝에 남은 '가려진 잠'도 같이 지운다
  for (let last = (to + 23) % 24; n > hours || h[String(last)] !== "slp"; last = (last + 23) % 24) {
    if (h[String(last)] === "slp") {
      delete h[String(last)];
      n--;
    }
    delete under[String(last)];
  }
  return reclock(a, withUnder({ h, bad: a.clock.bad, edited: true }, under));
}

/** [고치기]: 앞 답으로 접힌 칸을 펼친다 */
export const openLife = (a: CheckAnswers, k: string): CheckAnswers => ({ ...a, lifeOpen: [...new Set([...(a.lifeOpen ?? []), k])] });

/** '해당 없으면 한 번에 고르기' — 아직 안 고른 줄만 채운다 (술 거의 안 마심 · 담배 아니요 · 커피 안 마심 · 바뀐 것 없음) */
export function fillNone(c: LifeCtx, screen: LifeScreenKey): CheckAnswers {
  const NONE: Record<string, number> = { alc: 0, smk: 0, caf: 0, chg: 5 };
  let a = c.answers;
  for (const q of lifeRows(c, screen)) {
    if (!(q.k in NONE) || lifeVal({ ...c, answers: a }, q.k) != null) continue;
    const life: LifeAnswers = { ...a.life };
    life[q.k] = q.multi ? [NONE[q.k]] : NONE[q.k];
    a = { ...a, life };
  }
  return a;
}
/** 이 화면에서 아직 안 고른 줄 수 ('N개 남았어요') */
export const lifeLeft = (c: LifeCtx, screen: LifeScreenKey): string[] =>
  lifeRows(c, screen)
    .filter((q) => lifeVal(c, q.k) == null)
    .map((q) => q.t);

// ═════════ 건강 · 질병 ═════════
export const DX = ["갑상선 질환", "당뇨", "고혈압", "간 질환 · 간 수치 높음", "신장(콩팥) 질환", "없음"];
export const DX_NONE = "없음";
export const THY = ["항진증", "저하증", "결절", "모름"];
export const ANS3 = ["아니요", "예", "모름"]; // 0 · 1 · 2

const emptyHealth = (): CheckHealth => ({ dx: [], thy: null, safety: {} });
const healthOf = (a: CheckAnswers): CheckHealth => a.health ?? emptyHealth();

/** 질환 고르기 (여러 개 · '없음'은 혼자). 갑상선 질환을 빼면 종류도 지운다 */
export function setDx(a: CheckAnswers, t: string): CheckAnswers {
  const h = healthOf(a);
  const dx = h.dx.includes(t) ? h.dx.filter((x) => x !== t) : t === DX_NONE ? [DX_NONE] : [...h.dx.filter((x) => x !== DX_NONE), t];
  const sorted = DX.filter((x) => dx.includes(x));
  return { ...a, health: { ...h, dx: sorted, thy: sorted.includes(DX[0]) ? h.thy : null } };
}
export const setThy = (a: CheckAnswers, v: number): CheckAnswers => ({ ...a, health: { ...healthOf(a), thy: v } });
export function dxCheck(c: LifeCtx): string | null {
  const h = healthOf(c.answers);
  if (!h.dx.length) return "진단받은 질환을 고르거나 ‘없음’을 눌러 주세요";
  if (h.dx.includes(DX[0]) && h.thy == null) return "갑상선 질환 종류를 골라 주세요";
  return null;
}

// ═════════ 안전 7문항 ═════════
export interface SafeQ {
  k: string;
  t: string;
  /** 아이 · 다른 분 대신 답할 때의 글 */
  other: string;
  show?: (age: number | null) => boolean;
}
export const SAFETY: SafeQ[] = [
  { k: "meds", t: "지금 먹는 약이나 건강기능식품이 있어요", other: "지금 먹는 약 · 건강기능식품" },
  { k: "diet", t: "최근 3개월 안에 비만치료제 · 식욕억제제를 썼어요", other: "최근 3개월 비만치료제 · 식욕억제제", show: (a) => a == null || a >= 13 },
  { k: "herbx", t: "한약(다이어트 한약 포함)을 먹고 불편했던 적이 있어요", other: "한약을 먹고 불편했던 적" },
  { k: "allergy", t: "약재나 음식 알레르기가 있어요", other: "약재 · 음식 알레르기" },
  { k: "op2w", t: "앞으로 2주 안에 수술 · 시술 · 치과 발치 예정이 있어요", other: "2주 안 수술 · 시술 · 발치 예정" },
  { k: "bleed", t: "이유 없이 멍이 잘 들거나 잇몸 출혈 · 코피가 잦아요", other: "멍 · 잇몸 출혈 · 코피가 잦음" },
  { k: "fall", t: "최근 1년 안에 어지러워 넘어지거나 넘어질 뻔한 적이 있어요", other: "어지러워 넘어진 적", show: (a) => a != null && a >= 65 },
];
/** '예'를 누르면 열리는 창 (원문 v13.69R G-ik6 SUB · :14682). 제목은 SAFETY의 other. 약봉투 사진 올리기는 넣지 않는다 (사용자 결정(2026-12-30)) — 그래서 '기타'의 '(이름 또는 약봉투 사진)'도 뺐다 */
export type DetailKey = "meds" | "diet" | "herbx" | "allergy";
export const SAFE_DETAIL: Record<DetailKey, { q: string; o: string[] }> = {
  meds: {
    q: "어떤 것인가요? (여러 개)",
    o: [
      "건강기능식품 · 영양제",
      "혈압약",
      "이뇨제(붓기 빼는 약)",
      "피를 묽게 하는 약(아스피린 · 와파린 등)",
      "당뇨약",
      "갑상선약",
      "우울 · 불안 · 수면 약",
      "피임약 · 여성호르몬제",
      "난임 치료 약(배란유도제 · 주사 포함)",
      "여드름약(이소트레티노인)",
      "주의력결핍 약",
      "스테로이드",
      "진통소염제를 자주 먹음",
      "항암 · 면역억제제",
      "기타",
    ],
  },
  diet: { q: "어떤 약인가요?", o: ["위고비", "마운자로", "삭센다", "경구 비만치료제(먹는 약)", "식욕억제제(펜터민 등)", "기타"] },
  herbx: { q: "어떤 점이 불편했나요?", o: ["두근거림", "불면", "요요·식욕 폭발", "소화 불편", "설사", "발진", "눈 · 피부가 노래짐", "간 수치가 올랐다는 말을 들음", "부종"] },
  allergy: { q: "어떤 알레르기인가요?", o: ["약재", "견과류", "갑각류", "꽃가루", "꿀 · 벌 제품", "대두 · 밀", "기타"] },
};
export const isDetailKey = (k: string): k is DetailKey => k in SAFE_DETAIL;
export const DIET_USE = [
  ["using", "예, 쓰고 있어요"],
  ["stopped", "그만뒀어요"],
] as const;
export const safetyList = (c: { age: number | null }) => SAFETY.filter((q) => !q.show || q.show(c.age));
export const safetyText = (c: { target?: CheckTarget }, q: SafeQ) => (c.target && c.target !== "self" ? q.other : q.t);

const BLEED_FROM = ["6.5.4", "5.0.13"];
/** 안전 문항의 앞 답: 몸 그림에서 '멍이 잘 듦'을 골랐으면 멍 · 출혈 문항은 '예'로 미리 */
export function safetyFold(c: LifeCtx, k: string): { v: number; src: string } | null {
  if (healthOf(c.answers).safety[k] != null) return null;
  return k === "bleed" ? from1(c.answers, BLEED_FROM, 1) : null;
}
export const safetyVal = (c: LifeCtx, k: string): number | null => healthOf(c.answers).safety[k] ?? safetyFold(c, k)?.v ?? null;
export const setSafety = (a: CheckAnswers, k: string, v: number): CheckAnswers => {
  const h = healthOf(a);
  return { ...a, health: withDetail({ ...h, safety: { ...h.safety, [k]: v } }, v === 1 ? h.detail : dropDetail(h.detail, k)) };
};
/** 빈 자세한 답은 남기지 않는다 */
function withDetail(h: CheckHealth, detail: CheckSafetyDetail | undefined): CheckHealth {
  const { detail: _, ...rest } = h;
  return detail && Object.keys(detail).length ? { ...rest, detail } : rest;
}
/** '예'가 아니게 되면 그 문항의 자세한 답도 지운다 (원문 ikS3 :14749) */
function dropDetail(d: CheckSafetyDetail | undefined, k: string): CheckSafetyDetail | undefined {
  if (!d || !isDetailKey(k)) return d;
  const { [k]: _, ...rest } = d;
  if (k === "diet") {
    delete rest.dietUse;
    delete rest.dietLast;
  }
  return rest;
}
/** '예' 창의 보기 하나를 켜고 끈다 (저장은 보기 순서대로) */
export function toggleDetail(a: CheckAnswers, k: DetailKey, t: string): CheckAnswers {
  const h = healthOf(a);
  const was = h.detail?.[k] ?? [];
  const now = SAFE_DETAIL[k].o.filter((o) => (o === t ? !was.includes(t) : was.includes(o)));
  const { [k]: _, ...rest } = h.detail ?? {};
  return { ...a, health: withDetail(h, now.length ? { ...rest, [k]: now } : rest) };
}
/** 지금도 쓰는지 — '쓰고 있어요'면 마지막 달은 지운다 */
export function setDietUse(a: CheckAnswers, use: "using" | "stopped"): CheckAnswers {
  const h = healthOf(a);
  const { dietLast, ...rest } = h.detail ?? {};
  return { ...a, health: withDetail(h, { ...rest, dietUse: use, ...(use === "stopped" && dietLast != null ? { dietLast } : {}) }) };
}
export const setDietLast = (a: CheckAnswers, month: number): CheckAnswers => {
  const h = healthOf(a);
  return { ...a, health: withDetail(h, { ...h.detail, dietLast: month }) };
};
/** [모두 아니요] — 아직 안 답한 줄만 '아니요'로 */
export function setAllNo(c: LifeCtx): CheckAnswers {
  let a = c.answers;
  for (const q of safetyList(c)) if (safetyVal({ ...c, answers: a }, q.k) == null) a = setSafety(a, q.k, 0);
  return a;
}
export function safetyCheck(c: LifeCtx): string | null {
  const left = safetyList(c).filter((q) => safetyVal(c, q.k) == null).length;
  return left ? `${left}개 문항이 남았어요 · 모르면 ‘모름’` : null;
}

/** 한약사 PC가 읽는 건강 · 안전 답: 질환 · 갑상선 종류 · 이 나이에 보이는 안전 문항의 답 (앞 답 포함) */
export function healthEff(c: LifeCtx): CheckHealth {
  const h = healthOf(c.answers);
  const safety: Record<string, number> = {};
  for (const q of safetyList(c)) {
    const v = safetyVal(c, q.k);
    if (v != null) safety[q.k] = v;
  }
  let detail = h.detail;
  for (const k of Object.keys(SAFE_DETAIL)) if (safety[k] !== 1) detail = dropDetail(detail, k);
  return withDetail({ dx: h.dx, thy: h.thy, safety }, detail);
}
