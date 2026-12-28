// 점검 규칙 (티켓 #143) — 화면만으로 다 보기 어려운 갈래
import type { CourseAnswer } from "../../api/stage6";
import { checkInContext, needsContact } from "./checkin";

type CheckIn = Extract<CourseAnswer, { kind: "check-in" }>;
const answer = (day: number, scores: number[], more: Partial<CheckIn> = {}): CheckIn => ({ kind: "check-in", day, scores, overall: "same", onTime: "mostly", safety: { new: false, dia: false, med: false }, ...more });
const checkDays = [3, 7, 21];

describe("점검을 열 때 함께 보일 것", () => {
  it("첫 점검: 지난 답도 놓친 점검도 없다 (원문의 없는 점검 날 1일째는 묻지 않는다)", () => {
    expect(checkInContext(3, checkDays, [])).toEqual({ last: null, missed: null });
  });
  it("앞 점검에 답했으면 그 점수가 지난 답. 지금 컨디션은 지난 답이 아니다", () => {
    expect(checkInContext(7, checkDays, [answer(3, [8, 3]), { kind: "condition", scores: [1, 1] }])).toEqual({ last: { day: 3, scores: [8, 3] }, missed: null });
  });
  it("바로 앞 점검만 놓친 점검으로 묻고, 지난 답은 그보다 앞에서 찾는다", () => {
    expect(checkInContext(7, checkDays, [])).toEqual({ last: null, missed: 3 });
    expect(checkInContext(21, checkDays, [answer(3, [8, 3])])).toEqual({ last: { day: 3, scores: [8, 3] }, missed: 7 });
    expect(checkInContext(21, checkDays, [answer(7, [7, 2])])).toEqual({ last: { day: 7, scores: [7, 2] }, missed: null });
  });
  it("나중에 채운 놓친 점검도 답한 점검이다", () => {
    expect(checkInContext(7, checkDays, [answer(21, [5, 1], { missed: { day: 3, scores: [9, 3] } })])).toEqual({ last: { day: 3, scores: [9, 3] }, missed: null });
  });
});

describe("연락 필요", () => {
  it("안전 확인 '예' 하나 · '불편해졌어요'면 필요, 둘 다 아니면 아니다", () => {
    expect(needsContact(answer(7, [7, 2]))).toBe(false);
    expect(needsContact(answer(7, [7, 2], { overall: "better" }))).toBe(false);
    expect(needsContact(answer(7, [7, 2], { overall: "worse" }))).toBe(true);
    expect(needsContact(answer(7, [7, 2], { overall: "better", safety: { new: false, dia: false, med: true } }))).toBe(true);
    expect(needsContact(answer(7, [7, 2], { safety: { new: false, dia: false, med: false, pg: true } }))).toBe(true);
  });
});
