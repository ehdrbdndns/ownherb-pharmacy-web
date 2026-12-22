// 6단계 경과 규칙 (티켓 #138). 기대 값은 원문 화면에서 잰 것(stage6-notes/svg/progress-*-graph-*.svg · progress.md)
import type { CourseAnswer, ReportDiscomfort } from "../../api/stage6";
import { answeredChecks, checkDayLabel, currentScores, progressMap } from "./progress";

const D: ReportDiscomfort[] = [
  { name: "아침 얼굴 붓기", pre: 9, consult: 9, bodyId: "0.7.0" },
  { name: "식후 더부룩", pre: null, consult: 3, bodyId: "2.3.0" },
];
const check = (day: number, scores: number[], overall: "better" | "same" | "worse" = "same", missed?: { day: number; scores: number[] }): CourseAnswer => ({ kind: "check-in", day, scores, overall, safety: { new: false, dia: false, med: false }, ...(missed ? { missed } : {}) });
const map = (answers: CourseAnswer[], today: number) => progressMap({ discomforts: D, answers, checkDays: [3, 7, 21], supplyDays: 14, today });

it("다 답한 손님: 상담 전 · 상담 날 · 3일째 · 7일째 · 뒤 7일, 줄마다 값 다섯", () => {
  const m = map([check(3, [8, 2]), check(7, [7, 1], "better"), check(21, [6, 0], "better")], 29);
  expect(m.columns.map((c) => c.label)).toEqual(["상담 전", "상담 날", "3일째", "7일째", "뒤 7일"]);
  expect(m.columns.map((c) => c.kind)).toEqual(["pre", "consult", "answered", "answered", "answered"]);
  expect(m.columns.map((c) => c.overall)).toEqual([undefined, undefined, "same", "better", "better"]);
  expect(m.rows).toEqual([
    { name: "아침 얼굴 붓기", values: [9, 9, 8, 7, 6] },
    { name: "식후 더부룩", values: [null, 3, 2, 1, 0] },
  ]);
});

it("안 답한 점검: 지났거나 오늘이면 놓침, 내일부터 올 첫 것은 다음, 나머지는 아직 (원문 :60805 · :60809-60810)", () => {
  const kinds = (a: CourseAnswer[], today: number) => map(a, today).columns.slice(2).map((c) => c.kind);
  expect(kinds([], 2)).toEqual(["next", "future", "future"]);
  expect(kinds([check(3, [8, 2])], 6)).toEqual(["answered", "next", "future"]);
  expect(kinds([check(3, [8, 2])], 7)).toEqual(["answered", "missed", "next"]);
  expect(kinds([], 3)).toEqual(["missed", "next", "future"]);
  expect(kinds([check(3, [8, 2]), check(7, [7, 1])], 21)).toEqual(["answered", "answered", "missed"]);
  expect(kinds([check(3, [8, 2])], 9)).toEqual(["answered", "missed", "next"]);
  expect(kinds([check(3, [8, 2])], 30)).toEqual(["answered", "missed", "missed"]);
});

it("놓친 점검을 나중에 채우면 답함 — 전반 답은 '비슷해요'로 보인다", () => {
  const a = [check(7, [7, 1], "better", { day: 3, scores: [8, 2] })];
  expect(answeredChecks(a)).toEqual([
    { day: 3, scores: [8, 2], overall: "same" },
    { day: 7, scores: [7, 1], overall: "better" },
  ]);
  expect(map(a, 8).rows[0].values).toEqual([9, 9, 8, 7, null]);
});

// 사용자 결정(2026-12-22) 9-1: 원문대로 지금 컨디션 답은 점 그래프에 넣지 않는다 — 지금 점수에만 쓴다
it("지금 컨디션 답은 그래프에 없고, 지금 점수는 그 값이 된다", () => {
  const a: CourseAnswer[] = [check(3, [8, 2]), { kind: "condition", scores: [5, 1] }];
  expect(map(a, 5).columns).toHaveLength(5);
  expect(map(a, 5).rows[0].values).toEqual([9, 9, 8, null, null]);
  expect(currentScores(D, a)).toEqual([5, 1]);
  expect(currentScores(D, [check(3, [8, 2])])).toEqual([8, 2]);
  expect(currentScores(D, [])).toEqual([9, 3]);
});

it("점검 날 이름: 약이 있는 동안은 n일째, 끝난 뒤는 '다 드신 뒤 n일' (그래프는 '뒤 n일')", () => {
  expect(checkDayLabel(7, 14)).toBe("7일째");
  expect(checkDayLabel(21, 14)).toBe("다 드신 뒤 7일");
  expect(checkDayLabel(21, 14, true)).toBe("뒤 7일");
});
