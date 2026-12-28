// 마지막 확인 점검판 규칙 (#135) — 원문 G-ik7 postReview :36453-36495 · 빈 칸 꾸밈 :53548-53573 · 불편한 곳 칸 :54330-54372 · 머리 다시 셈 :54376-54405
import { describe, expect, it } from "vitest";
import type { CheckAnswers } from "../../api/check";
import { newAnswers, factsOf } from "./order";
import { setAllNo, setDx } from "./life";
import { reviewBoard } from "./review";

const TODAY = "2026-12-14";
const f = (a: Partial<CheckAnswers>) => factsOf({ answers: { ...newAnswers(), birth: "19900612", sex: "여", height: 162, weight: 56, ...a }, consented: true, today: TODAY });
const healthNo = (a: CheckAnswers, sex: "여" | "남" = "여") => setAllNo({ answers: setDx(a, "없음"), age: 36, sex }).health;

describe("마지막 확인 점검판 칸", () => {
  it("분야 추가 질문 답은 '분야별 체크' 칸 뒤에 붙는다 (원문 QBANK 소화 '불편한 시점' · 사용자 결정 2026-12-18)", () => {
    const v = (a: Partial<CheckAnswers>) => Object.fromEntries(reviewBoard(f({ start: "goal", goal: "소화", ...a })).cells.map((c) => [c.label, c.text]))["분야별 체크"];
    expect(v({})).toBe("해당 없음");
    expect(v({ goalQ: { digestWhen: 1 } })).toBe("해당 없음 · 불편한 시점: 식후 바로");
    // 다른 분야로 바꾸면 그 분야의 질문이 아니므로 읽지 않는다
    expect(v({ goal: "수면", goalQ: { digestWhen: 1 } })).toBe("해당 없음");
  });

  it("고민 분야로 시작: 대상 · 기본정보 · 관심 분야 · 분야별 체크 · 식사·소변 · 수면·운동 · 복용·안전 · 임신·수유 · 진단받은 질환 · 음주·흡연·카페인 · 가장 불편한 것 · 최근 바뀐 것 · 자세히 여쭤볼 증상 (13칸)", () => {
    const base: CheckAnswers = { ...newAnswers(), birth: "19900612", sex: "여", height: 162, weight: 56 };
    const a: Partial<CheckAnswers> = {
      start: "goal",
      goal: "소화",
      body: { none: true, regions: [], picks: { "2.3.0": { fromGoalCheck: true, since: 1, days: 2, intensity: 5 } }, urgent: [], etc: {}, done: [] },
      priority: { id: "2.3.0", value: 5 },
      health: healthNo(base),
      mens: 2,
      preg: { now: 0, plan: 0, lact: 0, ivf: 0, maybe: 0 },
      life: { mealAmt: 1, food: [1], con3: 0, sleepQ: [0], ex: 1, stress5: 2, alc: 0, smk: 0, caf: 1, chg: [5] },
    };
    const b = reviewBoard(f(a));
    expect(b.cells.map((c) => c.label)).toEqual([
      "대상",
      "기본정보",
      "관심 분야",
      "분야별 체크",
      "식사·소변",
      "수면·운동",
      "복용·안전",
      "임신·수유",
      "진단받은 질환",
      "음주·흡연·카페인",
      "가장 불편한 것",
      "최근 바뀐 것",
      "자세히 여쭤볼 증상",
    ]);
    expect(b.cells.every((c) => !c.empty)).toBe(true);
    expect(b.title).toBe("모두 채웠어요");
    expect(b.filled).toBe(13);
    expect(b.note).toBeNull();
    const v = Object.fromEntries(b.cells.map((c) => [c.label, c.text]));
    expect(v["대상"]).toBe("본인");
    expect(v["기본정보"]).toBe("여자 · 만 36세\n162cm · 56kg");
    expect(v["관심 분야"]).toBe("소화·숙취");
    expect(v["복용·안전"]).toBe("해당 없음");
    expect(v["진단받은 질환"]).toBe("없음");
    expect(v["임신·수유"]).toBe("모두 아니요 · 마지막 생리 —"); // 원문 :14304 — 마지막 생리를 늘 붙인다
    expect(v["음주·흡연·카페인"]).toBe("거의 안 마심 · 아니요 · 1~2잔");
    expect(v["가장 불편한 것"]).toBe("식후 더부룩");
    expect(v["최근 바뀐 것"]).toBe("없음");
    expect(v["자세히 여쭤볼 증상"]).toBe("식후 더부룩");
    // 식사 칸은 지금 묻는 것(식사량 · 자주 먹는 것 · 소변 색)으로 — 원문 '식사·대변'은 묻지 않는 대변 모양을 읽어 늘 '아직'이던 버그 (#135 2차)
    expect(v["식사·소변"]).toBe("보통 / 자주: 밀가루 / 소변: 맑다");
    const edit = Object.fromEntries(b.cells.map((c) => [c.label, c.edit]));
    expect(edit["식사·소변"]).toBe("life:a");
    // 임신·수유는 임신 질문으로 연다 (생리 양 화면이 아니라)
    expect(edit["임신·수유"]).toBe("preg:now");
  });

  it("불편한 곳으로 시작: 관심 분야 자리는 '불편한 곳'(부위 · 증상, 가장 불편한 것은 n점) · 분야별 체크 · 가장 불편한 것 칸은 없다", () => {
    const base: CheckAnswers = { ...newAnswers(), birth: "19900612", sex: "남", height: 175, weight: 70 };
    const b = reviewBoard(
      f({
        sex: "남",
        height: 175,
        weight: 70,
        start: "body",
        body: { none: false, regions: [0, 4], picks: { "0.0.0": { since: 1, days: 2, intensity: 6 }, "4.0.0": { since: 4, days: 7, intensity: 8 } }, urgent: [], etc: {}, done: [0, 4] },
        priority: { id: "4.0.0", value: 8 },
        health: healthNo(base, "남"),
      }),
    );
    expect(b.cells.map((c) => c.label)).toEqual(["대상", "기본정보", "불편한 곳", "식사·소변", "수면·운동", "복용·안전", "진단받은 질환", "음주·흡연·카페인"]);
    const body = b.cells.find((c) => c.label === "불편한 곳")!;
    expect(body.wide).toBe(true);
    expect(body.text.split("\n")[0]).toBe("머리 · 얼굴 · 아랫배 · 허리");
    expect(body.text.split("\n")[1]).toMatch(/^.+ 8점 · .+$/);
    expect(body.edit).toBe("body");
  });

  it("빈 칸: 필수 아닌 칸은 '아직'(회색), 머리는 '빈 칸 n개' · '빈 칸은 상담 때 한약사가 확인해요'", () => {
    const base: CheckAnswers = { ...newAnswers(), birth: "19900612", sex: "남", height: 175, weight: 70 };
    const b = reviewBoard(f({ sex: "남", start: "body", body: { none: true, regions: [], picks: {}, urgent: [], etc: {}, done: [] }, health: healthNo(base, "남") }));
    const meal = b.cells.find((c) => c.label === "식사·소변")!;
    expect(meal).toMatchObject({ empty: true, must: false, text: "아직" });
    expect(b.cells.find((c) => c.label === "불편한 곳")!.text).toBe("불편한 곳 없어요");
    expect(b.title).toBe(`빈 칸 ${b.cells.filter((c) => c.empty).length}개`);
    expect(b.note).toBe("빈 칸은 상담 때 한약사가 확인해요");
    expect(b.filled).toBe(b.cells.length - b.cells.filter((c) => c.empty).length);
  });

  it("복용·안전에 '예'가 있으면 '예 n개 · 한약사 확인'(경고) · 진단받은 질환 · 복용·안전은 필수 칸", () => {
    const base: CheckAnswers = { ...newAnswers(), birth: "19900612", sex: "남", height: 175, weight: 70 };
    const health = healthNo(base, "남")!;
    const k = Object.keys(health.safety)[0];
    const b = reviewBoard(f({ sex: "남", start: "body", body: { none: true, regions: [], picks: {}, urgent: [], etc: {}, done: [] }, health: { ...health, safety: { ...health.safety, [k]: 1 } } }));
    const s = b.cells.find((c) => c.label === "복용·안전")!;
    expect(s).toMatchObject({ warn: true, empty: false, must: true, text: "예 1개 · 한약사 확인" });
    expect(b.cells.find((c) => c.label === "진단받은 질환")!.must).toBe(true);
  });

  it("아이 대상은 '자녀'", () => {
    const b = reviewBoard(f({ target: "kid", birth: "20160612" }));
    expect(b.cells[0].text).toBe("자녀");
  });
});

describe("임신·수유 칸 — 마지막 생리 (원문 :14304)", () => {
  const W: CheckAnswers = { ...newAnswers(), birth: "19900501", sex: "여", height: 162, weight: 56, start: "body", body: { none: true, regions: [], picks: {} }, mens: 2, preg: { now: 0, plan: 0, lact: 0, ivf: 0 } };
  const cell = (a: CheckAnswers, today = "2026-12-14") => reviewBoard(factsOf({ answers: a, consented: true, today })).cells.find((c) => c.label === "임신·수유")!;
  it("시작일 · 모름 · 아직(—)", () => {
    expect(cell({ ...W, mensDetail: { lmp: "2026-12-01" } }).text).toBe("모두 아니요 · 마지막 생리 2026-12-01");
    expect(cell({ ...W, mensDetail: { lmp: "unknown" } }).text).toBe("모두 아니요 · 마지막 생리 모름");
    expect(cell(W).text).toBe("모두 아니요 · 마지막 생리 —");
  });
  it("예정일(28일)보다 7일 넘게 늦으면 붙인다 (원문 lmpLate :14253)", () => {
    expect(cell({ ...W, mensDetail: { lmp: "2026-11-01" } }).text).toBe("모두 아니요 · 마지막 생리 2026-11-01 · 예정일보다 15일 늦음");
    expect(cell({ ...W, mensDetail: { lmp: "2026-11-01" } }).warn).toBe(true);
  });
});

describe("빨간 칸 위로 (원문 v13.59R :63866 · v13.69R)", () => {
  it("보내려면 꼭 채워야 하는 빈 칸이 맨 위에 모이고 '빨간 칸 N개만 채우면 보낼 수 있어요'", () => {
    const b = reviewBoard(f({ start: "goal", goal: "소화" }));
    expect(b.board.slice(0, 2).map((c) => c.label)).toEqual(["복용·안전", "진단받은 질환"]);
    // 나머지는 제 순서 그대로 · 고리(cells)는 차례를 바꾸지 않는다
    expect(b.board.slice(2)).toEqual(b.cells.filter((c) => !(c.must && c.empty)));
    expect(b.cells[0].label).toBe("대상");
    expect(b.mustNote).toBe("빨간 칸 2개만 채우면 보낼 수 있어요");
  });

  it("하나만 비면 1개, 다 채우면 차례 그대로 · 글도 없다", () => {
    const base: CheckAnswers = { ...newAnswers(), birth: "19900612", sex: "여", height: 162, weight: 56 };
    const one = reviewBoard(f({ start: "goal", goal: "소화", health: setDx(base, "없음").health }));
    expect(one.board[0].label).toBe("복용·안전");
    expect(one.mustNote).toBe("빨간 칸 1개만 채우면 보낼 수 있어요");
    const all = reviewBoard(f({ start: "goal", goal: "소화", health: healthNo(base) }));
    expect(all.board).toEqual(all.cells);
    expect(all.mustNote).toBeNull();
  });
});
