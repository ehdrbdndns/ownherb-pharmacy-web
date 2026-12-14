// 핵심 18문항 · 불편 합계 · 복용 전 기준 (티켓 #114) · 증상 답에서 저절로 채움 coreOf (티켓 #110). consult-app/src/domain/checkCore.ts를 새 기준으로 복사 — 원본은 고치지 않는다.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html
//   문항 KQ :5844-5862 (질문 글 · A01은 점검에서 뺌) · 점수 식 :15352-15367 (며칠 0이면 0 · 아니면 (며칠 + 강도 4단계) ÷ 2 반올림)
//   몸 그림 → 18문항 :22154-22158 (고르지 않은 K = 0 · A01 비슷 2 · A02 보통 1 · W01 여성만)
// 새 체크 답의 며칠(days 1~4 = 1~2 · 3~4 · 5~6일 · 매일)은 원문 KF 칸 번호(0 없었어요 · 1~4)와 같다.
import type { CheckAnswers, CheckBody, CheckSex } from "../../api/check";
import type { CourseBaseline } from "../../api/types";
import { ageOf } from "./basic";
import { pickedIds } from "./order";
import { BOWEL, COLD_HOT, SYM_BY_ID } from "./symptoms";

export type CoreId = "K01" | "K02" | "K03" | "K04" | "K05" | "K06" | "K07" | "K08" | "K09" | "K10" | "K11" | "K12" | "K13" | "K14" | "K15" | "W01" | "A01" | "A02";

export interface CoreItem {
  id: CoreId;
  /** 짧은 이름 */
  name: string;
  /** 질문 (앞말 '지난 7일 동안, ' 같은 것은 화면이 붙인다) */
  question: string;
  /** 몸 그림 증상 id */
  symptomId: string;
  /** 불편 합계에 들어감 */
  sum: boolean;
  /** 어느 쪽 문항 (보기 dirOptions) — A01 · A02 */
  dirOptions?: string[];
  /** 여성만 */
  fem?: true;
}

export const CORE: CoreItem[] = [
  { id: "K01", name: "오후 기력", question: "오후가 되면 기운이 떨어졌나요?", symptomId: "6.0.0", sum: true },
  { id: "K02", name: "식후 더부룩", question: "식후에 속이 더부룩했나요?", symptomId: "2.3.0", sum: true },
  { id: "K03", name: "아침 얼굴 붓기", question: "아침에 얼굴이 부었나요?", symptomId: "0.7.0", sum: true },
  { id: "K04", name: "저녁 다리 붓기", question: "저녁에 다리가 부었나요?", symptomId: "5.0.0", sum: true },
  { id: "K05", name: "잠들기", question: "잠들기 어려웠나요?", symptomId: "6.1.0", sum: true },
  { id: "K06", name: "자다 깸", question: "자다가 자주 깼나요?", symptomId: "6.1.1", sum: true },
  { id: "K07", name: "가슴 답답", question: "가슴이 답답했나요?", symptomId: "2.0.0", sum: true },
  { id: "K08", name: "예민함", question: "쉽게 예민해졌나요?", symptomId: "6.6.0", sum: true },
  { id: "K09", name: "피부 건조", question: "피부가 건조해 불편했나요?", symptomId: "6.5.0", sum: true },
  { id: "K10", name: "입 마름", question: "입이 자주 말랐나요?", symptomId: "0.6.0", sum: true },
  { id: "K11", name: "머리카락 빠짐", question: "머리카락이 평소보다 많이 빠졌나요?", symptomId: "0.2.2", sum: true },
  { id: "K12", name: "어깨 · 목 뭉침", question: "어깨 · 목이 뭉쳐 불편했나요?", symptomId: "1.1.0", sum: true },
  { id: "K13", name: "허리 시큰", question: "허리가 시큰했나요?", symptomId: "4.0.0", sum: true },
  { id: "K14", name: "무릎 시큰", question: "무릎이 시큰했나요?", symptomId: "5.1.0", sum: true },
  { id: "K15", name: "대변 불편", question: "대변 때문에 불편했나요?", symptomId: "4.2.0", sum: true },
  { id: "W01", name: "생리통", question: "지난 생리 때 생리통이 어느 정도였나요?", symptomId: "4.4.0", sum: false, fem: true },
  {
    id: "A01",
    name: "추위 · 더위",
    question: "추위와 더위 중 무엇을 더 탔나요?",
    symptomId: "6.2.0",
    sum: false,
    dirOptions: ["추위 많이", "추위 조금", "비슷", "더위 조금", "더위 많이", "얼굴 · 상체는 덥고 손발 · 아랫배는 차요"],
  },
  { id: "A02", name: "대변 모양", question: "대변 모양은 어땠나요?", symptomId: "4.2.0", sum: false, dirOptions: ["무른 편", "보통", "단단한 편"] },
];
export const CORE_BY_ID = Object.fromEntries(CORE.map((c) => [c.id, c])) as Record<CoreId, CoreItem>;

/** 몸 그림을 끝냈는데 고르지 않은 A01 · A02 값 (비슷 · 보통) */
export const A01_NONE = 2;
export const A02_NONE = 1;

/** 강도 1~10 → 4단계 (1~2 → 1 · 3~5 → 2 · 6~7 → 3 · 8~10 → 4) */
export const intensity4 = (intensity: number) => (intensity <= 2 ? 1 : intensity <= 5 ? 2 : intensity <= 7 ? 3 : 4);

/** 며칠(0 없었어요 ~ 4 매일) + 강도(1~10) → 문항 점수 0~4. 답이 덜 되면 null */
export function foldScore(days: number | undefined, intensity: number | undefined): number | null {
  if (days == null) return null;
  if (days === 0) return 0;
  if (intensity == null) return null;
  return Math.max(1, Math.round((days + intensity4(intensity)) / 2));
}

/** 불편 합계 = K01~K15 점수의 합. 값이 하나도 없으면 null */
export function coreSum(core: Record<string, number>): number | null {
  const v = CORE.filter((c) => c.sum)
    .map((c) => core[c.id])
    .filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
}

/**
 * 생리통(W01) 문항을 받는 가장 어린 나이. 원문 문항 목록 ikList `age(k) >= 12` (N:15368) · 점검 표 (N:6446).
 * (원문 N:1855 '여 8세 미만 빈 생리 · 임신 칸 지움'은 분야 칸 이야기라 문항 나이 근거가 아니다)
 */
export const W01_MIN_AGE = 12;

/** 생리통 문항을 묻나 — 여성 만 12세 이상. 나이를 모르면 성별만 본다 */
export const asksW01 = (sex: CheckSex | null, age: number | null | undefined) => sex === "여" && (age == null || age >= W01_MIN_AGE);

const inRange = (v: number | undefined, lo: number, hi: number): v is number => v != null && Number.isInteger(v) && v >= lo && v <= hi;

export interface CoreInput {
  body: CheckBody;
  sex: CheckSex | null;
  /** 만 나이 (모르면 null — 생리통 나이 조건을 걸지 않는다) */
  age?: number | null;
}
export interface CoreResult {
  scores: Partial<Record<CoreId, number>>;
  /** K01~K15 합 (0~60). 값이 하나도 없으면 null */
  sum: number | null;
}

/**
 * 증상 답 → 핵심 18문항 점수 (티켓 #110). 값이 없는 문항은 키가 없다.
 * - 고른 증상의 답(며칠 1~4 · 강도 1~10)이 다 되면 접는 식 · 덜 되면 없음
 * - done(몸 그림을 끝냄)이면 고르지 않은 K · W01은 0, A01은 2(비슷함), A02는 1(보통). 기본은 끝낸 것으로 본다(보낼 때)
 * - W01은 여성(만 12세 이상, W01_MIN_AGE)만 · A01은 방향만 · A02는 '대변 불편'의 모양
 * - '불편한 곳 없어요'여도 분야 체크(#111)로 고른 증상(fromGoalCheck)은 picks에 남아 있으므로 picks를 그대로 본다 (#114와 같은 기준)
 */
export function coreOf(input: CoreInput, opts: { done?: boolean } = {}): CoreResult {
  const done = opts.done ?? true;
  const picks = input.body.picks;
  const scores: Partial<Record<CoreId, number>> = {};
  for (const c of CORE) {
    if (c.dirOptions) continue;
    if (c.fem && !asksW01(input.sex, input.age)) continue;
    const a = picks[c.symptomId];
    if (a) {
      if (inRange(a.days, 1, 4) && inRange(a.intensity, 1, 10)) scores[c.id] = foldScore(a.days, a.intensity) ?? undefined;
    } else if (done) scores[c.id] = 0;
  }
  const a01 = picks[COLD_HOT];
  const a02 = picks[BOWEL];
  if (a01) {
    if (inRange(a01.direction, 0, 5)) scores.A01 = a01.direction;
  } else if (done) scores.A01 = A01_NONE;
  if (a02) {
    if (inRange(a02.shape, 0, 2)) scores.A02 = a02.shape;
  } else if (done) scores.A02 = A02_NONE;
  return { scores, sum: coreSum(scores as Record<string, number>) };
}

/**
 * 보낸 상담 전 체크 답 → 복용 전 기준 (핵심 18문항 · 1순위 고민 · 성별 · 생년월일).
 * 점수는 체크 쪽 계산 coreOf 하나로 낸다 — 체크를 보낼 때 서버(가짜 구현)가 담는 값과 같다. today = 체크를 보낸 한국 날짜(나이 계산)
 */
export function baselineOf(a: CheckAnswers, today: string): CourseBaseline {
  const core = coreOf({ body: a.body, sex: a.sex, age: ageOf(a.birth, today) }).scores as Record<string, number>;
  const priority = a.priority && pickedIds(a).includes(a.priority.id) ? { label: SYM_BY_ID[a.priority.id].t, value: a.priority.value } : null;
  return { core, priority, sex: a.sex as CheckSex | null, birth: a.birth };
}
