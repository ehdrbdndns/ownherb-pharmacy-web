// 홈 규칙 (티켓 #139) — 기대값은 원문을 잰 상태(stage6-notes/home.md)의 글자 그대로
import { demoCustomer, variants } from "../../demo/stage6/fixtures";
import { answerTarget, homeSummary } from "./home";

const TODAY = "2026-09-24";
const { taking, checkToday, missed, noAnswer } = variants;

it.each([
  ["다 드신 뒤", demoCustomer, "다 드신 지 15일째", "다 드셨어요", "없어요", "다 드신 뒤 7일 점검 답", "이어 드실지 상담"],
  ["복용 5일째", taking, "오늘 5일째", "9일치", "9/26 · 7일째", "3일째 점검 답", "점검 뒤 경과 상담"],
  ["오늘이 점검 날 — 다음 점검은 오늘이 아니라 그다음", checkToday, "오늘 7일째", "7일치", "10/8 · 다 드신 뒤 7일", "3일째 점검 답", "점검 뒤 경과 상담"],
  ["놓친 점검이 있음", missed, "오늘 9일째", "5일치", "10/6 · 다 드신 뒤 7일", "3일째 점검 답", "점검 뒤 경과 상담"],
  ["아직 답 없음", noAnswer, "오늘 2일째", "12일치", "9/25 · 3일째", "상담 날 기준", "점검 뒤 경과 상담"],
] as const)("%s", (_, f, day, left, next, basis, visit) => {
  expect(homeSummary({ ...f, todayDate: TODAY })).toMatchObject({ day, left, next, basis, visit });
});

it("약의 마지막 날: 인사는 '오늘 14일째', 남은 약은 '다 드셨어요' (원문 그대로)", () => {
  expect(homeSummary({ ...demoCustomer, today: 14, todayDate: TODAY })).toMatchObject({ day: "오늘 14일째", left: "다 드셨어요" });
});

describe("[오늘 상태 답하기]가 여는 것", () => {
  it.each([
    ["오늘 점검", checkToday, { kind: "check-in", day: 7 }],
    ["놓친 점검", missed, { kind: "check-in", day: 7 }],
    ["답할 점검 없음 → 지금 컨디션", taking, { kind: "condition" }],
    ["모두 답함 → 지금 컨디션", demoCustomer, { kind: "condition" }],
    ["놓친 점검이 여럿이고 오늘도 점검 날 → 가장 이른 것", { ...noAnswer, today: 21 }, { kind: "check-in", day: 3 }],
  ] as const)("%s", (_, f, want) => expect(answerTarget({ ...f })).toEqual(want));

  it("다음 점검에서 함께 채운 놓친 점검은 다시 묻지 않는다", () => {
    const answers = [{ kind: "check-in" as const, day: 7, scores: [7, 1], overall: "better" as const, safety: {}, missed: { day: 3, scores: [8, 2] } }];
    expect(answerTarget({ ...checkToday, answers })).toEqual({ kind: "condition" });
  });
});
