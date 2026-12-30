// 분야 추가 질문 (원문 QBANK · qcList · QV_SKIP · QV_AUTO · CHK_FROM — 사용자 결정 2026-12-18)
import { describe, expect, it } from "vitest";
import type { CheckAnswers, GoalKey } from "../../api/check";
import { CELLS } from "./cells";
import { setGoalMemo, setGoalQ, setParentH, toggleCell } from "./goalCheckLink";
import { cellOn } from "./goals";
import { goalQCellKeys, goalQText, goalQsFor } from "./goalQs";
import { newAnswers } from "./order";

const A = (goal: GoalKey, more: Partial<CheckAnswers> = {}): CheckAnswers => ({ ...newAnswers(), start: "goal", goal, ...more });
const ids = (goal: GoalKey, age: number, sex: "여" | "남", more: Partial<CheckAnswers> = {}) => goalQsFor({ age, sex }, A(goal, more)).map((x) => x.q);
const cell = (k: string) => CELLS.find((c) => c.key === k)!;

describe("분야 추가 질문 — 어떤 질문을 묻나", () => {
  it("소화: 넷 다 (앞 답이 없을 때) · 음주를 답했으면 '음주 빈도와 양'은 숨김", () => {
    expect(ids("소화", 36, "여")).toEqual(["불편한 시점(공복·식후)", "대변 횟수와 형태", "음주 빈도와 양", "찬 음식을 먹은 뒤 변화"]);
    expect(ids("소화", 36, "여", { life: { alc: 1 } })).not.toContain("음주 빈도와 양");
  });
  it("다이어트: 남자는 '생리 불순'을 묻지 않고 · 질환을 답했으면 갑상선은 숨김", () => {
    expect(ids("다이어트", 36, "여")).toContain("생리 불순");
    expect(ids("다이어트", 36, "남")).not.toContain("생리 불순");
    expect(ids("다이어트", 36, "여", { health: { dx: ["없음"], thy: null, safety: {} } })).not.toContain("갑상선 질환 · 검사 이력");
  });
  it("여성건강: 만 15~55세는 생리 주기 · 생리량을 빼고 · 생리통 진통제는 생리통을 골랐을 때만", () => {
    expect(ids("여성", 36, "여")).toEqual(["자궁근종 · 자궁내막증 진단"]);
    expect(ids("여성", 58, "여")).toEqual(["생리 주기·기간", "생리량", "자궁근종 · 자궁내막증 진단"]);
    const pain = toggleCell(A("여성"), cell("fm.pain"));
    expect(goalQsFor({ age: 36, sex: "여" }, pain).map((x) => x.q)).toEqual(["생리통 진통제 사용", "자궁근종 · 자궁내막증 진단"]);
    expect(goalQsFor({ age: 36, sex: "여" }, { ...pain, mens: 0 }).map((x) => x.q)).toEqual(["자궁근종 · 자궁내막증 진단"]);
  });
  it("수면: 여덟 · 카페인을 안 마신다고 답했으면 '마지막 카페인 시각'은 숨김", () => {
    expect(ids("수면", 36, "남")).toHaveLength(8);
    expect(ids("수면", 36, "남", { life: { caf: 0 } })).not.toContain("마지막 카페인 시각");
  });
  it("아이 · 원기 · 남성 · 뷰티", () => {
    expect(ids("아이", 9, "남")).toEqual(["부모 키 (아빠·엄마)", "최근 1년 키 변화", "2차 성징 시작 여부", "소아과·성장클리닉 진료 여부", "성장호르몬 주사 치료 중"]);
    expect(ids("원기", 36, "남")).toHaveLength(4);
    expect(ids("남성", 36, "남")).toEqual(["야간뇨 횟수", "음주·흡연", "운동 후 회복 시간", "비뇨기과 진료 여부"]);
    expect(ids("뷰티", 36, "남")).toEqual(["피부 고민 부위·시기", "하루 물 섭취량", "대변 형태"]);
  });
});

describe("분야 추가 질문 — 체크 칸을 대신한다 (원문 CHK_FROM)", () => {
  it("소화 '찬 음식을 먹은 뒤 변화': 칸은 숨기고, 더부룩함 · 설사면 칸을 켠다 · 변화 없음이면 끈다", () => {
    expect([...goalQCellKeys({ age: 36, sex: "여" }, A("소화"))]).toEqual(["dg.coldfood"]);
    // 생리 문항을 따로 묻는 나이: 질문도 체크 칸도 없다 (원문 :29444 · 사용자 결정(2026-12-30))
    expect([...goalQCellKeys({ age: 36, sex: "여" }, A("여성"))]).toEqual(expect.arrayContaining(["fm.cycle", "fm.heavy", "fm.light"]));
    const on = setGoalQ(A("소화"), "dgCold", 1);
    expect(cellOn(on, cell("dg.coldfood"))).toBe(true);
    expect(cellOn(setGoalQ(on, "dgCold", 0), cell("dg.coldfood"))).toBe(false);
  });
  it("수면 '깨는 횟수·시각' 2회 이상 → 자주 깸 · 새벽에 자주 깸 둘 다", () => {
    const a = setGoalQ(A("수면"), "slWake", 2);
    expect(cellOn(a, cell("sl.wake")) && cellOn(a, cell("sl.early"))).toBe(true);
    expect(cellOn(setGoalQ(A("수면"), "slWake", 1), cell("sl.wake"))).toBe(false);
  });
});

describe("분야 추가 질문 — 마지막 확인 글", () => {
  it("답한 것만 '질문: 답' (괄호 설명은 뺌) · 아이 키는 글 칸", () => {
    expect(goalQText({ age: 36, sex: "여" }, setGoalQ(A("소화"), "digestWhen", 1))).toEqual(["불편한 시점: 식후 바로"]);
    let k = setParentH(A("아이"), "f", 175);
    k = setParentH(k, "m", 160);
    k = setGoalMemo(k, "kdYear", "1년에 5cm");
    expect(goalQText({ age: 9, sex: "남" }, k)).toEqual(["부모 키: 아빠 175 · 엄마 160cm", "최근 1년 키 변화: 1년에 5cm"]);
    // 모름을 골랐다가 키를 쓰면 모름은 풀린다
    expect(setParentH(setGoalQ(A("아이"), "kdParent", 1), "f", 170).goalQ?.kdParent).toBeUndefined();
  });
});
