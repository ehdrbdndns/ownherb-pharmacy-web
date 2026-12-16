// 점검 · 지금 컨디션 규칙 (티켓 #114): 무엇을 어떤 순서로 묻나 · 다 답했나 · 점검 날 · 비교 기준 · 경과 리포트 보류.
// 원문: raw/assignment/v3/ownherb-pharmacy-v13.15R.html — 점검 문항 :6066-6075 · :14564 (모든 단계 take · side · need) · :14809 (body · pri · gic)
//       · :14817 (묽은 변) · :56229-56236 (다 드신 뒤 take 빼기 · 앞말) · :14555 (임신 질문 · 새 기준 15~55 :56238-56241) · 지금 컨디션 :47660-47675
import type { CheckInAnswers, CheckInRecord, CourseAlert } from "../../api/checkin";
import type { Course, CourseBaseline } from "../../api/types";
import { allNone, canNext, checkInScreens, cleanAnswers, daysChoices, daysQuestion, factsFor, firstMissing, referenceFor, nextCheckInDate, openCheckIn, reportGate, scoreCore, spanFor, topicJosa, type CheckInFacts } from "./checkin";

const empty = (): CheckInAnswers => ({ side: [], core: {} });
const facts = (over: Partial<CheckInFacts> = {}): CheckInFacts => ({ kind: "check-in", stage: "첫 반응", sex: "여", age: 30, priorityLabel: "잠들기 어려움", ...over });
const steps = (f: CheckInFacts, a = empty()) => checkInScreens(f, a).map((s) => (s.arg ? `${s.step}:${s.arg}` : s.step));

describe("점검 문항 순서", () => {
  it("첫 반응 (여성 30세): 챙겨 드심 · 새 증상 · 핵심 17 · 1순위 고민 · 전반 변화 · 묽은 변 · 새 약 · 임신 · 수술", () => {
    expect(steps(facts())).toEqual([
      "take",
      "side",
      ...["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15", "W01", "A02"].map((k) => `core:${k}`),
      "priority",
      "overall",
      "loose",
      "newMed",
      "pregnant",
      "surgery",
    ]);
  });

  it("추위 · 더위(A01)는 점검에서 묻지 않는다", () => {
    expect(steps(facts())).not.toContain("core:A01");
  });

  it("남성은 생리통 · 임신 질문이 없다", () => {
    const s = steps(facts({ sex: "남" }));
    expect(s).not.toContain("core:W01");
    expect(s).not.toContain("pregnant");
  });

  it("임신 질문은 여성 15~55세만", () => {
    expect(steps(facts({ age: 14 }))).not.toContain("pregnant");
    expect(steps(facts({ age: 15 }))).toContain("pregnant");
    expect(steps(facts({ age: 55 }))).toContain("pregnant");
    expect(steps(facts({ age: 56 }))).not.toContain("pregnant");
  });

  it("체크 답이 없어 성별 · 나이를 모르면 생리통 · 임신 질문은 묻지 않는다", () => {
    const s = steps(facts({ sex: null, age: null }));
    expect(s).not.toContain("core:W01");
    expect(s).not.toContain("pregnant");
  });

  it("새 증상 '있어요'면 증상 고르기 화면이 바로 뒤에 끼어든다", () => {
    const s = steps(facts(), { ...empty(), sideAny: true });
    expect(s.slice(1, 3)).toEqual(["side", "side-pick"]);
  });

  it("다 드실 즈음에는 만족 별을 묻는다", () => {
    const s = steps(facts({ stage: "다 드실 즈음" }));
    expect(s.indexOf("star")).toBe(s.indexOf("overall") + 1);
  });

  it("다 드신 뒤에는 '얼마나 챙겨 드셨나요'를 묻지 않는다", () => {
    expect(steps(facts({ stage: "다 드신 뒤" }))[0]).toBe("side");
  });

  it("앞말: 첫 반응 '복용을 시작한 뒤로' · 중간 '지난 점검 이후' · 다 드신 뒤 '약을 다 드신 뒤 1주일 동안'", () => {
    const k5 = (f: CheckInFacts) => checkInScreens(f, empty()).find((s) => s.arg === "K05")!.title;
    expect(k5(facts())).toBe("복용을 시작한 뒤로, 잠들기 어려웠나요?");
    expect(k5(facts({ stage: "중간 점검" }))).toBe("지난 점검 이후, 잠들기 어려웠나요?");
    expect(k5(facts({ stage: "다 드신 뒤" }))).toBe("약을 다 드신 뒤 1주일 동안, 잠들기 어려웠나요?");
    expect(k5(facts({ kind: "condition", stage: undefined }))).toBe("지난 7일 동안, 잠들기 어려웠나요?");
  });

  it("1순위 고민 질문은 그 고민 이름으로, 체크 답이 없으면 '가장 불편한 것'", () => {
    const pri = (f: CheckInFacts) => checkInScreens(f, empty()).find((s) => s.step === "priority")!.title;
    expect(pri(facts())).toBe("복용을 시작한 뒤로, '잠들기 어려움'은 어느 정도였나요?");
    expect(pri(facts({ priorityLabel: null }))).toBe("복용을 시작한 뒤로, '가장 불편한 것'은 어느 정도였나요?");
    expect(pri(facts({ priorityLabel: "소화" }))).toBe("복용을 시작한 뒤로, '소화'는 어느 정도였나요?");
  });

  it("주제 조사는 받침으로 고른다 — 한글이 아니면 '은(는)' (#124 C6)", () => {
    expect(topicJosa("오후 기력")).toBe("은");
    expect(topicJosa("두통 · 어지럼")).toBe("은");
    expect(topicJosa("소화")).toBe("는");
    expect(topicJosa("PMS")).toBe("은(는)");
  });
});

describe("지금 컨디션 문항", () => {
  const live = (over: Partial<CheckInFacts> = {}) => facts({ kind: "condition", stage: undefined, ...over });
  it("핵심 18문항(여성) · 맛 · 복용 편의 = 20", () => {
    const s = steps(live());
    expect(s).toHaveLength(20);
    expect(s).toContain("core:A01");
    expect(s.slice(-2)).toEqual(["taste", "ease"]);
    expect(s).not.toContain("side");
    expect(s).not.toContain("priority");
  });
  it("남성은 19", () => {
    expect(steps(live({ sex: "남" }))).toHaveLength(19);
  });
  it("'전부 없었어요'는 K · 생리통을 모두 '없었어요'로 채우고 어느 쪽 문항은 남긴다", () => {
    const a = allNone(empty(), live());
    expect(a.core.K01).toEqual({ days: 0 });
    expect(a.core.K15).toEqual({ days: 0 });
    expect(a.core.W01).toEqual({ days: 0 });
    expect(a.core.A01).toBeUndefined();
    expect(firstMissing(live(), a)).toBe("core:A01");
  });
});

describe("다음으로 넘어가기", () => {
  const f = facts();
  const scr = (id: string, a: CheckInAnswers) => checkInScreens(f, a).find((s) => s.id === id)!;
  it("K 문항은 며칠을 고르고, 있었다면 얼마나까지", () => {
    expect(canNext(scr("core:K05", empty()), empty())).toBe(false);
    expect(canNext(scr("core:K05", empty()), { ...empty(), core: { K05: { days: 0 } } })).toBe(true);
    expect(canNext(scr("core:K05", empty()), { ...empty(), core: { K05: { days: 2 } } })).toBe(false);
    expect(canNext(scr("core:K05", empty()), { ...empty(), core: { K05: { days: 2, intensity: 6 } } })).toBe(true);
  });
  it("생리통은 해당하지 않으면 그대로 넘어간다", () => {
    expect(canNext(scr("core:W01", empty()), empty())).toBe(true);
  });
  it("새 증상 '있어요'면 하나 이상 골라야 한다", () => {
    const a = { ...empty(), sideAny: true };
    expect(canNext(scr("side-pick", a), a)).toBe(false);
    expect(canNext(scr("side-pick", a), { ...a, side: ["기타"] })).toBe(true);
  });
  it("다 답하지 않으면 덜 된 첫 화면을 알려 준다", () => {
    expect(firstMissing(f, empty())).toBe("take");
  });
});

describe("보낼 답 정리", () => {
  it("묻지 않은 칸 · '없어요' 뒤 고른 증상 · '없었어요' 뒤 강도는 버린다", () => {
    const a = cleanAnswers(facts({ sex: "남" }), {
      ...empty(),
      sideAny: false,
      side: ["검은 변"],
      pregnant: true,
      taste: 3,
      core: { K05: { days: 0, intensity: 8 }, W01: { days: 2, intensity: 5 }, A02: { direction: 1 } },
    });
    expect(a.side).toEqual([]);
    expect(a.pregnant).toBeUndefined();
    expect(a.taste).toBeUndefined();
    expect(a.core).toEqual({ K05: { days: 0 }, A02: { direction: 1 } });
  });
});

describe("핵심 문항 점수", () => {
  it("며칠 · 얼마나 → 0~4, 어느 쪽 문항은 고른 값", () => {
    expect(scoreCore({ ...empty(), core: { K05: { days: 4, intensity: 9 }, K01: { days: 0 }, K02: { days: 2 }, A02: { direction: 0 } } })).toEqual({ K05: 4, K01: 0, A02: 0 });
  });
});

const rec = (over: Partial<CheckInRecord>): CheckInRecord => ({
  id: "r",
  kind: "check-in",
  day: 3,
  at: "2026-12-10T11:00:00.000Z",
  answers: empty(),
  core: {},
  sum: null,
  safety: null,
  reasons: [],
  ...over,
});
const baseline: CourseBaseline = { core: { K05: 1 }, priority: null, sex: "여", birth: "19900501" };

describe("2단계 악화 비교 기준", () => {
  const c3 = rec({ id: "c3", kind: "check-in", day: 3, core: { K05: 2 } });
  const l5 = rec({ id: "l5", kind: "condition", day: 5, core: { K05: 3 } });
  it("점검은 지난 점검과 비교한다 (원문 :6059 prev → 복용 전 기준)", () => {
    expect(referenceFor("check-in", baseline, [c3, l5])).toEqual({ K05: 2 });
  });
  it("첫 점검은 복용 전 기준과", () => {
    expect(referenceFor("check-in", baseline, [l5])).toEqual({ K05: 1 });
  });
  it("지금 컨디션은 복용 전 기준과 (원문 :6479)", () => {
    expect(referenceFor("condition", baseline, [c3, l5])).toEqual({ K05: 1 });
  });
  it("체크 답이 없으면 가장 최근 기록과, 기록도 없으면 기준 없음", () => {
    expect(referenceFor("check-in", null, [l5])).toEqual({ K05: 3 });
    expect(referenceFor("condition", null, [c3, l5])).toEqual({ K05: 3 });
    expect(referenceFor("condition", null, [])).toBeNull();
  });
});

const course = (over: Partial<Course> = {}): Course => ({
  id: "c",
  name: "김지수",
  form: "탕",
  days: 14,
  startDate: "2026-12-08",
  timing: "식후 30분",
  doses: [],
  checks: [
    { day: 3, date: "2026-12-10", stage: "첫 반응" },
    { day: 7, date: "2026-12-14", stage: "중간 점검" },
    { day: 21, date: "2026-12-28", stage: "다 드신 뒤" },
  ],
  baseline: null,
  ...over,
});

describe("열린 점검 (그날부터 다음 점검 날 전까지 · 다 드신 뒤는 다 드신 뒤 14일까지, 2026-12-14 결정 R1)", () => {
  it("점검 날이고 아직 답하지 않았으면 그 점검", () => {
    expect(openCheckIn(course(), [], "2026-12-14")).toMatchObject({ day: 7, stage: "중간 점검" });
  });
  it("점검 날이 지나도 다음 점검 날 전까지는 열려 있다", () => {
    expect(openCheckIn(course(), [], "2026-12-13")).toMatchObject({ day: 3 }); // 6일째
    expect(openCheckIn(course(), [], "2026-12-15")).toMatchObject({ day: 7 }); // 8일째
    expect(openCheckIn(course(), [], "2026-12-27")).toMatchObject({ day: 7 }); // 20일째 (다음 점검 21일째 전날)
  });
  it("다음 점검 날이 되면 앞 점검은 닫힌다", () => {
    expect(openCheckIn(course(), [], "2026-12-28")).toMatchObject({ day: 21, stage: "다 드신 뒤" });
  });
  it("첫 점검 날 전에는 없다", () => {
    expect(openCheckIn(course(), [], "2026-12-09")).toBeNull();
  });
  it("다 드신 뒤 점검은 다 드신 뒤 14일(복용 14일 + 14 = 28일째)까지만", () => {
    expect(openCheckIn(course(), [], "2027-01-04")).toMatchObject({ day: 21 }); // 28일째
    expect(openCheckIn(course(), [], "2027-01-05")).toBeNull(); // 29일째
  });
  it("이미 답했으면 없다 (앞 점검이 다시 열리지 않는다)", () => {
    expect(openCheckIn(course(), [rec({ day: 7 })], "2026-12-14")).toBeNull();
    expect(openCheckIn(course(), [rec({ day: 7 })], "2026-12-16")).toBeNull();
  });
  it("지금 컨디션 기록은 점검 답이 아니다", () => {
    expect(openCheckIn(course(), [rec({ day: 7, kind: "condition" })], "2026-12-14")).not.toBeNull();
  });
});

describe("다음 점검 날 (시연 페이지 '다음 점검 날로')", () => {
  it("오늘 뒤 가장 가까운 점검 날", () => {
    expect(nextCheckInDate(course(), "2026-12-08")).toEqual({ day: 3, date: "2026-12-10", stage: "첫 반응" });
    expect(nextCheckInDate(course(), "2026-12-14")).toEqual({ day: 21, date: "2026-12-28", stage: "다 드신 뒤" });
    expect(nextCheckInDate(course(), "2026-12-28")).toBeNull();
  });
});

const alert = (over: Partial<CourseAlert>): CourseAlert => ({
  id: "a1",
  recordId: "r",
  kind: "check-in",
  day: 3,
  safety: null,
  reasons: [{ kind: "side", text: "불편 신고: 기타" }],
  at: "2026-12-10T11:00:00.000Z",
  status: "연락 필요",
  ...over,
});

describe("경과 리포트 보류 (연락 완료 전에는 보내지 않는다)", () => {
  const after = rec({ id: "r21", day: 21, stage: "다 드신 뒤" });
  it("다 드신 뒤 점검 전에는 아직", () => {
    expect(reportGate([rec({ day: 3 })], [])).toEqual({ state: "not-yet" });
  });
  it("다 드신 뒤 점검에 답했고 연락 필요 경보가 없으면 보낼 수 있다", () => {
    expect(reportGate([after], [alert({ status: "연락 완료", contactedAt: "2026-12-11T01:00:00.000Z" })])).toEqual({ state: "ready" });
  });
  it("연락 필요 경보가 하나라도 있으면 보류 (이전 점검의 경보여도)", () => {
    expect(reportGate([after], [alert({ id: "a1" }), alert({ id: "a2", status: "연락 완료" })])).toEqual({ state: "hold", alertIds: ["a1"] });
  });
  it("다 드신 뒤 점검 자체의 경보도 보류, 모두 연락 완료하면 보낼 수 있다 (#115)", () => {
    const own = alert({ id: "a9", recordId: "r21", day: 21, stage: "다 드신 뒤" });
    expect(reportGate([after], [own])).toEqual({ state: "hold", alertIds: ["a9"] });
    expect(reportGate([after], [{ ...own, status: "연락 완료", contactedAt: "2026-12-14T05:00:00.000Z" }])).toEqual({ state: "ready" });
  });
  it("지금 컨디션 기록은 다 드신 뒤 점검이 아니다 (#115)", () => {
    expect(reportGate([rec({ day: 21, kind: "condition" })], [])).toEqual({ state: "not-yet" });
  });
  it("지금 컨디션 경보도 연락 필요면 보류 (#115)", () => {
    expect(reportGate([after], [alert({ id: "c1", kind: "condition", day: 19 })])).toEqual({ state: "hold", alertIds: ["c1"] });
  });
});

describe("'며칠' 문항은 묻는 기간과 같게 (원문 LEGFU '지난 점검 이후(최근 7일 안)' :15391)", () => {
  const labels = (f: CheckInFacts) => daysChoices(f).map(([, t]) => t);

  it("묻는 기간: 3일째 첫 반응 3일 · 7일째 중간 점검 4일 · 다 드신 뒤 · 지금 컨디션 7일", () => {
    const c = course(); // 12-08 수령
    expect(spanFor(c, "check-in", "2026-12-10", "첫 반응", 3)).toBe(3);
    expect(spanFor(c, "check-in", "2026-12-14", "중간 점검", 7)).toBe(4);
    expect(spanFor(c, "check-in", "2026-12-28", "다 드신 뒤", 21)).toBe(7);
    expect(spanFor(c, "condition", "2026-12-10")).toBe(7);
    expect(spanFor(c, "check-in", "2026-12-12", "첫 반응", 3)).toBe(5); // 늦게 답하면 오늘까지
    expect(factsFor(c, "check-in", "2026-12-10", "첫 반응", 3).span).toBe(3);
  });

  it("보기: 기간 안에 있을 수 없는 칸은 뺀다 · '없었어요' · '매일'은 늘 있다 (값 0~4는 그대로)", () => {
    expect(labels(facts({ span: 3 }))).toEqual(["없었어요", "1~2일", "매일"]);
    expect(labels(facts({ span: 4 }))).toEqual(["없었어요", "1~2일", "3~4일", "매일"]);
    expect(labels(facts({ span: 7 }))).toEqual(["없었어요", "1~2일", "3~4일", "5~6일", "매일"]);
    expect(labels(facts({}))).toEqual(["없었어요", "1~2일", "3~4일", "5~6일", "매일"]);
    expect(daysChoices(facts({ span: 3 })).map(([v]) => v)).toEqual([0, 1, 4]);
  });

  it("질문: 첫 반응 '복용을 시작한 뒤로' · 중간 '지난 점검 이후(최근 7일 안)' · 다 드신 뒤 '다 드신 뒤 1주일' · 컨디션 '지난 7일'", () => {
    expect(daysQuestion(facts({ stage: "첫 반응" }))).toBe("복용을 시작한 뒤로 며칠 있었나요?");
    expect(daysQuestion(facts({ stage: "중간 점검" }))).toBe("지난 점검 이후(최근 7일 안) 며칠 있었나요?");
    expect(daysQuestion(facts({ stage: "다 드실 즈음" }))).toBe("지난 점검 이후(최근 7일 안) 며칠 있었나요?");
    expect(daysQuestion(facts({ stage: "다 드신 뒤" }))).toBe("다 드신 뒤 1주일 가운데 며칠 있었나요?");
    expect(daysQuestion(facts({ kind: "condition", stage: undefined }))).toBe("지난 7일 가운데 며칠 있었나요?");
  });
});
