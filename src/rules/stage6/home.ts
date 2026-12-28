// 6단계 홈 규칙 (티켓 #139) — 화면에 쓰는 글과 청록색 단추가 여는 것. 순수 함수.
// 근거 (원문 v13.37R): 다음 · 놓침 :60808-60809 · 문구 :61767 · :61771 · :61774 · 단추 :61775-61776 · 인사 :61777 · 날짜 글자 md :60794
import type { CourseAnswer, Overall } from "../../api/stage6";
import { addDays } from "../date";
import { answeredChecks, checkDayLabel } from "./progress";

export interface HomeCourse {
  answers: CourseAnswer[];
  /** 서버 일정 그대로 (이른 날부터) */
  checkDays: number[];
  supplyDays: number;
  /** 오늘이 몇 일째 (수령일 = 1일째) */
  today: number;
}

/** '2026-09-26' → '9/26' */
export const shortDate = (date: string) => date.slice(5).split("-").map(Number).join("/");

const unanswered = ({ answers, checkDays }: HomeCourse) => {
  const done = new Set(answeredChecks(answers).map((c) => c.day));
  return checkDays.filter((d) => !done.has(d));
};

/** 청록색 단추가 여는 것: 가장 이른 놓친 점검 → 오늘 점검 → 지금 컨디션 */
export function answerTarget(c: HomeCourse): { kind: "check-in"; day: number } | { kind: "condition" } {
  const day = unanswered(c).find((d) => d <= c.today);
  return day === undefined ? { kind: "condition" } : { kind: "check-in", day };
}

/** 약을 다 드셨나 — 마지막 날부터 (원문 m.el >= m.sup) */
export const supplyFinished = ({ today, supplyDays }: Pick<HomeCourse, "today" | "supplyDays">): boolean => today >= supplyDays;

export interface HomeSummary {
  /** 인사 뒤 '오늘 5일째' · '다 드신 지 15일째' */
  day: string;
  /** 남은 약. 다 드셨으면 null — 칸을 두지 않는다 (원문 v13.69R :62011) */
  left: string | null;
  /** 다음 점검 — 오늘 점검은 치지 않는다 (원문). 다 드셨고 남은 점검도 없으면 null */
  next: string | null;
  /** 내 현재 상태의 기준 */
  basis: string;
  /** 마지막으로 답한 점검. 지금 컨디션은 점수만 바꾸고 여기에는 들지 않는다 */
  last: { day: number; overall: Overall } | null;
  /** 다음 예약 칸 제목 */
  visit: string;
}

export function homeSummary(c: HomeCourse & { /** 'YYYY-MM-DD' */ todayDate: string }): HomeSummary {
  const { answers, supplyDays, today, todayDate } = c;
  const next = unanswered(c).find((d) => d > today);
  const finished = supplyFinished(c);
  const last = answeredChecks(answers).at(-1) ?? null;
  return {
    day: today > supplyDays ? `다 드신 지 ${today - supplyDays}일째` : `오늘 ${today}일째`,
    left: finished ? null : `${supplyDays - today}일치`,
    next: next === undefined ? (finished ? null : "없어요") : `${shortDate(addDays(todayDate, next - today))} · ${checkDayLabel(next, supplyDays)}`,
    basis: last ? `${checkDayLabel(last.day, supplyDays)} 점검 답` : "상담 날 기준",
    last,
    visit: next === undefined ? "이어 드실지 상담" : "점검 뒤 경과 상담",
  };
}
