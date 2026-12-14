// 핵심 18문항 · 불편 합계 (티켓 #110) — 몸 그림 증상 답에서 저절로 채운다. 화면과 무관한 순수 함수. 보낼 때 가짜 구현(서버)이 계산해 붙인다.
// consult-app/src/domain/checkCore.ts를 복사해 새 답 모양(며칠 days 1~4 · 강도 sev 1~10)으로 고침 — 원본은 고치지 않는다.
// 근거(새 기준 N:): 접는 식 KFS74.comp = 며칠 f와 강도 4단계 s4의 평균 반올림 N:15363 · N:15367, 18문항 값 맞추기 sync N:22154-22159,
//                  불편 15문항 합계 0~60 N:1854, 몸 그림 끝냈는데 안 고른 A01 = 2(비슷함) · A02 = 1(보통) N:15362 · N:22158-22159.
// 며칠: 원문 f는 0 없었어요 · 1~2일 · 3~4일 · 5~6일 · 매일 = 0~4 (N:22089). 새 몸 그림은 '고른 증상'만 묻고 1~4만 저장하므로(N:1854 · N:32822) days를 그대로 f로 쓴다.
import type { CheckBody, CheckSex } from "../../api/check";

export type KId = "K01" | "K02" | "K03" | "K04" | "K05" | "K06" | "K07" | "K08" | "K09" | "K10" | "K11" | "K12" | "K13" | "K14" | "K15" | "W01" | "A01" | "A02";
/** sym = 몸 그림 증상 id · sum = 불편 합계에 들어가나 */
export interface Kq {
  id: KId;
  t: string;
  sym: string;
  sum: boolean;
}

export const KQ: Kq[] = [
  { id: "K01", t: "오후 기력", sym: "6.0.0", sum: true },
  { id: "K02", t: "식후 더부룩", sym: "2.3.0", sum: true },
  { id: "K03", t: "아침 얼굴 붓기", sym: "0.7.0", sum: true },
  { id: "K04", t: "저녁 다리 붓기", sym: "5.0.0", sum: true },
  { id: "K05", t: "잠들기", sym: "6.1.0", sum: true },
  { id: "K06", t: "자다 깸", sym: "6.1.1", sum: true },
  { id: "K07", t: "가슴 답답", sym: "2.0.0", sum: true },
  { id: "K08", t: "예민함", sym: "6.6.0", sum: true },
  { id: "K09", t: "피부 건조", sym: "6.5.0", sum: true },
  { id: "K10", t: "입 마름", sym: "0.6.0", sum: true },
  { id: "K11", t: "머리카락 빠짐", sym: "0.2.2", sum: true },
  { id: "K12", t: "어깨 · 목 뭉침", sym: "1.1.0", sum: true },
  { id: "K13", t: "허리 시큰", sym: "4.0.0", sum: true },
  { id: "K14", t: "무릎 시큰", sym: "5.1.0", sum: true },
  { id: "K15", t: "대변 불편", sym: "4.2.0", sum: true },
  { id: "W01", t: "생리통", sym: "4.4.0", sum: false }, // 여성만
  { id: "A01", t: "추위 · 더위", sym: "6.2.0", sum: false }, // '어느 쪽' 방향(dir 0~5)만 쓴다
  { id: "A02", t: "대변 모양", sym: "4.2.0", sum: false }, // '대변 불편'의 모양(shape 0~2)
];

/** 몸 그림을 끝냈는데 고르지 않은 A01 · A02의 값 (비슷함 · 보통) */
export const A01_NONE = 2;
export const A02_NONE = 1;
/** 생리통 문항을 받는 가장 어린 나이 (원문 '생리 여성 만 8세 이상' N:1855) */
export const W01_MIN_AGE = 8;

/** 강도 1~10 → 4단계 (1~2 → 1, 3~5 → 2, 6~7 → 3, 8~10 → 4) */
export const s4 = (s: number) => (s <= 2 ? 1 : s <= 5 ? 2 : s <= 7 ? 3 : 4);
/** 며칠(1~4) + 강도(1~10) → 문항 점수 1~4 */
export const fold = (days: number, sev: number) => Math.max(1, Math.round((days + s4(sev)) / 2));

const inRange = (v: number | undefined, lo: number, hi: number): v is number => v != null && Number.isInteger(v) && v >= lo && v <= hi;

export interface CoreInput {
  body: CheckBody;
  sex: CheckSex | null;
  /** 만 나이 (모르면 null — 생리통 나이 조건을 걸지 않는다) */
  age?: number | null;
}
export interface CoreResult {
  scores: Partial<Record<KId, number>>;
  /** K01~K15 합 (0~60). 값이 하나도 없으면 null */
  sum: number | null;
}

/**
 * 증상 답 → 핵심 18문항 점수. 값이 없는 문항은 키가 없다.
 * - 고른 증상의 답(며칠 · 강도)이 다 되면 접는 식 · 덜 되면 없음
 * - done(몸 그림을 끝냄)이면 고르지 않은 K · W01은 0, A01은 2(비슷함), A02는 1(보통). 기본은 끝낸 것으로 본다(보낼 때)
 * - W01은 여성(만 8세 이상)만 · A01은 방향만 · A02는 '대변 불편'의 모양
 */
export function coreOf(input: CoreInput, opts: { done?: boolean } = {}): CoreResult {
  const done = opts.done ?? true;
  const picks = input.body.none ? {} : input.body.picks;
  const scores: Partial<Record<KId, number>> = {};
  for (const q of KQ) {
    if (q.id === "A01" || q.id === "A02") continue;
    if (q.id === "W01" && !(input.sex === "여" && (input.age == null || input.age >= W01_MIN_AGE))) continue;
    const a = picks[q.sym];
    if (a) {
      if (inRange(a.days, 1, 4) && inRange(a.sev, 1, 10)) scores[q.id] = fold(a.days, a.sev);
    } else if (done) scores[q.id] = 0;
  }
  const a01 = picks["6.2.0"];
  const a02 = picks["4.2.0"];
  if (a01) {
    if (inRange(a01.dir, 0, 5)) scores.A01 = a01.dir;
  } else if (done) scores.A01 = A01_NONE;
  if (a02) {
    if (inRange(a02.shape, 0, 2)) scores.A02 = a02.shape;
  } else if (done) scores.A02 = A02_NONE;
  return { scores, sum: coreSum(scores) };
}

/** 불편 합계 = K01~K15 점수의 합 (W01 · A01 · A02 제외). 값이 하나도 없으면 null */
export function coreSum(scores: Partial<Record<KId, number>>): number | null {
  const v = KQ.filter((q) => q.sum)
    .map((q) => scores[q.id])
    .filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
}
