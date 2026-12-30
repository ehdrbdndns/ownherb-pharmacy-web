// 하루 시계 · 생활 4화면 · 건강 · 안전 7문항 규칙 단위 시험 (티켓 #110). 기대값은 새 기준 문서의 문구 · 규칙에서 손으로 적었다.
// 근거(N:): 하루 시계 → 수면 시간 · 커피 문항을 채우고 숨김 N:1805 · 해당 없으면 한 번에 N:1668 · N:1723 · N:59725-59757 ·
//          술 · 담배 만 13세 이상 N:1855 · 안전 문항 '예 · 아니요 · 모름' 모두 답해야 N:14267 · N:26814 · 갑상선 종류 N:26811.
import type { CheckAnswers } from "../../api/check";
import { CORE } from "./core";
import { newAnswers } from "./order";
import {
  clearBrush,
  setSleep,
  sleepRange,
  LIFE_SCREENS,
  clearClock,
  setHour,
  setSleepHour,
  sleepHour,
  clockCounts,
  clockView,
  dxCheck,
  fillNone,
  healthEff,
  lifeEff,
  lifeFold,
  lifeRows,
  lifeSource,
  paintHour,
  safetyCheck,
  safetyList,
  setDietLast,
  setDietUse,
  toggleDetail,
  setAllNo,
  setDx,
  setLife,
  setSafety,
  type LifeCtx,
} from "./life";

const ctx = (a: Partial<CheckAnswers> = {}, o: Partial<Omit<LifeCtx, "answers">> = {}): LifeCtx => ({
  answers: { ...newAnswers(), ...a },
  age: 36,
  sex: "여",
  target: "self",
  ...o,
});
const keys = (c: LifeCtx, screen: "a" | "b" | "c" | "d") => lifeRows(c, screen).map((q) => q.k);

describe("하루 시계", () => {
  it("안 건드렸으면 빈 원 — 보통 하루 예시를 미리 칠하지 않는다 (사용자 결정 2026-12-21)", () => {
    expect(clockCounts(clockView(newAnswers()))).toEqual({ slp: 0, meal: 0, caf: 0, bad: 0 });
    expect(newAnswers().clock).toBeUndefined();
  });

  it("한 칸을 칠하면 그 칸만 내 값 · 같은 붓으로 다시 누르면 지운다", () => {
    let a = paintHour(newAnswers(), "caf", 15);
    expect(a.clock).toEqual({ h: { "15": "caf" }, bad: [], edited: true });
    a = paintHour(a, "caf", 15);
    expect(a.clock?.h["15"]).toBeUndefined();
  });

  it("'불편이 심한 때'는 잠 · 식사 칸과 겹쳐 여러 시간을 켜고 끈다", () => {
    let a = setSleep(newAnswers(), 23, 7);
    a = paintHour(a, "bad", 22);
    a = paintHour(a, "bad", 3);
    expect(a.clock?.bad).toEqual([3, 22]);
    expect(a.clock?.h["3"]).toBe("slp"); // 잠 칸은 그대로
    a = paintHour(a, "bad", 3);
    expect(a.clock?.bad).toEqual([22]);
  });

  it("[모두 지우기]는 빈 시계로 저장한다", () => {
    expect(clearClock(newAnswers()).clock).toEqual({ h: {}, bad: [], edited: true });
  });
});

describe("하루 시계 잠 구간 (사용자 결정 2026-12-21)", () => {
  it("버그 고침: 잠 위에 칠한 식사 · 커피를 지우면 잠이 돌아온다 (2026-12-21 — 잠도 같이 사라졌다)", () => {
    const a = setSleep(newAnswers(), 23, 7);
    const m = paintHour(a, "meal", 3);
    expect(m.clock!.h["3"]).toBe("meal");
    expect(sleepRange(m.clock!.h)?.n).toBe(7);
    expect(paintHour(m, "meal", 3).clock!.h["3"]).toBe("slp");
    expect(paintHour(m, "meal", 3).clock!.under).toBeUndefined();
    expect(clearBrush(paintHour(a, "caf", 2), "caf").clock!.h["2"]).toBe("slp");
    // 잠이 아니던 칸은 지우면 빈 칸
    expect(paintHour(paintHour(a, "meal", 12), "meal", 12).clock!.h["12"]).toBeUndefined();
  });

  it("잠 구간: 자정을 넘어도 하나 · 같은 시각이면 잠 없음 · 그 사이 식사는 그대로 · 중간에 깬 때", () => {
    const a = setSleep(paintHour(newAnswers(), "meal", 8), 23, 7);
    expect(sleepRange(a.clock!.h)).toEqual({ from: 23, to: 7, n: 8, wakes: 0 });
    // 중간에 깸 (사용자 결정 2026-12-21): 3시를 비우면 23~7시 그대로 · 잔 시간 7 · 깸 1번
    expect(sleepRange(paintHour(a, "slp", 3).clock!.h)).toEqual({ from: 23, to: 7, n: 7, wakes: 1 });
    expect(a.clock!.h["8"]).toBe("meal");
    const b = setSleep(a, 1, 9);
    expect(sleepRange(b.clock!.h, b.clock!.under)).toEqual({ from: 1, to: 9, n: 7, wakes: 0 }); // 8시 식사는 범위 안 · 잔 시간에서는 빠짐
    expect(b.clock!.h["23"]).toBeUndefined();
    expect(b.clock!.h["8"]).toBe("meal"); // 잠 사이 식사는 그대로 두고 밑에 잠을 남긴다
    expect(b.clock!.under).toEqual({ "8": "slp" });
    expect(sleepRange(setSleep(a, 5, 5).clock!.h)).toBeNull();
  });
  it("[안 마셔요] · [없어요]는 그 종류만 비운다", () => {
    const a = paintHour(paintHour(newAnswers(), "caf", 10), "bad", 22);
    expect(clearBrush(a, "caf").clock!.h["10"]).toBeUndefined();
    expect(clearBrush(a, "caf").clock!.bad).toEqual([22]);
    expect(clearBrush(a, "bad").clock!.bad).toEqual([]);
    expect(clearBrush(a, "bad").clock!.h["10"]).toBe("caf");
  });
});

describe("하루 시계로 채운 문항은 다시 묻지 않는다", () => {
  it("시계를 안 칠했으면 수면 시간 · 커피를 묻는다", () => {
    expect(keys(ctx(), "b")).toContain("sleepH5");
    expect(keys(ctx(), "c")).toContain("caf");
  });

  it("잠 n시간 → 수면 시간 구간, 막대에 미리 놓음. 7시간이면 '7~8시간 미만'(3)", () => {
    const a = paintHour(clearClock(newAnswers()), "slp", 0); // 비운 시계에 잠 1칸
    let b = a;
    for (const h of [1, 2, 3, 4, 5, 6]) b = paintHour(b, "slp", h);
    const c = ctx(b);
    expect(clockCounts(clockView(b)).slp).toBe(7);
    expect(keys(c, "b")).toContain("sleepH5"); // 막대에 미리 놓고 보여 준다
    expect(sleepHour(b)).toBe(7);
    expect(lifeEff(c).sleepH5).toBe(3);
    expect(lifeSource(c, "sleepH5")).toEqual({ text: "하루 시계 ‘잠’ 7시간" });
  });

  it("막대에서 고친 시간이 시계보다 먼저고, 시계의 잠을 다시 칠하면 시계를 따른다 (나중에 만진 쪽)", () => {
    const hours = (n: number, a = clearClock(newAnswers())) => Array.from({ length: n }).reduce<typeof a>((x, _, h) => setHour(x, "slp", h, true), a);
    const bar = setSleepHour(hours(7), 5);
    expect([sleepHour(bar), lifeEff(ctx(bar)).sleepH5, lifeSource(ctx(bar), "sleepH5")]).toEqual([5, 1, null]);
    expect(lifeEff(ctx(bar))).not.toHaveProperty("sleepHr"); // 보내는 값은 구간만
    expect(sleepHour(paintHour(bar, "bad", 3))).toBe(5); // 잠이 그대로면 고친 값도 그대로
    const again = setHour(bar, "slp", 7, true);
    expect([sleepHour(again), lifeEff(ctx(again)).sleepH5]).toEqual([6, 2]); // 막대 5시간에 맞춰진 시계에 한 칸 더
    expect(sleepHour(hours(12))).toBe(12);
    expect(sleepHour(newAnswers())).toBeNull();
  });
  it("수면 막대를 바꾸면 앞의 시계도 같은 시간이 된다 — 잠드는 시각은 그대로, 일어나는 시각만", () => {
    const range = (a: CheckAnswers) => sleepRange(a.clock!.h, a.clock!.under);
    const a = setSleep(newAnswers(), 23, 7); // 8시간
    expect(range(setSleepHour(a, 5))).toMatchObject({ from: 23, to: 4, n: 5 });
    expect(range(setSleepHour(a, 10))).toMatchObject({ from: 23, to: 9, n: 10 });
    // 아침 식사 칸은 지우지 않고, 늘렸다 줄이면 처음 시계로 돌아온다
    const meal = paintHour(a, "meal", 8);
    const long = setSleepHour(meal, 10);
    expect([long.clock!.h["8"], range(long)!.n]).toEqual(["meal", 10]);
    expect(setSleepHour(long, 8).clock).toEqual(meal.clock);
    // 중간에 깬 시각은 남는다
    expect(range(setSleepHour(paintHour(a, "slp", 2), 6))).toMatchObject({ from: 23, to: 6, n: 6, wakes: 1 });
    // 보내는 값도 앞뒤가 같다
    const sent = lifeEff(ctx(setSleepHour(a, 5)));
    expect(sent.sleepH5).toBe(1);
    // 시계를 비워 뒀으면 언제 자는지 모르니 그대로 비워 둔다
    expect(setSleepHour(newAnswers(), 6).clock).toEqual(newAnswers().clock);
    // 빈 칸이 모자라도 멈춘다
    let full = setSleep(newAnswers(), 0, 4);
    for (let x = 4; x < 24; x++) full = paintHour(full, "meal", x);
    expect(range(setSleepHour(full, 10))!.n).toBe(4);
  });

  it("잠 구간: 4시간 → 5시간 미만(0) · 5시간 → 5~6시간 미만(1) · 9시간 → 8시간 이상(4)", () => {
    const hours = (n: number) => {
      let a = clearClock(newAnswers());
      for (let h = 0; h < n; h++) a = paintHour(a, "slp", h);
      return lifeEff(ctx(a)).sleepH5;
    };
    expect([hours(4), hours(5), hours(9)]).toEqual([0, 1, 4]);
  });

  it("커피 · 차 칸 수 → 0칸 안 마심(0) · 1~2칸 1~2잔(1) · 3칸 이상 3잔 이상(3), 미리 골라 놓음", () => {
    const cafs = (n: number) => {
      let a = paintHour(clearClock(newAnswers()), "slp", 1); // 시계에 뭔가 칠했는데 커피만 없으면 '안 마심'
      for (let h = 0; h < n; h++) a = paintHour(a, "caf", 8 + h);
      return a;
    };
    expect(lifeEff(ctx(cafs(0))).caf).toBe(0);
    expect(lifeEff(ctx(cafs(2))).caf).toBe(1);
    expect(lifeEff(ctx(cafs(3))).caf).toBe(3);
    expect(keys(ctx(cafs(1)), "c")).toContain("caf"); // 미리 골라 놓고 보여 준다
  });

  it("커피를 직접 고치면 그 답이 먼저고, 시계의 커피를 다시 칠하거나 '안 마셔요'를 누르면 시계를 따른다", () => {
    const one = paintHour(clearClock(newAnswers()), "caf", 9);
    const mine = setLife(one, "caf", 3, ctx(one));
    expect([lifeEff(ctx(mine)).caf, lifeSource(ctx(mine), "caf")]).toEqual([3, null]);
    expect(lifeEff(ctx(paintHour(mine, "slp", 2))).caf).toBe(3); // 커피 칸은 그대로
    expect(lifeEff(ctx(paintHour(mine, "caf", 14))).caf).toBe(1);
    const sleepOnly = paintHour(clearClock(newAnswers()), "slp", 2);
    expect(lifeEff(ctx(clearBrush(setLife(sleepOnly, "caf", 3, ctx(sleepOnly)), "caf"))).caf).toBe(0);
  });

  it("시계를 빈 채로 지웠으면 채울 값이 없어 수면 시간 · 커피를 다시 묻는다", () => {
    const c = ctx(clearClock(newAnswers()));
    expect(keys(c, "b")).toContain("sleepH5");
    expect(lifeEff(c).sleepH5).toBeUndefined();
  });
});

describe("생활 4화면 — 묻는 문항", () => {
  it("식사 시간 질문은 없다 (하루 시계와 겹쳐 뺌 N:55907). 술은 한 질문이다", () => {
    const all = (["a", "b", "c", "d"] as const).flatMap((s) => keys(ctx(), s));
    expect(all).not.toContain("mealReg");
    expect(all.filter((k) => k === "alc")).toHaveLength(1);
  });

  it("화면 구성: 식사 · 소변 / 수면 · 운동 · 스트레스 / 술 · 담배 · 최근 변화 / 평소 몸의 경향 — '대변 모양'은 묻지 않는다 (원문 noStool :59082-59099)", () => {
    expect(keys(ctx(), "a")).toEqual(["mealAmt", "food", "con3"]);
    expect(LIFE_SCREENS[0].title).toBe("식사 · 소변");
    expect(keys(ctx(), "b")).toEqual(["sleepH5", "sleepQ", "ex", "stress5"]);
    expect(keys(ctx(), "c")).toEqual(["alc", "smk", "caf", "chg"]);
  });

  it("만 13세 미만에게는 술 · 담배를 묻지 않는다 (만 13세 이상만)", () => {
    expect(keys(ctx({}, { age: 12 }), "c")).toEqual(["caf", "chg"]);
    expect(keys(ctx({}, { age: 13 }), "c")).toEqual(["alc", "smk", "caf", "chg"]);
  });

  it("평소 몸의 경향: 몸 그림을 끝냈으면 땀 · 갈증 · 입안만 더 묻는다 (몸 그림에서 이미 안 대변 모양 · 추위 · 기력 · 붓기는 제외)", () => {
    expect(keys(ctx(), "d")).toEqual(["con1", "con2", "con5"]);
  });

  it("평소 몸의 경향은 원문처럼 문항 번호 순서로 묻는다 (추위 → 땀 → 갈증 → 기력 → 입안 → 붓기)", () => {
    // 증상은 골랐는데 정도를 아직 안 적어 추위 · 기력 · 붓기 답을 모르는 경우 — 여섯 개를 다 묻는다
    const picks = Object.fromEntries(CORE.filter((x) => ["A01", "K01", "K03", "K04"].includes(x.id)).map((x) => [x.symptomId, {}]));
    const asked = keys(ctx({ body: { none: false, regions: [], picks } }), "d");
    expect(asked).toEqual(["con0", "con1", "con2", "con4", "con5", "con6"]);
  });

  it("앞에서 답한 것은 접어서 보여 준다 — 몸 그림 '변비'를 골랐으면 대변 모양 '단단한 편'", () => {
    const c = ctx({ body: { none: false, regions: [4], picks: { "4.2.1": { since: 1, days: 2, intensity: 3 } } } });
    expect(lifeFold(c, "stool4")).toEqual({ v: 2, src: "몸 그림 ‘변비’" });
    expect(lifeEff(c).stool4).toBe(2);
    // 고객이 직접 고르면 접지 않는다
    expect(lifeFold({ ...c, answers: setLife(c.answers, "stool4", 1, c) }, "stool4")).toBeNull();
  });
});

describe("해당 없으면 한 번에 고르기 (술 · 담배 · 커피 · 최근 변화)", () => {
  it("전부 비었으면 4줄을 채운다: 거의 안 마심 · 아니요 · 안 마심 · 없음", () => {
    const c = ctx();
    const a = fillNone(c, "c");
    expect(lifeEff({ ...c, answers: a })).toMatchObject({ alc: 0, smk: 0, caf: 0, chg: [5] });
  });

  it("술을 '가끔'으로 먼저 골랐으면 술은 그대로, 나머지 3줄만 채운다", () => {
    const c = ctx();
    const picked = setLife(c.answers, "alc", 2, c);
    const a = fillNone({ ...c, answers: picked }, "c");
    expect(lifeEff({ ...c, answers: a })).toMatchObject({ alc: 2, smk: 0, caf: 0, chg: [5] });
  });

  it("하루 시계로 채운 커피는 건드리지 않는다 · 만 13세 미만은 술 · 담배를 채우지 않는다", () => {
    let withClock = clearClock(newAnswers());
    for (const h of [8, 12, 16]) withClock = paintHour(withClock, "caf", h);
    const a = fillNone(ctx(withClock, { age: 10 }), "c");
    expect(a.life).toEqual({ chg: [5] });
    expect(lifeEff(ctx(a, { age: 10 })).caf).toBe(3);
  });
});

describe("생활 답 고치기", () => {
  it("여러 개 고르기: '없음' · '잘 잠'은 혼자 고르는 보기 (다른 것을 빼고, 다른 것을 고르면 풀린다)", () => {
    const c = ctx();
    let a = setLife(c.answers, "chg", 0, c);
    a = setLife(a, "chg", 3, c);
    expect(a.life?.chg).toEqual([0, 3]);
    a = setLife(a, "chg", 5, c);
    expect(a.life?.chg).toEqual([5]);
    a = setLife(a, "chg", 1, c);
    expect(a.life?.chg).toEqual([1]);
    a = setLife(a, "chg", 1, c);
    expect(a.life?.chg).toEqual([]);
  });
});

describe("건강 · 질병", () => {
  it("진단받은 질환을 고르거나 '없음'을 눌러야 다음", () => {
    expect(dxCheck(ctx())).toBe("진단받은 질환을 고르거나 ‘없음’을 눌러 주세요");
    expect(dxCheck(ctx({ health: setDx(newAnswers(), "당뇨").health }))).toBeNull();
  });

  it("'없음'은 혼자 · 다른 질환을 고르면 풀린다", () => {
    let a = setDx(newAnswers(), "없음");
    expect(a.health?.dx).toEqual(["없음"]);
    a = setDx(a, "당뇨");
    a = setDx(a, "고혈압");
    expect(a.health?.dx).toEqual(["당뇨", "고혈압"]);
  });

  it("갑상선 질환을 고르면 종류(항진증 · 저하증 · 결절 · 모름)를 골라야 다음 — 빼면 종류도 지운다", () => {
    let a = setDx(newAnswers(), "갑상선 질환");
    expect(dxCheck(ctx({ health: a.health }))).toBe("갑상선 질환 종류를 골라 주세요");
    a = { ...a, health: { ...a.health!, thy: 1 } };
    expect(dxCheck(ctx({ health: a.health }))).toBeNull();
    a = setDx(a, "갑상선 질환");
    expect(a.health).toMatchObject({ dx: [], thy: null });
  });
});

describe("안전 7문항", () => {
  it("만 19~64세에게는 6문항 (넘어짐은 만 65세 이상만) — 전체 7문항 가운데 나이로 걸러진다", () => {
    expect(safetyList({ age: 36 }).map((q) => q.k)).toEqual(["meds", "diet", "herbx", "allergy", "op2w", "bleed"]);
    expect(safetyList({ age: 70 }).map((q) => q.k)).toEqual(["meds", "diet", "herbx", "allergy", "op2w", "bleed", "fall"]);
  });

  it("비만치료제 문항은 만 13세 미만에게 묻지 않는다", () => {
    expect(safetyList({ age: 12 }).map((q) => q.k)).not.toContain("diet");
    expect(safetyList({ age: null }).map((q) => q.k)).toContain("diet");
  });

  it("모두 답해야 다음 · 모르면 '모름'", () => {
    const c = ctx();
    expect(safetyCheck(c)).toBe("6개 문항이 남았어요 · 모르면 ‘모름’");
    let a = setSafety(c.answers, "meds", 1);
    expect(safetyCheck({ ...c, answers: a })).toBe("5개 문항이 남았어요 · 모르면 ‘모름’");
    a = setAllNo({ ...c, answers: a });
    expect(a.health?.safety.meds).toBe(1); // 이미 고른 줄은 그대로
    expect(a.health?.safety.allergy).toBe(0);
    expect(safetyCheck({ ...c, answers: a })).toBeNull();
  });

  it("몸 그림에서 '멍이 잘 듦'을 골랐으면 멍 · 출혈 문항은 앞에서 '예'로 채운다", () => {
    const c = ctx({ body: { none: false, regions: [6], picks: { "6.5.4": { since: 1, days: 2, intensity: 3 } } } });
    expect(healthEff(c).safety.bleed).toBe(1);
    expect(lifeSource(c, "bleed")).toEqual({ text: "몸 그림 ‘멍이 잘 듦’" });
    // 고객이 직접 고르면 그 값
    expect(healthEff({ ...c, answers: setSafety(c.answers, "bleed", 0) }).safety.bleed).toBe(0);
  });

  it("보내는 데이터: 고른 질환 · 갑상선 종류 · 안전 문항 답이 모두 담긴다 (대상 나이에 보이는 문항만)", () => {
    let a = setDx(newAnswers(), "갑상선 질환");
    a = { ...a, health: { ...a.health!, thy: 2 } };
    a = setSafety(a, "meds", 2);
    a = setSafety(a, "fall", 1); // 만 36세에게는 안 보이는 문항 — 보내지 않는다
    expect(healthEff(ctx(a))).toEqual({ dx: ["갑상선 질환"], thy: 2, safety: { meds: 2 } });
  });

  it("'예' 창에서 고른 자세한 답은 보기 순서대로 담기고, 다시 누르면 빠지고, 다 빼면 남지 않는다", () => {
    let a = setSafety(newAnswers(), "meds", 1);
    a = toggleDetail(toggleDetail(a, "meds", "당뇨약"), "meds", "혈압약");
    expect(healthEff(ctx(a)).detail).toEqual({ meds: ["혈압약", "당뇨약"] });
    a = setSafety(a, "meds", 1); // '예'를 다시 눌러도 그대로
    expect(a.health?.detail).toEqual({ meds: ["혈압약", "당뇨약"] });
    a = toggleDetail(toggleDetail(a, "meds", "혈압약"), "meds", "당뇨약");
    expect(a.health).not.toHaveProperty("detail");
  });

  it("'예'가 아니게 되면 그 문항의 자세한 답만 지운다 (비만치료제는 지금 쓰는지 · 마지막 달도)", () => {
    let a = setSafety(setSafety(newAnswers(), "diet", 1), "allergy", 1);
    a = setDietLast(setDietUse(toggleDetail(toggleDetail(a, "allergy", "견과류"), "diet", "위고비"), "stopped"), 8);
    expect(a.health?.detail).toEqual({ allergy: ["견과류"], diet: ["위고비"], dietUse: "stopped", dietLast: 8 });
    expect(setDietUse(a, "using").health?.detail).toEqual({ allergy: ["견과류"], diet: ["위고비"], dietUse: "using" });
    expect(setSafety(a, "diet", 0).health?.detail).toEqual({ allergy: ["견과류"] });
    // 만 12세에게는 안 보이는 문항 — 자세한 답도 보내지 않는다
    expect(healthEff({ ...ctx(a), age: 12 }).detail).toEqual({ allergy: ["견과류"] });
  });
});
