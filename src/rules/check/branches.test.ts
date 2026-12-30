// 체크 두 갈래 · 나이 · 성별 조건 단위 시험 (티켓 #111). 순서 모듈(order.ts)이 어떤 답에서 어떤 화면을 보이고 숨기는지만 본다.
// 기대값은 새 기준 문서에서 손으로 적었다: 두 갈래 N:28670-28688 · N:59020, 추가 안전 확인 N:56013-56020, 임신 N:55909 · N:2800, 키 · 몸무게 N:1754.
import type { CheckAnswers } from "../../api/check";
import { toggleCell, toggleSub, setExtra } from "./goalCheckLink";
import { extraList, pregAsked, pregEff } from "./goals";
import { CELLS } from "./cells";
import { setAllNo, setDx } from "./life";
import { canNext, checkScreens, factsOf, newAnswers, resumeAt, submitError, type CheckContext } from "./order";
import { reviewBoard } from "./review";

const TODAY = "2026-12-14";
const ctx = (a: Partial<CheckAnswers> = {}): CheckContext => ({ answers: { ...newAnswers(), ...a }, consented: true, today: TODAY });
const ids = (c: CheckContext) => checkScreens(c).map((s) => s.id);
const cell = (key: string) => CELLS.find((c) => c.key === key)!;
/** 목록에서 expected 화면들이 이 순서로 나오는지 (다른 티켓의 화면이 사이에 끼어도 괜찮다) */
const inOrder = (list: string[], expected: string[]) => expect(list.filter((x) => expected.includes(x))).toEqual(expected);

/** 만 36세 여자 */
const WOMAN = { birth: "19900501", sex: "여" } as const;
const MAN = { birth: "19860301", sex: "남" } as const;
/** 만 N세가 되는 생년월일 (오늘 2026-12-14 기준, 생일 지난 해) */
const bornAt = (age: number) => `${2026 - age}0101`;

describe("두 갈래 — 고민 분야로 시작", () => {
  const withCell = (k: string, a: Partial<CheckAnswers> = {}) => toggleCell({ ...newAnswers(), ...WOMAN, start: "goal", goal: "소화", ...a }, cell(k));

  it("무엇부터 → 분야 카드 → 분야 체크 → 고른 증상 자세히 → 그 밖에 불편한 곳 → 1순위 → 확인", () => {
    const a = withCell("dg.bloat");
    a.body.none = true;
    const list = ids({ answers: a, consented: true, today: TODAY });
    inOrder(list, ["start", "goal", "goal-check", "deep:2.3.0", "body", "review"]); // 고른 증상 자세히는 한 화면 (사용자 결정 2026-12-21)
  });

  it("물을 것이 없는 '고른 증상 자세히'는 앞으로도 뒤로도 지나간다 — 체크만 하는 칸 · 몸 그림에서 이미 답한 증상 (원문 v13.69R :63860)", () => {
    const around = (a: CheckAnswers) => {
      const list = ids({ answers: a, consented: true, today: TODAY });
      const i = list.indexOf("goal-check");
      return [list[i + 1], list[list.indexOf("body") - 1]]; // [다음]이 갈 곳 · 몸 그림에서 [이전]이 갈 곳
    };
    const none = withCell("dg.bloat");
    none.body = { ...none.body, picks: {} };
    expect(around(none)).toEqual(["body", "goal-check"]);
    // 몸 그림에서 먼저 고르고 답한 증상을 분야 체크가 함께 켠 경우
    const answered: CheckAnswers = { ...newAnswers(), ...WOMAN, start: "goal", goal: "소화" };
    answered.body = { ...answered.body, regions: [2], picks: { "2.3.0": { since: 1, days: 2, intensity: 5 } } };
    expect(around(answered)).toEqual(["body", "goal-check"]);
  });

  it("분야를 고르기 전에는 분야 체크가 없다 (분야 카드에서 하나를 골라야 다음)", () => {
    const c = ctx({ ...WOMAN, start: "goal" });
    expect(ids(c)).toContain("goal");
    expect(ids(c)).not.toContain("goal-check");
    expect(canNext(c, "goal")).toEqual({ ok: false, reason: "분야를 하나 골라 주세요" });
    expect(canNext(ctx({ ...WOMAN, start: "goal", goal: "소화" }), "goal").ok).toBe(true);
  });

  it("지금 나이 · 성별에 안 보이는 분야는 고른 것이어도 통과하지 못한다", () => {
    expect(canNext(ctx({ ...MAN, start: "goal", goal: "여성" }), "goal").ok).toBe(false);
    expect(canNext(ctx({ birth: bornAt(10), sex: "여", start: "goal", goal: "다이어트" }), "goal").ok).toBe(false);
  });

  it("분야 체크는 비워 두어도 다음으로 간다 (해당하는 것이 없을 수 있음)", () => {
    expect(canNext(ctx({ ...WOMAN, start: "goal", goal: "소화" }), "goal-check").ok).toBe(true);
  });

  it("분야 체크로 고른 증상은 언제부터 · 며칠 · 강도를 답해야 다음이고, 체크만 하는 칸은 묻지 않는다", () => {
    const a = toggleCell(withCell("dg.bloat", { goal: "다이어트" }), cell("dt.soft")); // 체크만 하는 칸
    const list = ids({ answers: a, consented: true, today: TODAY });
    expect(list.some((x) => x.startsWith("deep:"))).toBe(true); // dg.bloat은 몸 그림과 이어진 칸이라 묻는다 (다른 분야 칸이지만 번호가 같음)
    expect(list.filter((x) => x.includes("dt.soft"))).toEqual([]);
    const c = { answers: a, consented: true, today: TODAY };
    expect(canNext(c, "deep:2.3.0").ok).toBe(false); // 며칠 · 얼마나가 남음 (언제부터는 막지 않는다 — 원문 must :55979)
  });

  it("분야 체크로 고른 증상의 자세히는 분야 체크 바로 뒤에서 묻고, 몸 그림 뒤에서 다시 묻지 않는다", () => {
    const a = withCell("dg.bloat");
    a.body = { ...a.body, regions: [2] }; // '그 밖에 불편한 곳'에서 같은 부위를 켬
    const list = ids({ answers: a, consented: true, today: TODAY });
    expect(list.filter((x) => x.endsWith(":2.3.0") && !x.startsWith("region"))).toEqual(["deep:2.3.0"]);
    inOrder(list, ["goal-check", "deep:2.3.0", "body", "region:2"]);
  });

  it("1순위 고민은 분야 체크 증상과 몸 그림 증상을 함께 보고, 둘 이상이면 고르게 한다", () => {
    let a = withCell("dg.bloat");
    a = toggleCell(a, cell("dg.gas"));
    expect(ids({ answers: a, consented: true, today: TODAY })).toContain("pri");
  });

  it("몸 그림 제목은 '그 밖에 불편한 곳'이고 '불편한 곳 없어요'만 눌러도 분야 체크로 고른 증상은 남는다", () => {
    const a = withCell("dg.bloat");
    a.body.none = true;
    expect(a.body.picks["2.3.0"]).toBeDefined();
    expect(checkScreens({ answers: a, consented: true, today: TODAY }).find((s) => s.id === "body")?.title).toBe("그 밖에 불편한 곳");
  });
});

describe("두 갈래 — 불편한 곳으로 시작", () => {
  it("분야 카드 · 분야 체크 · 추가 안전 확인이 없고 몸 그림부터 간다 (분야 · 분야 체크 없음, N:59020)", () => {
    const list = ids(ctx({ ...WOMAN, start: "body", goal: "다이어트", body: { none: true, regions: [], picks: {} } }));
    for (const s of ["goal", "goal-check", "extra"]) expect(list).not.toContain(s);
    inOrder(list, ["start", "body", "review"]);
  });
});

describe("추가 안전 확인 — 분야를 골랐을 때만, 체크 답과 상관없이 한 번", () => {
  const extra = (a: Partial<CheckAnswers>) => {
    const c = ctx({ start: "goal", ...a });
    expect(ids(c).filter((x) => x.startsWith("extra"))).toEqual(extraList(c.answers).length ? ["extra"] : []); // 질문이 몇 개든 한 화면
    return extraList(c.answers).map((x) => x.id);
  };
  it("다이어트 → 먹고 토함 / 여성건강(여자) → 피임약 / 아이 성장 → 주의력결핍 약", () => {
    expect(extra({ ...WOMAN, goal: "다이어트" })).toEqual(["purge"]);
    expect(extra({ ...WOMAN, goal: "여성" })).toEqual(["oc"]);
    expect(extra({ birth: bornAt(10), sex: "남", goal: "아이" })).toEqual(["adhd"]);
  });
  it("묻을 것이 없는 분야(수면 · 소화 …)는 이 단계가 없다", () => {
    expect(extra({ ...WOMAN, goal: "소화" })).toEqual([]);
    expect(extra({ ...MAN, goal: "남성" })).toEqual([]);
  });
  it("불편한 곳으로 시작하면 묻지 않는다 (원문: 분야로 시작했을 때만 보임)", () => {
    expect(extra({ ...WOMAN, start: "body", goal: "다이어트" })).toEqual([]);
  });
  it("답해야 다음. ‘모르면 모름’은 '모름' 보기가 있는 질문이 남았을 때만 말한다", () => {
    const c = ctx({ start: "goal", ...WOMAN, goal: "다이어트" });
    expect(canNext(c, "extra")).toEqual({ ok: false, reason: "1개가 남았어요" });
    expect(canNext({ ...c, answers: setExtra(c.answers, "purge", 0) }, "extra").ok).toBe(true);
    const kid = ctx({ start: "goal", birth: bornAt(10), sex: "남", goal: "아이" });
    expect(canNext(kid, "extra")).toEqual({ ok: false, reason: "1개가 남았어요 · 모르면 ‘모름’" });
    expect(canNext({ ...kid, answers: setExtra(kid.answers, "adhd", 2) }, "extra").ok).toBe(true);
  });
  it("여성건강에서 '갱년기 관련 불편감'을 골랐으면 '여성호르몬 치료 중인가요?'(아니요 · 예 · 모름)를 더 묻는다 — 점검 중 찾은 빠진 질문 (원문 ikMeno fu73 :14956 · 막힘 :14987)", () => {
    const base = { ...newAnswers(), ...WOMAN, start: "goal" as const, goal: "여성" as const };
    expect(extra(base)).toEqual(["oc"]);
    const meno = toggleSub(base, "4.4.20");
    expect(extra(meno)).toEqual(["oc", "hrt"]);
    expect(canNext(ctx(meno), "extra")).toEqual({ ok: false, reason: "2개가 남았어요 · 모르면 ‘모름’" });
    expect(canNext(ctx(setExtra(meno, "hrt", 2)), "extra")).toEqual({ ok: false, reason: "1개가 남았어요" });
    expect(canNext(ctx(setExtra(setExtra(meno, "hrt", 2), "oc", 0)), "extra").ok).toBe(true);
    // 확인판 칸 '여성호르몬 치료' (원문 :14978)
    const cellOf = (a: CheckAnswers) => reviewBoard(factsOf({ answers: a, consented: true, today: TODAY })).cells.find((x) => x.label === "여성호르몬 치료");
    expect(cellOf(base)).toBeUndefined();
    expect(cellOf(setExtra(meno, "hrt", 1))?.text).toBe("예");
  });
  it("분야 체크에서 '토한 적'을 이미 골랐으면 예로 읽어 다시 답하게 하지 않는다", () => {
    const a = toggleCell({ ...newAnswers(), ...WOMAN, start: "goal", goal: "다이어트" }, cell("dt.purge"));
    expect(canNext({ answers: a, consented: true, today: TODAY }, "extra").ok).toBe(true);
  });
});

describe("생리 · 임신 · 수유 — 나이 · 성별 규칙 (여자 만 15~55세만)", () => {
  /** 이 화면이 있나 · 임신 질문들. 화면은 질문이 몇 개든 하나 */
  const pregIds = (a: Partial<CheckAnswers>) => {
    const c = ctx({ start: "body", body: { none: true, regions: [], picks: {} }, ...a });
    const f = factsOf(c);
    return [...ids(c).filter((x) => x === "mens" || x.startsWith("preg")), ...pregAsked(f.age, f.sex, c.answers.preg).map((p) => p.id)];
  };
  const ALL = ["mens", "now", "plan", "lact", "ivf", "maybe"];

  it("만 19~55세 여자는 한 화면에 생리 양 + 임신 중 · 임신 준비 중 · 수유 중 · 난임 시술 중 · 임신 가능성", () => {
    expect(pregIds({ ...WOMAN })).toEqual(ALL);
    expect(pregIds({ birth: "19710101", sex: "여" })).toEqual(ALL); // 만 55세
    expect(pregIds({ birth: bornAt(19), sex: "여" })).toEqual(ALL);
  });
  it("버그: 임신 중 '예'면 '임신 준비 중인가요?'를 다시 묻지 않는다 (아니요 · 모름이면 묻는다)", () => {
    expect(pregIds({ ...WOMAN, preg: { now: 1 } })).toEqual(["mens", "now", "lact", "ivf", "maybe"]);
    expect(pregIds({ ...WOMAN, preg: { now: 0 } })).toEqual(ALL);
    expect(pregIds({ ...WOMAN, preg: { now: 2 } })).toEqual(ALL);
  });
  it("버그: 준비 중을 답한 뒤 임신 중을 '예'로 바꾸면 준비 중 답은 보내는 데 걸리지 않는다", () => {
    const health = setAllNo({ answers: setDx(newAnswers(), "없음"), age: 36, sex: "여" }).health;
    const base = { ...WOMAN, start: "body" as const, body: { none: true, regions: [], picks: {} }, height: 162, weight: 55.5, health, mens: 2, mensDetail: { lmp: "unknown", col: 0, clot: 0 } };
    expect(submitError(ctx({ ...base, preg: { now: 1, lact: 0, ivf: 0, maybe: 0 } }))).toBeNull();
    expect(submitError(ctx({ ...base, preg: { now: 0, lact: 0, ivf: 0, maybe: 0 } }))).toBe("임신 · 수유 1문항이 남았어요 · 모르면 ‘모름’");
  });
  it("임신 중 '예'면 준비 중 답은 남기지 않는다 — 규칙 한 곳(pregEff), 옛 이어서 하기 답도", () => {
    expect(pregEff({ now: 1, plan: 1, lact: 0 })).toEqual({ now: 1, lact: 0 });
    expect(pregEff({ now: 0, plan: 1 })).toEqual({ now: 0, plan: 1 });
    expect(pregEff({ now: 2, plan: 0 })).toEqual({ now: 2, plan: 0 });
  });
  it("만 15~18세 여자는 '임신 가능성이 있나요?' 한 문항만", () => {
    for (const age of [15, 18]) {
      expect(pregIds({ birth: bornAt(age), sex: "여" })).toEqual(["mens", "maybe"]);
    }
    expect(pregAsked(16, "여", {})[0].q).toBe("임신 가능성이 있나요?");
  });
  it("만 14세 이하 · 만 56세 이상 · 남자 · 나이를 모를 때는 숨긴다", () => {
    expect(pregIds({ birth: bornAt(14), sex: "여" })).toEqual([]);
    expect(pregIds({ birth: bornAt(10), sex: "여" })).toEqual([]);
    expect(pregIds({ birth: "19700101", sex: "여" })).toEqual([]); // 만 56세
    expect(pregIds({ ...MAN })).toEqual([]);
    expect(pregIds({ sex: "여" })).toEqual([]);
  });
  it("답해야 다음: 아니요 · 예 · 모름 모두 답으로 친다", () => {
    const base = { ...WOMAN, start: "body" as const, body: { none: true, regions: [], picks: {} }, mens: 0 };
    const rest = { plan: 0, lact: 0, ivf: 0, maybe: 0 } as const;
    expect(canNext(ctx({ ...base, preg: rest }), "mens").ok).toBe(false);
    for (const v of [0, 1, 2] as const) expect(canNext(ctx({ ...base, preg: { ...rest, now: v } }), "mens").ok).toBe(true);
  });
  it("보낼 때도 걸린다: 만 15~18세는 '가능성'만 답하면 보낼 수 있다", () => {
    const health = setAllNo({ answers: setDx(newAnswers(), "없음"), age: 16, sex: "여" }).health; // 건강 · 안전은 다 답한 것 (#110)
    const base = { birth: bornAt(16), sex: "여" as const, start: "body" as const, body: { none: true, regions: [], picks: {} }, height: 162, weight: 55.5, health };
    expect(submitError(ctx({ ...base }))).toBe("생리 양을 골라 주세요 · 생리가 없으면 ‘없음’");
    expect(submitError(ctx({ ...base, mens: 2, mensDetail: { lmp: "unknown", col: 0, clot: 0 } }))).toBe("임신 · 수유 1문항이 남았어요 · 모르면 ‘모름’");
    expect(submitError(ctx({ ...base, mens: 2, mensDetail: { lmp: "unknown", col: 0, clot: 0 }, preg: { maybe: 0 } }))).toBeNull();
  });
});

describe("기본정보 — 성별 · 키 · 몸무게 한 화면, 나이별 범위 (원문 :59067-59078)", () => {
  const size = (age: number, height: number | null, weight: number | null) => canNext(ctx({ birth: bornAt(age), sex: "여", height, weight }), "basic").ok;
  it("만 13세 이상: 키 120~220cm · 몸무게 30~200kg", () => {
    expect(size(30, 120, 30)).toBe(true);
    expect(size(30, 220, 200)).toBe(true);
    expect(size(30, 119, 60)).toBe(false);
    expect(size(30, 221, 60)).toBe(false);
    expect(size(30, 160, 29)).toBe(false);
    expect(size(30, 160, 201)).toBe(false);
    expect(size(13, 119, 60)).toBe(false);
  });
  it("만 13세 미만: 키 50~200cm · 몸무게 3~150kg (따로)", () => {
    expect(size(12, 50, 3)).toBe(true);
    expect(size(12, 200, 150)).toBe(true);
    expect(size(12, 49, 20)).toBe(false);
    expect(size(12, 201, 20)).toBe(false);
    expect(size(12, 100, 2)).toBe(false);
    expect(size(12, 100, 151)).toBe(false);
  });
  it("원문처럼 키 · 몸무게를 적어야 다음 (비워 두면 막힘, 원문 :54597-54602)", () => {
    expect(canNext(ctx({ birth: bornAt(30), sex: "여" }), "basic")).toEqual({ ok: false, reason: "키와 몸무게를 적어 주세요" });
    expect(canNext(ctx({ birth: bornAt(30), height: 162, weight: 55.5 }), "basic")).toEqual({ ok: false, reason: "성별을 골라 주세요" });
  });
  it("소수 한 자리도 그대로 통과 (55.5kg · 162.5cm)", () => {
    expect(size(30, 162.5, 55.5)).toBe(true);
  });
  it("성별 · 키 · 몸무게는 화면 하나 '기본정보' (원문 :3034 · 꼬리표 ik-basic)", () => {
    const list = checkScreens(ctx(WOMAN));
    const s = list.find((x) => x.id === "basic");
    expect(s?.title).toBe("기본정보");
    expect(s?.lead).toBe("용량과 주의 사항을 정하는 데 쓰여요.");
    expect(list.map((x) => x.id)).not.toContain("sex");
    expect(list.map((x) => x.id)).not.toContain("size");
  });
  it("아이 대상은 원문처럼 '아이: 아이의 기본정보' (원문 :3034 · poss :2922 · :28310) — '아이 기준' 칩은 화면 틀이 모든 화면에 단다 (:3111, #135)", () => {
    const kid = checkScreens(ctx({ target: "kid", under14: false, birth: bornAt(10), sex: "여" })).find((x) => x.id === "basic");
    expect(kid?.title).toBe("아이: 아이의 기본정보");
    expect(kid?.eyebrow).toBeUndefined();
    const grown = checkScreens(ctx({ target: "kid", under14: false, birth: bornAt(20), sex: "여" })).find((x) => x.id === "basic");
    expect(grown?.title).toBe("아이의 기본정보"); // '아이: '는 만 19세 미만만 (:28310)
    expect(checkScreens(ctx(WOMAN)).find((x) => x.id === "basic")?.eyebrow).toBeUndefined();
  });
  it("옛 이어서 하기(성별 · 키와 몸무게 두 화면, 키 · 몸무게 비움)는 기본정보에서 다시 시작하고, 보낼 때 무엇이 빠졌는지 알려 준다", () => {
    for (const at of ["sex", "size", "review"]) {
      const c = ctx({ ...WOMAN, start: "body", body: { none: true, regions: [], picks: {} }, at });
      expect(resumeAt(c)).toBe("basic");
      expect(submitError(c)).toBe("키와 몸무게를 적어 주세요");
    }
  });
});
