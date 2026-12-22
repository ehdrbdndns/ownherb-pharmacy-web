// 6단계 경과 규칙 (티켓 #138) — 점검 답 모으기 · 지금 점수 · 점 그래프 칸. 순수 함수.
// 근거 (원문 v13.37R): 칸 · 다음 · 놓침 :60795-60810 · 그래프 :61815-61826 · 날 이름 :61814-61815
import type { CourseAnswer, Overall, ReportDiscomfort } from "../../api/stage6";

export interface AnsweredCheck {
  day: number;
  scores: number[];
  overall: Overall;
}

/** 답한 점검들 (날 순서). 나중에 채운 놓친 점검은 전반 답이 없어 원문처럼 '비슷해요'로 보인다. 지금 컨디션은 점검이 아니다 */
export function answeredChecks(answers: CourseAnswer[]): AnsweredCheck[] {
  const out = new Map<number, AnsweredCheck>();
  for (const a of answers) {
    if (a.kind !== "check-in") continue;
    if (a.missed) out.set(a.missed.day, { ...a.missed, overall: "same" });
    out.set(a.day, { day: a.day, scores: a.scores, overall: a.overall });
  }
  return [...out.values()].sort((x, y) => x.day - y.day);
}

/** 불편마다 지금 점수 = 마지막 값 (지금 컨디션 포함), 없으면 상담 날 점수. answers는 보낸 순서 */
export function currentScores(discomforts: ReportDiscomfort[], answers: CourseAnswer[]): number[] {
  const last = answers.at(-1);
  return discomforts.map((d, i) => last?.scores[i] ?? d.consult);
}

/** 점검 날 이름. short = 그래프 칸 */
export const checkDayLabel = (day: number, supplyDays: number, short = false) => (day > supplyDays ? `${short ? "" : "다 드신 "}뒤 ${day - supplyDays}일` : `${day}일째`);

export type MapColumnKind = "pre" | "consult" | "answered" | "next" | "missed" | "future";
export interface ProgressMapData {
  columns: { kind: MapColumnKind; label: string; overall?: Overall }[];
  /** 불편마다 칸 수만큼 값 (없으면 null) */
  rows: { name: string; values: (number | null)[] }[];
}

/** 점 그래프 칸과 값. 오늘인데 아직 안 답한 점검도 지난 것(놓침)으로 치고, 다음은 내일부터 센다 (원문 :60805 past = n <= el). 사용자 결정(2026-12-22): 지금 컨디션 답은 넣지 않는다 (원문대로) */
export function progressMap({ discomforts, answers, checkDays, supplyDays, today }: { discomforts: ReportDiscomfort[]; answers: CourseAnswer[]; checkDays: number[]; supplyDays: number; today: number }): ProgressMapData {
  const byDay = new Map(answeredChecks(answers).map((c) => [c.day, c]));
  const next = checkDays.find((d) => !byDay.has(d) && d > today);
  return {
    columns: [
      { kind: "pre", label: "상담 전" },
      { kind: "consult", label: "상담 날" },
      ...checkDays.map((day) => {
        const a = byDay.get(day);
        const kind: MapColumnKind = a ? "answered" : day === next ? "next" : day <= today ? "missed" : "future";
        return { kind, label: checkDayLabel(day, supplyDays, true), ...(a ? { overall: a.overall } : {}) };
      }),
    ],
    rows: discomforts.map((d, i) => ({ name: d.name, values: [d.pre, d.consult, ...checkDays.map((day) => byDay.get(day)?.scores[i] ?? null)] })),
  };
}
