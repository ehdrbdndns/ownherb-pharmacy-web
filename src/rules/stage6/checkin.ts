// 6단계 점검 규칙 (티켓 #143). 순수 함수 — 화면과 서버(가짜 구현)가 같이 쓴다.
// 근거 (원문 v13.37R): 지난 답 · 놓친 점검 :60663-60680 · 연락 필요 :60724
import type { CourseAnswer } from "../../api/stage6";
import { answeredChecks } from "./progress";

export type CheckInAnswer = Extract<CourseAnswer, { kind: "check-in" }>;
export type ConditionAnswer = Extract<CourseAnswer, { kind: "condition" }>;

export interface CheckInContext {
  /** 이 점검보다 앞서 답한 가장 가까운 점검 (문항의 '지난 3일째 8'). 없으면 상담 날 점수를 보인다 */
  last: { day: number; scores: number[] } | null;
  /** 답하지 않은 바로 앞 점검 날 — 이번에 함께 묻는다 */
  missed: number | null;
}

/** day째 점검을 열 때. checkDays는 서버 일정 그대로 — 원문처럼 없는 점검 날(1일째 · 14일째)을 묻지 않는다 (설계서 #137) */
export function checkInContext(day: number, checkDays: number[], answers: CourseAnswer[]): CheckInContext {
  const before = answeredChecks(answers).filter((c) => c.day < day);
  const last = before.at(-1);
  const prev = Math.max(...checkDays.filter((d) => d < day));
  return {
    last: last ? { day: last.day, scores: last.scores } : null,
    missed: Number.isFinite(prev) && !before.some((c) => c.day === prev) ? prev : null,
  };
}

/** 연락 필요 = 안전 확인에 '예'가 하나라도 있거나 전반 답이 '불편해졌어요' */
export const needsContact = ({ overall, safety }: Pick<CheckInAnswer, "overall" | "safety">): boolean => overall === "worse" || Object.values(safety).some(Boolean);
