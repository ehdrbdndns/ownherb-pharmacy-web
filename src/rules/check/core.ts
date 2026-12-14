// 핵심 18문항 · 불편 합계 · 복용 전 기준 (티켓 #114). consult-app/src/domain/checkCore.ts를 새 기준으로 복사 — 원본은 고치지 않는다.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html
//   문항 KQ :5844-5862 (질문 글 · A01은 점검에서 뺌) · 점수 식 :15352-15367 (며칠 0이면 0 · 아니면 (며칠 + 강도 4단계) ÷ 2 반올림)
//   몸 그림 → 18문항 :22154-22158 (고르지 않은 K = 0 · A01 비슷 2 · A02 보통 1 · W01 여성만)
// 새 체크 답의 며칠(days 1~4 = 1~2 · 3~4 · 5~6일 · 매일)은 원문 KF 칸 번호(0 없었어요 · 1~4)와 같다.
import type { CheckAnswers, CheckSex } from "../../api/check";
import type { CourseBaseline } from "../../api/types";
import { pickedIds } from "./order";
import { BOWEL, COLD_HOT, SYM_BY_ID } from "./symptoms";

export type CoreId = "K01" | "K02" | "K03" | "K04" | "K05" | "K06" | "K07" | "K08" | "K09" | "K10" | "K11" | "K12" | "K13" | "K14" | "K15" | "W01" | "A01" | "A02";

export interface CoreItem {
  id: CoreId;
  /** 짧은 이름 */
  t: string;
  /** 질문 (앞말 '지난 7일 동안, ' 같은 것은 화면이 붙인다) */
  q: string;
  /** 몸 그림 증상 id */
  sym: string;
  /** 불편 합계에 들어감 */
  sum: boolean;
  /** 어느 쪽 문항 (보기 dirOptions) — A01 · A02 */
  dirOptions?: string[];
  /** 여성만 */
  fem?: true;
}

export const CORE: CoreItem[] = [
  { id: "K01", t: "오후 기력", q: "오후가 되면 기운이 떨어졌나요?", sym: "6.0.0", sum: true },
  { id: "K02", t: "식후 더부룩", q: "식후에 속이 더부룩했나요?", sym: "2.3.0", sum: true },
  { id: "K03", t: "아침 얼굴 붓기", q: "아침에 얼굴이 부었나요?", sym: "0.7.0", sum: true },
  { id: "K04", t: "저녁 다리 붓기", q: "저녁에 다리가 부었나요?", sym: "5.0.0", sum: true },
  { id: "K05", t: "잠들기", q: "잠들기 어려웠나요?", sym: "6.1.0", sum: true },
  { id: "K06", t: "자다 깸", q: "자다가 자주 깼나요?", sym: "6.1.1", sum: true },
  { id: "K07", t: "가슴 답답", q: "가슴이 답답했나요?", sym: "2.0.0", sum: true },
  { id: "K08", t: "예민함", q: "쉽게 예민해졌나요?", sym: "6.6.0", sum: true },
  { id: "K09", t: "피부 건조", q: "피부가 건조해 불편했나요?", sym: "6.5.0", sum: true },
  { id: "K10", t: "입 마름", q: "입이 자주 말랐나요?", sym: "0.6.0", sum: true },
  { id: "K11", t: "머리카락 빠짐", q: "머리카락이 평소보다 많이 빠졌나요?", sym: "0.2.2", sum: true },
  { id: "K12", t: "어깨 · 목 뭉침", q: "어깨 · 목이 뭉쳐 불편했나요?", sym: "1.1.0", sum: true },
  { id: "K13", t: "허리 시큰", q: "허리가 시큰했나요?", sym: "4.0.0", sum: true },
  { id: "K14", t: "무릎 시큰", q: "무릎이 시큰했나요?", sym: "5.1.0", sum: true },
  { id: "K15", t: "대변 불편", q: "대변 때문에 불편했나요?", sym: "4.2.0", sum: true },
  { id: "W01", t: "생리통", q: "지난 생리 때 생리통이 어느 정도였나요?", sym: "4.4.0", sum: false, fem: true },
  {
    id: "A01",
    t: "추위 · 더위",
    q: "추위와 더위 중 무엇을 더 탔나요?",
    sym: "6.2.0",
    sum: false,
    dirOptions: ["추위 많이", "추위 조금", "비슷", "더위 조금", "더위 많이", "얼굴 · 상체는 덥고 손발 · 아랫배는 차요"],
  },
  { id: "A02", t: "대변 모양", q: "대변 모양은 어땠나요?", sym: "4.2.0", sum: false, dirOptions: ["무른 편", "보통", "단단한 편"] },
];
export const CORE_BY_ID = Object.fromEntries(CORE.map((c) => [c.id, c])) as Record<CoreId, CoreItem>;

/** 몸 그림을 끝냈는데 고르지 않은 A01 · A02 값 (비슷 · 보통) */
export const A01_NONE = 2;
export const A02_NONE = 1;

/** 강도 1~10 → 4단계 (1~2 → 1 · 3~5 → 2 · 6~7 → 3 · 8~10 → 4) */
export const sev4 = (s: number) => (s <= 2 ? 1 : s <= 5 ? 2 : s <= 7 ? 3 : 4);

/** 며칠(0 없었어요 ~ 4 매일) + 강도(1~10) → 문항 점수 0~4. 답이 덜 되면 null */
export function foldScore(days: number | undefined, sev: number | undefined): number | null {
  if (days == null) return null;
  if (days === 0) return 0;
  if (sev == null) return null;
  return Math.max(1, Math.round((days + sev4(sev)) / 2));
}

/** 불편 합계 = K01~K15 점수의 합. 값이 하나도 없으면 null */
export function coreSum(core: Record<string, number>): number | null {
  const v = CORE.filter((c) => c.sum)
    .map((c) => core[c.id])
    .filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
}

/** 보낸 상담 전 체크 답 → 복용 전 기준 (핵심 18문항 · 1순위 고민 · 성별 · 생년월일) */
export function baselineOf(a: CheckAnswers): CourseBaseline {
  // '불편한 곳 없어요'여도 분야 체크(#111)로 고른 증상(c6)은 picks에 남아 있다 → 그대로 센다
  const picks = a.body.picks;
  const core: Record<string, number> = {};
  for (const c of CORE) {
    if (c.dirOptions) continue;
    if (c.fem && a.sex !== "여") continue;
    const p = picks[c.sym];
    const v = p ? foldScore(p.days, p.sev) : 0;
    if (v != null) core[c.id] = v;
  }
  core.A01 = picks[COLD_HOT]?.dir ?? A01_NONE;
  core.A02 = picks[BOWEL]?.shape ?? A02_NONE;
  const pri = a.pri && pickedIds(a).includes(a.pri.id) ? { label: SYM_BY_ID[a.pri.id].t, value: a.pri.value } : null;
  return { core, priority: pri, sex: a.sex as CheckSex | null, birth: a.birth };
}
