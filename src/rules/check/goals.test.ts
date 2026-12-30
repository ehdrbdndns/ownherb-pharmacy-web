// 고민 분야로 시작 갈래 규칙 단위 시험 (티켓 #111). 기대값은 새 기준 문서에서 손으로 적었다:
// 분야 카드 N:2725(goalOK) · N:24336(뷰티 만 13세 이상) · 분야 체크 85칸 N:56832-56835 · 추가 안전 확인 N:56013-56020 · 임신 N:55909 · 키 · 몸무게 N:1754.
import type { CheckAnswers } from "../../api/check";
import { newAnswers } from "./order";
import { CELLS } from "./cells";
import { cellOn, cellsOf, extraList, goalChk, goalsFor } from "./goals";
import { setGoal, toggleCell, toggleSub } from "./goalCheckLink";
import { togglePick, setNone, toggleRegion } from "./body";
import { SYM_BY_ID } from "./symptoms";

const goalAnswers = (o: Partial<CheckAnswers> = {}): CheckAnswers => ({ ...newAnswers(), birth: "19900501", sex: "여", start: "goal", goal: "소화", ...o });
const cell = (key: string) => CELLS.find((c) => c.key === key)!;

describe("분야 카드 — 나이 · 성별에 맞는 분야만 보인다", () => {
  it("여자 만 34세: 이너뷰티 · 다이어트 · 여성건강 · 수면 · 원기 · 소화 (6칸)", () => {
    expect(goalsFor(34, "여")).toEqual(["뷰티", "다이어트", "여성", "수면", "원기", "소화"]);
  });
  it("남자 만 40세: 여성건강 대신 남성 컨디션 (6칸)", () => {
    expect(goalsFor(40, "남")).toEqual(["뷰티", "다이어트", "수면", "원기", "소화", "남성"]);
  });
  it("19세 미만은 아이 성장이 보이고 다이어트 · 남성은 없다", () => {
    expect(goalsFor(15, "여")).toEqual(["뷰티", "여성", "수면", "원기", "소화", "아이"]);
    expect(goalsFor(15, "남")).toEqual(["뷰티", "수면", "원기", "소화", "아이"]);
  });
  it("만 13세 미만은 이너뷰티 · 수면 · 소화가 없다. 여성건강은 여자 만 12세부터", () => {
    expect(goalsFor(12, "여")).toEqual(["여성", "원기", "아이"]);
    expect(goalsFor(9, "남")).toEqual(["원기", "아이"]);
    expect(goalsFor(8, "여")).toEqual(["원기", "아이"]);
  });
  it("나이를 모르면 보이지 않는다", () => {
    expect(goalsFor(null, "여")).toEqual([]);
  });
});

describe("분야 체크 85칸", () => {
  it("칸은 모두 85개이고 이름표는 겹치지 않으며 분야별 수는 원문과 같다", () => {
    expect(CELLS).toHaveLength(85);
    expect(new Set(CELLS.map((c) => c.key)).size).toBe(85);
    const n = (g: string) => CELLS.filter((c) => c.goal === g).length;
    expect([n("다이어트"), n("여성"), n("아이"), n("원기"), n("남성"), n("뷰티"), n("소화"), n("수면")]).toEqual([9, 12, 15, 8, 8, 16, 7, 10]);
  });

  it("이어진 칸의 증상 번호는 모두 몸 그림 증상 목록에 있다", () => {
    for (const c of CELLS) for (const id of [...c.ids, ...(c.alt ?? [])]) expect(SYM_BY_ID[id], `${c.key} → ${id}`).toBeDefined();
  });

  it("남자에게는 여자 전용 칸(생리 전후 트러블 등)이 보이지 않고, 숨긴 옛 칸(생리량 변화)은 아무에게도 안 보인다", () => {
    const keys = (g: Parameters<typeof cellsOf>[0], sex: "여" | "남") => cellsOf(g, sex).map((c) => c.key);
    expect(keys("뷰티", "남")).not.toContain("bt.mens");
    // 원문처럼 아홉 칸 · 다섯 묶음 순서 (:15316 · 사용자 결정(2026-12-30)) — 생리 전후 트러블은 질문이 대신한다
    expect(keys("뷰티", "여")).toEqual(["bt.tone", "bt.redness", "bt.trouble", "bt.dry", "bt.dryeye", "bt.gut", "bt.morningpuff", "bt.hairthin", "bt.nailbreak"]);
    expect(keys("다이어트", "남")).not.toContain("dt.mens");
    expect(keys("여성", "여")).not.toContain("fm.amtchg");
    expect(keys("여성", "여")).toContain("fm.heavy");
  });

  it("칸을 고르면 몸 그림에 같은 증상 번호로 이어진다 (부위는 켜지 않음) — 분야 체크 → 몸 그림", () => {
    const a = toggleCell(goalAnswers(), cell("dg.bloat")); // 식후 더부룩함 = 2.3.0
    expect(a.body.picks["2.3.0"]).toEqual({ fromGoalCheck: true });
    expect(a.body.regions).toEqual([]);
    expect(cellOn(a, cell("dg.bloat"))).toBe(true);
    expect(cellOn(a, cell("en.digest"))).toBe(true); // 같은 증상을 합쳐 읽는 칸(원기 '소화가 불편함')도 켜진 것으로 읽음
  });

  it("몸 그림에서 같은 증상을 고르면 분야 체크 칸에도 켜진다 — 몸 그림 → 분야 체크", () => {
    const a = togglePick(goalAnswers(), "2.3.0");
    expect(cellOn(a, cell("dg.bloat"))).toBe(true);
    expect(a.body.regions).toEqual([2]);
    expect(cellOn(toggleCell(a, cell("dg.bloat")), cell("dg.bloat"))).toBe(false); // 칸을 끄면 몸 그림에서도 빠진다
    expect(toggleCell(a, cell("dg.bloat")).body.picks["2.3.0"]).toBeUndefined();
  });

  it("'어느 쪽이에요?' 칸은 고른 쪽만 증상으로 저장하고, 하나라도 고르면 칸이 켜진다", () => {
    let a = toggleSub(goalAnswers(), "2.3.3"); // 신물
    expect(Object.keys(a.body.picks)).toEqual(["2.3.3"]);
    expect(cellOn(a, cell("dg.belch"))).toBe(true);
    a = toggleSub(a, "2.3.2"); // 트림도
    expect(Object.keys(a.body.picks).sort()).toEqual(["2.3.2", "2.3.3"]);
    a = toggleSub(toggleSub(a, "2.3.3"), "2.3.2");
    expect(cellOn(a, cell("dg.belch"))).toBe(false);
  });

  it("체크만 하는 칸(며칠 · 얼마나 안 묻는 칸)은 몸 그림에 이어지지 않고 이름표로만 저장한다", () => {
    const a = toggleCell(goalAnswers({ goal: "다이어트" }), cell("dt.soft"));
    expect(a.chk).toEqual(["dt.soft"]);
    expect(a.body.picks).toEqual({});
    expect(cellOn(a, cell("dt.soft"))).toBe(true);
    expect(toggleCell(a, cell("dt.soft")).chk).toEqual([]);
  });

  it("'그 밖에 불편한 곳'에서 부위를 끄거나 '더 이상 없어요'를 눌러도 분야 체크로 고른 증상은 남는다", () => {
    let a = toggleCell(goalAnswers(), cell("dg.bloat"));
    a = togglePick(a, "2.3.1"); // 몸 그림에서 속쓰림을 더함 (가슴 · 배 켜짐)
    expect(toggleRegion(a, 2).body.picks).toEqual({ "2.3.0": { fromGoalCheck: true } });
    expect(setNone(a).body.picks).toEqual({ "2.3.0": { fromGoalCheck: true } });
    expect(setNone(a).body.none).toBe(true);
  });

  // 원문 ikGoal(:3148)은 분야를 바꿔도 분야 체크 답(k.chk[분야])과 몸 그림 증상(bm81)을 지우지 않는다 — 돌아오면 그대로
  it("버그(#134): 분야를 바꿨다 돌아와도 체크만 하는 칸 · 추가 안전 확인 답 · 고른 증상 답이 그대로", () => {
    let a = toggleCell(goalAnswers({ goal: "다이어트", chk: ["dt.soft"], extra: { purge: 0 } }), cell("dt.appetite"));
    a = { ...a, body: { ...a.body, picks: { ...a.body.picks, "2.4.0": { ...a.body.picks["2.4.0"], since: 1, intensity: 5 } } } };
    const b = setGoal(a, "수면");
    expect(goalChk(b)).toEqual([]);
    expect(extraList(b)).toEqual([]);
    const back = setGoal(b, "다이어트");
    expect(back.chk).toEqual(["dt.soft"]);
    expect(back.extra).toEqual({ purge: 0 });
    expect(cellOn(back, cell("dt.soft"))).toBe(true);
    expect(cellOn(back, cell("dt.appetite"))).toBe(true);
    expect(back.body.picks["2.4.0"]).toMatchObject({ since: 1, intensity: 5 });
  });

  it("버그(#134): 앞 분야 체크로 고른 증상은 새 분야 체크 밑이 아니라 몸 그림 증상으로 남는다 (원문 bm81 그대로 — 몸 그림에서 고치고 뺄 수 있게)", () => {
    let a = toggleCell(goalAnswers({ chk: ["dt.soft"] }), cell("dg.bloat"));
    a = { ...a, body: { ...a.body, none: true, picks: { ...a.body.picks, "2.3.0": { ...a.body.picks["2.3.0"], since: 1, days: 2, intensity: 5 } } } };
    const b = setGoal(a, "수면");
    expect(b.body.picks["2.3.0"]).toEqual({ since: 1, days: 2, intensity: 5 });
    expect(b.body.regions).toEqual([2]);
    expect(b.body.done).toEqual([2]);
    // '불편한 곳 없어요'였어도 이제 몸 그림 증상이 있으니 없음이 아니다
    expect(b.body.none).toBe(false);
    expect(b.chk).toEqual(["dt.soft"]);
  });

  it("버그(#134): 두 분야에 다 있는 증상은 분야 체크 증상 그대로 — 새 분야 칸에서 켜져 있고 끌 수 있다", () => {
    const a = toggleCell(goalAnswers({ goal: "다이어트" }), cell("dt.swell")); // 몸 전체 6.7.4 · 아침 얼굴 0.7.0 · 저녁 다리 5.0.0
    const b = setGoal(a, "여성");
    expect(b.body.picks["6.7.4"]).toEqual({ fromGoalCheck: true }); // 여성 '부종·냉증'에도 있음
    expect(b.body.picks["0.7.0"]).toEqual({}); // 여성 칸에 없음 → 몸 그림 증상
    expect(b.body.regions).toEqual([0, 5]);
    expect(cellOn(b, cell("fm.swellcold"))).toBe(true);
    expect(toggleCell(b, cell("fm.swellcold")).body.picks["6.7.4"]).toBeUndefined();
  });

  it("goalChk: 지금 분야의 체크만 하는 칸만 (확인 화면 · 보내기가 읽는다)", () => {
    expect(goalChk(goalAnswers({ goal: "다이어트", chk: ["dt.soft", "fm.oc"] }))).toEqual(["dt.soft"]);
  });
});
