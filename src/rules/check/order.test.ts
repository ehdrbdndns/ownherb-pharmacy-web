// 체크 순서 규칙 모듈 단위 시험 (티켓 #109). 기대값은 새 기준 문서의 순서 · 규칙에서 손으로 적었다 (노트 01 · N:59020 · N:1853-1854).
import type { CheckAnswers } from "../../api/check";
import { answerPick, setEtc, toggleUrgent, togglePick } from "./body";
import { clearClock, paintHour, setAllNo, setDx, setSafety, setThy } from "./life";
import { CHECK_STEPS, canNext, checkScreens, firstIncomplete, newAnswers, nextScreen, prevScreen, progressOf, resumeAt, skipChkTo, submitError, syncPri, type CheckContext, type StepDef } from "./order";
import { BOWEL, COLD_HOT } from "./symptoms";

const TODAY = "2026-12-14";
const ctx = (a: Partial<CheckAnswers> = {}, consented = true): CheckContext => ({ answers: { ...newAnswers(), ...a }, consented, today: TODAY });
const ids = (c: CheckContext, steps?: StepDef[]) => checkScreens(c, steps).map((s) => s.id);

/** 1990-05-01생 남자, 불편한 곳으로 시작 (여자 만 15~55세에게는 생리 · 임신 화면이 더 붙는다 — branches.test.ts) */
const ADULT: Partial<CheckAnswers> = { birth: "19900501", sex: "남", height: 174, weight: 72, start: "body" };
const full = { since: 2, days: 3, intensity: 7 };
/** 1순위 고민 뒤 ~ 확인 앞: 하루 시계 · 생활 4화면 · 건강 · 안전 (#110) */
const TAIL = ["clock", "clock:meal", "clock:caf", "clock:bad", "life:a", "life:b", "life:c", "life:d", "dx", "safety"];
/** 건강 · 질병 · 안전 7문항을 다 답한 답 (만 36세) */
const HEALTHY = setAllNo({ answers: setDx(newAnswers(), "없음"), age: 36, sex: "여" }).health;

describe("체크 순서 — 불편한 곳으로 시작", () => {
  it("동의 전: 대상 → 생년월일 → 앱 동의 → 기본정보 → 무엇부터 → 몸 그림 → 부위마다 증상 · 증상마다 언제부터 · 며칠 · 하루 중 언제 · 강도 → 다른 부위는 어떠세요? → 1순위 고민 → 확인", () => {
    const c = ctx({ ...ADULT, body: { none: false, regions: [0, 6], picks: { "0.0.0": {}, "6.1.0": {} } } }, false);
    expect(ids(c)).toEqual([
      "who",
      "birth",
      "consent",
      "basic",
      "start",
      "body",
      "region:0",
      "deep:0.0.0", // 증상마다 한 화면 (사용자 결정 2026-12-21)
      "region:6",
      "deep:6.1.0",
      "more",
      "map", // #134 몸 그림 확인 — 앞으로 갈 때는 CheckPage가 건너뛴다
      "pri",
      ...TAIL,
      "review",
    ]);
  });

  it("앱 동의를 이미 했으면 동의 화면이 없다 (처음 한 번만)", () => {
    expect(ids(ctx(ADULT, true))).not.toContain("consent");
    expect(ids(ctx(ADULT, false))).toContain("consent");
  });

  it("'불편한 곳 없어요'면 부위 · 증상 · 1순위 고민 화면 없이 확인으로 간다", () => {
    const c = ctx({ ...ADULT, body: { none: true, regions: [], picks: {} } });
    expect(ids(c)).toEqual(["who", "birth", "basic", "start", "body", ...TAIL, "review"]);
  });

  it("고른 증상이 하나면 1순위 고민을 묻지 않고 그 증상 · 강도로 정한다", () => {
    const body = { none: false, regions: [0], picks: { "0.0.0": { ...full, intensity: 6 } } };
    expect(ids(ctx({ ...ADULT, body }))).not.toContain("pri");
    expect(syncPri({ ...newAnswers(), ...ADULT, body })).toEqual({ id: "0.0.0", value: 6 });
  });

  it("추위 · 더위는 '어느 쪽', 대변 불편은 '대변 모양'을 더 묻는다", () => {
    const c = ctx({ ...ADULT, body: { none: false, regions: [6, 4], picks: { "6.2.0": {}, "4.2.0": {} } } });
    const s = ids(c);
    expect(s.slice(s.indexOf("region:6"), s.indexOf("more"))).toEqual([
      "region:6",
      "deep:6.2.0",
      "deep:6.2.0:more",
      "region:4",
      "deep:4.2.0",
      "deep:4.2.0:more",
    ]);
  });

  it("고민 분야로 시작하면 몸 그림 제목이 '그 밖에 불편한 곳'이다", () => {
    const goal = checkScreens(ctx({ ...ADULT, start: "goal" })).find((s) => s.id === "body");
    const body = checkScreens(ctx(ADULT)).find((s) => s.id === "body");
    expect(goal?.title).toBe("그 밖에 불편한 곳");
    expect(body?.title).toBe("어디가 불편하세요?");
  });
});

describe("다음으로 가기 (답해야 다음)", () => {
  it("생년월일은 맞는 8자리 날짜여야 한다 (없는 날 · 미래는 안 됨)", () => {
    expect(canNext(ctx({ birth: "1990050" }), "birth").ok).toBe(false);
    expect(canNext(ctx({ birth: "19900231" }), "birth").ok).toBe(false);
    expect(canNext(ctx({ birth: "20261215" }), "birth").ok).toBe(false);
    expect(canNext(ctx({ birth: "19900501" }), "birth").ok).toBe(true);
  });

  it("앱 동의는 필수 셋을 해야 다음 (동의 기록이 있어야)", () => {
    expect(canNext(ctx(ADULT, false), "consent")).toEqual({ ok: false, reason: "필수 동의 3개가 남았어요" }); // 원문 ikCan 기본 — 화면과 같은 말 (#135 consentVerdict)
    expect(nextScreen(ctx(ADULT, true), "birth")).toBe("basic");
  });

  it("몸 그림은 건너뛸 수 없다: 부위를 고르거나 '불편한 곳 없어요'", () => {
    expect(canNext(ctx(ADULT), "body")).toEqual({ ok: false, reason: "불편한 부위를 고르거나 '불편한 곳 없어요'를 눌러 주세요" });
    expect(canNext(ctx({ ...ADULT, body: { none: true, regions: [], picks: {} } }), "body").ok).toBe(true);
    expect(canNext(ctx({ ...ADULT, body: { none: false, regions: [2], picks: {} } }), "body").ok).toBe(true);
  });

  it("고른 부위에서 고를 증상이 없으면 그대로 다음 — 원문 '고를 것 없음 · 다음' (b81SymNext :22184 · :22214, #135)", () => {
    const c = ctx({ ...ADULT, body: { none: false, regions: [2, 6], picks: {} } });
    expect(canNext(c, "region:2").ok).toBe(true);
    expect(nextScreen(c, "region:2")).toBe("region:6");
    expect(canNext(ctx({ ...ADULT, body: { none: false, regions: [2], picks: { "2.3.1": {} } } }), "region:2").ok).toBe(true);
  });

  it("증상 자세히 머리 · 막힘 안내는 원문 b81 ask (:22186-22193)", () => {
    const c = ctx({ ...ADULT, body: { none: false, regions: [0], picks: { "0.0.0": {}, "0.0.1": {} } } });
    const s = checkScreens(c).filter((x) => x.step === "deep");
    // 원문대로 제목은 몸 그림 그대로, 아래 줄에 증상 이름 (사용자 결정(2026-12-30))
    expect(s.map((x) => x.sub)).toEqual([
      { name: "두통", count: "머리 · 얼굴 · 증상 1 / 2" },
      { name: "편두통(한쪽 머리)", count: "머리 · 얼굴 · 증상 2 / 2" },
    ]);
    expect(canNext(c, "deep:0.0.0")).toEqual({ ok: false, reason: "지난 7일 중 며칠 있었는지 골라 주세요" });
    expect(canNext(ctx({ ...ADULT, body: { none: false, regions: [0], picks: { "0.0.0": { days: 2 }, "0.0.1": {} } } }), "deep:0.0.0")).toEqual({ ok: false, reason: "얼마나 불편한지 1~10에서 골라 주세요" });
    expect(s[0]).toMatchObject({ title: "어디가 불편하세요?", region: 0 });
  });

  it("증상 자세히는 답해야 다음: 며칠 1~4 · 강도 1~10 — 언제부터는 막지 않는다 (원문 must :55979)", () => {
    const at = (a: object) => ctx({ ...ADULT, body: { none: false, regions: [0], picks: { "0.0.0": a } } });
    expect(canNext(at({ days: 2, intensity: 5 }), "deep:0.0.0").ok).toBe(true); // 언제부터 없이도
    expect(canNext(at({ since: 4, days: 2, intensity: 5 }), "deep:0.0.0").ok).toBe(true);
    expect(canNext(at({ days: 0, intensity: 5 }), "deep:0.0.0").ok).toBe(false);
    expect(canNext(at({ days: 4, intensity: 0 }), "deep:0.0.0").ok).toBe(false);
    expect(canNext(at({ days: 4, intensity: 10 }), "deep:0.0.0").ok).toBe(true);
  });

  it("증상 자세히에 하루 중 언제는 없다 — 한 화면에 끝내려 (사용자 결정 2026-12-21, 원문 b81 ask :22189 · pdeep :32807에는 없음)", () => {
    const at = (a: object) => ctx({ ...ADULT, body: { none: false, regions: [0], picks: { "0.0.0": a } } });
    expect(ids(at({})).some((x) => x.startsWith("tod:"))).toBe(false);
  });


  it("다른 부위는 어떠세요?: 부위를 골랐을 때만 (없어요면 없음), 제목은 몸 그림과 같다", () => {
    const body = { none: false, regions: [0], picks: { "0.0.0": full } };
    const more = checkScreens(ctx({ ...ADULT, body })).find((x) => x.id === "more");
    expect(more?.title).toBe("어디가 불편하세요?");
    expect(checkScreens(ctx({ ...ADULT, start: "goal", body })).find((x) => x.id === "more")?.title).toBe("그 밖에 불편한 곳");
    expect(ids(ctx({ ...ADULT, body: { none: true, regions: [], picks: {} } }))).not.toContain("more");
  });
});

describe("1순위 고민", () => {
  const two = { none: false, regions: [0, 6], picks: { "0.0.0": { ...full, intensity: 4 }, "6.1.0": { ...full, intensity: 9 } } };

  it("고른 증상이 둘 이상이면 고르게 하고, 값은 그 증상의 강도(1~10)를 그대로 쓴다", () => {
    expect(syncPri({ ...newAnswers(), ...ADULT, body: two })).toBeNull();
    expect(syncPri({ ...newAnswers(), ...ADULT, body: two, priority: { id: "6.1.0", value: 0 } })).toEqual({ id: "6.1.0", value: 9 });
  });

  it("고른 증상을 빼면 1순위 고민도 풀린다", () => {
    const one = { none: false, regions: [0, 6], picks: { "0.0.0": full, "6.1.0": full, "6.6.0": full } };
    const without = { ...one, picks: { "0.0.0": full, "6.1.0": full } };
    expect(syncPri({ ...newAnswers(), ...ADULT, body: without, priority: { id: "6.6.0", value: 7 } })).toBeNull();
  });

  it("하나일 때 저절로 정한 1순위 고민은 증상을 더 고르면 풀려서 다시 고르게 한다", () => {
    let a: CheckAnswers = { ...newAnswers(), ...ADULT };
    a = answerPick(togglePick(a, "0.0.0"), "0.0.0", { ...full, intensity: 4 });
    expect(a.priority).toEqual({ id: "0.0.0", value: 4 });
    a = togglePick(a, "6.1.0");
    expect(a.priority).toBeNull();
  });

  it("값이 1~10 밖이면 보낼 수 없다", () => {
    const base = { ...ADULT, body: two };
    const ok = ctx({ ...base, priority: { id: "6.1.0", value: 9 }, health: HEALTHY });
    expect(submitError(ok)).toBeNull();
    expect(submitError(ctx({ ...base, priority: { id: "6.1.0", value: 0 }, health: HEALTHY }))).toBe("가장 불편한 것 하나를 골라 주세요");
    expect(submitError(ctx({ ...base, priority: { id: "6.1.0", value: 11 }, health: HEALTHY }))).toBe("가장 불편한 것 하나를 골라 주세요");
  });
});

describe("옮기기 · 이어서 하기", () => {
  const body = { none: false, regions: [0], picks: { "0.0.0": { since: 1 } } };

  it("다음 · 이전은 보이는 화면 순서를 따른다 (첫 화면의 이전은 없음)", () => {
    const c = ctx({ ...ADULT, body });
    expect(nextScreen(c, "start")).toBe("body");
    expect(nextScreen(c, "deep:0.0.0")).toBe("more");
    expect(nextScreen(c, "more")).toBe("map");
    expect(nextScreen(c, "map")).toBe("clock");
    expect(prevScreen(c, "clock")).toBe("map");
    expect(nextScreen(c, "safety")).toBe("review");
    expect(prevScreen(c, "body")).toBe("start");
    expect(prevScreen(c, "birth")).toBe("who");
    expect(prevScreen(c, "who")).toBeNull();
  });

  it("저장한 자리로 돌아오되, 그 앞에 덜 된 화면이 있으면 거기서 시작한다", () => {
    expect(resumeAt(ctx({ ...ADULT, body, at: "deep:0.0.0" }))).toBe("deep:0.0.0");
    expect(resumeAt(ctx({ ...ADULT, body, at: "more" }))).toBe("deep:0.0.0");
    expect(resumeAt(ctx({ ...ADULT, body, at: "없는-화면" }))).toBe("deep:0.0.0");
    expect(resumeAt(ctx({}))).toBe("birth");
  });

  it("덜 된 첫 화면 (확인에서 고친 뒤 돌아갈 곳): 다 됐으면 확인", () => {
    expect(firstIncomplete(ctx({ ...ADULT, body }))).toBe("deep:0.0.0");
    expect(firstIncomplete(ctx({ ...ADULT, body: { none: true, regions: [], picks: {} } }))).toBe("dx");
    expect(firstIncomplete(ctx({ ...ADULT, body: { none: true, regions: [], picks: {} }, health: HEALTHY }))).toBe("review");
  });
});

describe("단계 더하기 — 갈래 · 나이 · 성별 · 대상 조건 (다음 티켓 #110 · #111 · #112가 쓰는 자리)", () => {
  const steps: StepDef[] = [
    { step: "birth" },
    { step: "kid-consent", when: { target: ["kid"], maxAge: 14 } },
    { step: "goal-card", when: { branch: "goal" } },
    { step: "period", when: { sex: "여", minAge: 8 } },
    { step: "teen-preg", when: { sex: "여", minAge: 15, maxAge: 19 } },
    { step: "review" },
  ];

  it("조건에 맞는 단계만 보인다", () => {
    expect(ids(ctx({ birth: "19900501", sex: "여", start: "body" }), steps)).toEqual(["birth", "period", "review"]);
    expect(ids(ctx({ birth: "20100101", sex: "여", start: "goal" }), steps)).toEqual(["birth", "goal-card", "period", "teen-preg", "review"]);
    expect(ids(ctx({ birth: "20150101", sex: "남", start: "body", target: "kid" }), steps)).toEqual(["birth", "kid-consent", "review"]);
  });

  it("나이 · 성별을 모르면(아직 안 답함) 나이 · 성별 조건 단계는 숨긴다", () => {
    expect(ids(ctx({ start: "goal" }), steps)).toEqual(["birth", "goal-card", "review"]);
  });

  it("show로 다른 조건도 걸 수 있다", () => {
    const withShow: StepDef[] = [{ step: "birth" }, { step: "only-tall", show: (f) => (f.answers.height ?? 0) >= 180 }];
    expect(ids(ctx({ height: 181 }), withShow)).toEqual(["birth", "only-tall"]);
    expect(ids(ctx({ height: 170 }), withShow)).toEqual(["birth"]);
  });
});

describe("체크 순서 — 하루 시계 · 생활 4화면 · 건강 · 안전 (#110)", () => {
  const oneSym = { none: false, regions: [0], picks: { "0.0.0": { ...full, intensity: 6 } } };

  it("1순위 고민 뒤: 하루 시계 → 생활 4화면 → 건강 · 질병 → 안전 7문항 → 확인 (하루 시계는 생활 앞)", () => {
    const s = ids(ctx({ ...ADULT, body: oneSym }));
    expect(s.slice(s.indexOf("deep:0.0.0") + 1)).toEqual(["more", "map", "clock", "clock:meal", "clock:caf", "clock:bad", "life:a", "life:b", "life:c", "life:d", "dx", "safety", "review"]);
  });

  it("'불편한 곳 없어요'여도 하루 시계 · 생활 · 건강 · 안전은 묻는다", () => {
    const s = ids(ctx({ ...ADULT, body: { none: true, regions: [], picks: {} } }));
    expect(s.slice(s.indexOf("body") + 1)).toEqual(["clock", "clock:meal", "clock:caf", "clock:bad", "life:a", "life:b", "life:c", "life:d", "dx", "safety", "review"]);
  });

  it("하루 시계 · 생활 화면은 비워 둬도 넘어간다 (빈 칸은 상담 때 한약사가 여쭤봄)", () => {
    const c = ctx({ ...ADULT, body: oneSym });
    for (const id of ["clock", "life:a", "life:b", "life:c", "life:d"]) expect(canNext(c, id).ok).toBe(true);
  });

  it("건강 · 질병은 질환(또는 '없음')을 골라야 다음, 안전 문항은 모두 답해야 다음", () => {
    const c = ctx({ ...ADULT, body: oneSym });
    expect(canNext(c, "dx")).toEqual({ ok: false, reason: "진단받은 질환을 고르거나 ‘없음’을 눌러 주세요" });
    const withDx = ctx({ ...ADULT, body: oneSym, health: setDx(newAnswers(), "없음").health });
    expect(canNext(withDx, "dx").ok).toBe(true);
    expect(canNext(withDx, "safety")).toEqual({ ok: false, reason: "6개 문항이 남았어요 · 모르면 ‘모름’" });
    const done = setAllNo({ answers: { ...withDx.answers }, age: 36, sex: "여" });
    expect(canNext(ctx({ ...ADULT, body: oneSym, health: done.health }), "safety").ok).toBe(true);
  });

  it("보내기 전 검사: 질환 · 안전 문항이 비었으면 보낼 수 없다", () => {
    const base = { ...ADULT, body: oneSym };
    expect(submitError(ctx(base))).toBe("진단받은 질환을 고르거나 ‘없음’을 눌러 주세요");
    let a: CheckAnswers = { ...newAnswers(), ...base };
    a = setDx(a, "당뇨");
    expect(submitError({ answers: a, consented: true, today: TODAY })).toBe("6개 문항이 남았어요 · 모르면 ‘모름’");
    a = setAllNo({ answers: a, age: 36, sex: "여" });
    expect(submitError({ answers: a, consented: true, today: TODAY })).toBeNull();
    a = setThy(setDx(a, "갑상선 질환"), 0);
    expect(submitError({ answers: a, consented: true, today: TODAY })).toBeNull();
    a = setSafety(a, "meds", 1);
    expect(submitError({ answers: a, consented: true, today: TODAY })).toBeNull();
  });

  it("하루 시계를 칠했어도 화면 순서는 그대로 (숨기는 것은 문항이다)", () => {
    const a = paintHour(clearClock({ ...newAnswers(), ...ADULT, body: oneSym }), "slp", 1);
    expect(ids({ answers: a, consented: true, today: TODAY })).toContain("life:b");
  });
});

describe("바로 진료가 먼저인 증상 · 그 밖에 · 직접 쓰기 — 부위 화면 통과 (#110)", () => {
  const regionOnly = (a: CheckAnswers) => ctx({ ...ADULT, body: a.body });

  it("증상 없이 위험 신호 증상만 골랐어도 그 부위는 넘어간다 (자세히 묻는 화면은 없다)", () => {
    const a = toggleUrgent({ ...newAnswers(), ...ADULT }, "2.w.0");
    expect(canNext(regionOnly(a), "region:2").ok).toBe(true);
    expect(ids(regionOnly(a))).toEqual(expect.arrayContaining(["region:2"]));
    expect(ids(regionOnly(a)).some((x) => x.startsWith("since:"))).toBe(false);
  });

  it("그 밖에 · 직접 쓰기로 적은 부위도 넘어간다", () => {
    const a = setEtc({ ...newAnswers(), ...ADULT }, 0, "눈이 자주 시려요");
    expect(canNext(regionOnly(a), "region:0").ok).toBe(true);
  });
});

describe("진행 칸 (#134 — 원문 posN :54509-54529처럼 단계로 센다)", () => {
  it("몸 그림(부위 · 증상 · 다른 부위 · 확인)은 한 칸 — 부위 · 증상을 골라도 N이 그대로", () => {
    const none = ctx({ ...ADULT, body: { none: false, regions: [], picks: {} } });
    const many = ctx({ ...ADULT, body: { none: false, regions: [0, 6], picks: { "0.0.0": {}, "6.1.0": {} } } });
    expect(progressOf(many, "body").total).toBe(progressOf(none, "body").total);
    const n = progressOf(many, "body").n;
    for (const id of ["region:0", "deep:0.0.0", "deep:6.1.0", "more", "map"]) expect(progressOf(many, id)).toEqual(progressOf(many, "body"));
    expect(progressOf(many, "review")).toEqual({ n: progressOf(many, "review").total, total: progressOf(many, "review").total });
    expect(progressOf(many, "clock").n).toBe(n + 2);
  });
  it("1순위 고민은 숨어 있어도 제 칸으로 센다 (원문 :54513-54514 — 보이면 그 번호, 안 보이면 다음 단계가 한 칸 건너뜀)", () => {
    const one = ctx({ ...ADULT, body: { none: false, regions: [0], picks: { "0.0.0": {} } } });
    const two = ctx({ ...ADULT, body: { none: false, regions: [0, 6], picks: { "0.0.0": {}, "6.1.0": {} } } });
    expect(checkScreens(one).some((s) => s.id === "pri")).toBe(false);
    expect(progressOf(two, "pri").n).toBe(progressOf(two, "body").n + 1);
    expect(progressOf(one, "clock")).toEqual(progressOf(two, "clock"));
  });
  it("문을 고르기 전에는 분야 문으로, 분야는 없으면 소화로 센다 (원문 :54511-54512 — door가 없을 때만 'goal')", () => {
    const goal = ctx({ ...ADULT, start: "goal", goal: "소화" });
    const none = ctx({ ...ADULT, start: null });
    expect(progressOf(none, "start").total).toBe(progressOf(goal, "clock").total);
  });
  it("몸 문은 몸 문대로 센다 — 분야 · 분야 체크를 세지 않아 시작 → 몸 그림 번호가 건너뛰지 않는다 (#134 인계 2, 원문 ikVis :59103-59105)", () => {
    const body = ctx({ ...ADULT, start: "body" });
    const goal = ctx({ ...ADULT, start: "goal", goal: "소화" });
    expect(progressOf(body, "body").n).toBe(progressOf(body, "start").n + 1);
    expect(progressOf(body, "clock").total).toBeLessThan(progressOf(goal, "clock").total);
  });
  it("분야 체크와 그 자세히는 한 번호 (원문 pdeep :54512 · :54523)", () => {
    const c = ctx({ ...ADULT, start: "goal", goal: "소화", body: { none: false, regions: [], picks: { "2.3.0": { fromGoalCheck: true } } } });
    expect(progressOf(c, "deep:2.3.0").n).toBe(progressOf(c, "goal-check").n);
    expect(progressOf(c, "body").n).toBe(progressOf(c, "goal-check").n + 1);
  });
  it("확인 화면 전에는 N-1까지만 (원문 :54525)", () => {
    const c = ctx({ ...ADULT, sex: "남" });
    const list = checkScreens(c).map((s) => s.id);
    const { total } = progressOf(c, "review");
    for (const id of list.slice(0, -1)) expect(progressOf(c, id).n, id).toBeLessThanOrEqual(total - 1);
    expect(progressOf(c, "review").n).toBe(total);
  });
  it("동의를 마쳐 동의 화면이 빠져도 N이 그대로 (원문 posN은 동의 단계를 늘 센다)", () => {
    expect(progressOf(ctx(ADULT, true), "basic")).toEqual(progressOf(ctx(ADULT, false), "basic"));
  });
  it("생리 · 임신 · 수유는 한 화면 한 칸 — 임신 '예'로 질문이 줄어도 N이 그대로", () => {
    const W = { ...ADULT, sex: "여" as const };
    const a = ctx(W);
    const b = ctx({ ...W, preg: { now: 1 } });
    expect(checkScreens(b).length).toBe(checkScreens(a).length);
    expect(progressOf(b, "mens").total).toBe(progressOf(a, "mens").total);
  });
});

describe("제목 · 도움말 — 원문 최종 휴대폰 화면 (#135 2차 다시 견줌)", () => {
  const scr = (c: CheckContext, id: string) => checkScreens(c).find((s) => s.id === id)!;
  const GOAL: Partial<CheckAnswers> = { birth: "19900501", sex: "여", height: 162, weight: 56, start: "goal", goal: "소화" };

  it("분야 카드: '무엇부터 이야기할까요?' · 도움말 없음 (원문 ik-goal 한 화면)", () => {
    const s = scr(ctx(GOAL), "goal");
    expect(s.title).toBe("무엇부터 이야기할까요?");
    expect(s.lead).toBeUndefined();
  });

  it("건강 · 질병: 제목 '진단받은 질환 · 해당하는 것 모두' (원문 :36210) · 머리 '건강 · 질병'", () => {
    const s = scr(ctx(ADULT), "dx");
    expect(s.title).toBe("진단받은 질환 · 해당하는 것 모두");
    expect(s.eyebrow).toBe("건강 · 질병");
  });

  it("분야 문의 몸 그림: '그 밖에 불편한 곳' · 도움말 '어디가 불편하세요?' (원문 ik-k10-map)", () => {
    expect(scr(ctx(GOAL), "body").lead).toBe("어디가 불편하세요?");
  });

  it("부위 화면 · 생활 b · c: 원문 최종 화면에 그려지지 않는 도움말은 없다", () => {
    const c = ctx({ ...ADULT, body: { none: false, regions: [0], picks: {} } });
    expect(scr(c, "region:0").lead).toBeUndefined();
    expect(scr(c, "region:0")).toMatchObject({ title: "어디가 불편하세요?", sub: { name: "머리 · 얼굴", count: "부위 1 / 1" } });
    expect(scr(c, "life:b").lead).toBeUndefined();
    expect(scr(c, "life:c").lead).toBeUndefined();
    expect(scr(c, "life:a").lead).toBe("평소 모습에 가장 가까운 것을 골라 주세요.");
    expect(scr(c, "life:d").lead).toBe("평소 모습에 가장 가까운 것을 하나씩 골라 주세요.");
  });

  it("생리 · 임신 · 수유: 제목 · 도움말 (원문 dxf :36573)", () => {
    expect(scr(ctx(GOAL), "mens")).toMatchObject({ title: "생리 · 임신 · 수유", lead: "모르면 ‘모름’을 골라 주세요." });
  });

  it("고른 증상 자세히: 한 증상에 한 화면 (원문 L1 pdeep :32807) — 제목 '고른 증상 자세히' · 아래에 고른 칸 이름 · 분야 · 번호 (사용자 결정(2026-12-30))", () => {
    const c = ctx({ ...GOAL, body: { none: true, regions: [], picks: { "2.3.0": { fromGoalCheck: true }, "2.3.3": { fromGoalCheck: true } } } });
    const deep = checkScreens(c).filter((x) => x.unit === "goal-check" && x.step !== "goal-check");
    expect(deep.map((x) => x.id)).toEqual(["deep:2.3.0", "deep:2.3.3"]);
    expect(deep[0].title).toBe("고른 증상 자세히");
    expect(deep[0].sub).toMatchObject({ name: "식후 더부룩함", goal: "소화·숙취", at: [1, 2] });
    expect(deep[1].sub).toMatchObject({ name: "신물이 올라옴", at: [2, 2] }); // 갈래로 고른 것은 증상 이름
    // 답해야 다음: 며칠 · 얼마나 (언제부터는 막지 않음 — 원문 must :55979)
    expect(canNext(c, "deep:2.3.0")).toEqual({ ok: false, reason: "지난 7일 중 며칠 있었는지 골라 주세요" });
    const d = ctx({ ...GOAL, body: { none: true, regions: [], picks: { "2.3.0": { fromGoalCheck: true, days: 2 } } } });
    expect(canNext(d, "deep:2.3.0")).toEqual({ ok: false, reason: "얼마나 불편한지 1~10에서 골라 주세요" });
    const e = ctx({ ...GOAL, body: { none: true, regions: [], picks: { "2.3.0": { fromGoalCheck: true, days: 2, intensity: 4 } } } });
    expect(canNext(e, "deep:2.3.0").ok).toBe(true);
  });
});

describe("분야 추가 확인 · 증상 화면 배치 (사용자 결정 2026-12-21)", () => {
  const G: Partial<CheckAnswers> = { birth: "19900501", sex: "여", height: 162, weight: 56, start: "goal", goal: "소화" };
  it("분야 추가 확인: 제목은 '분야 추가 확인' (원문 ik-chk · 사용자 결정(2026-12-30))", () => {
    const s = checkScreens(ctx({ ...G, body: { none: true, regions: [], picks: {} } })).find((x) => x.step === "goal-check")!;
    expect(s).toMatchObject({ title: "분야 추가 확인" });
    expect(s.eyebrow).toBeUndefined();
  });
  it("넷째 질문(추위 · 더위 방향 · 대변 모양)은 같은 증상의 다음 화면 — 윗줄 · 제목은 그대로", () => {
    for (const id of [COLD_HOT, BOWEL]) {
      const c = ctx({ ...G, body: { none: true, regions: [], picks: { [id]: { fromGoalCheck: true, days: 2, intensity: 4 } } } });
      const deep = checkScreens(c).filter((x) => x.step === "deep");
      expect(deep.map((x) => x.id)).toEqual([`deep:${id}`, `deep:${id}:more`]);
      expect(deep[1].title).toBe(deep[0].title);
      expect(deep[1].sub).toEqual(deep[0].sub);
      expect(canNext(c, `deep:${id}`).ok).toBe(true);
      expect(canNext(c, `deep:${id}:more`).ok).toBe(false);
    }
  });
});

describe("이 단계 건너뛰기 — 분야 추가 확인 · 고른 증상 자세히 (원문 pro56Skip :20294 · :26850)", () => {
  const GOAL: Partial<CheckAnswers> = { birth: "19900501", sex: "여", height: 162, weight: 56, start: "goal", goal: "소화", body: { none: true, regions: [], picks: { "2.3.0": { fromGoalCheck: true } } } };
  it("건너뛰면 자세히 화면이 막지 않는다 (상담 때 한약사와)", () => {
    const sid = "deep:2.3.0";
    expect(canNext(ctx(GOAL), sid).ok).toBe(false);
    expect(canNext(ctx({ ...GOAL, skipChk: true }), sid)).toEqual({ ok: true });
  });
  it("건너뛴 뒤 갈 곳: 분야 체크 묶음 다음 화면 (몸 그림)", () => {
    expect(skipChkTo(ctx({ ...GOAL, skipChk: true }))).toBe("body");
  });
});

describe("생리 · 임신 · 수유 — 한 화면에서 원문 순서대로 막는다 (원문 :36652-36655 · 사용자 결정(2026-12-30))", () => {
  const W: Partial<CheckAnswers> = { birth: "19900501", sex: "여", height: 162, weight: 56, start: "body", body: { none: true, regions: [], picks: {} } };
  const why = (a: Partial<CheckAnswers>) => {
    const r = canNext(ctx({ ...W, ...a }), "mens");
    return r.ok ? null : r.reason;
  };
  const NO = { now: 0, plan: 0, lact: 0, ivf: 0, maybe: 0 } as const;
  const ALL = { lmp: "2026-12-01", col: 1, clot: 0 };
  it("생리 양 → 시작일 → 색 · 덩어리 → 임신 순서", () => {
    expect(why({ preg: NO })).toBe("생리 양을 골라 주세요 · 생리가 없으면 ‘없음’");
    expect(why({ mens: 2, preg: NO })).toBe("마지막 생리 시작일을 고르거나 ‘모름’을 눌러 주세요");
    expect(why({ mens: 2, mensDetail: { lmp: "unknown" }, preg: NO })).toBe("생리 2문항이 남았어요");
    expect(why({ mens: 2, mensDetail: { lmp: "unknown", col: 1 }, preg: NO })).toBe("생리 1문항이 남았어요");
    expect(why({ mens: 2, mensDetail: ALL })).toBe("임신 · 수유 5문항이 남았어요 · 모르면 ‘모름’");
    expect(why({ mens: 2, mensDetail: ALL, preg: NO })).toBeNull();
  });
  it("생리 '없음'이면 자세히는 묻지 않는다", () => {
    expect(why({ mens: 0, preg: NO })).toBeNull();
  });
  it("미래 날짜는 받지 않는다 (원문 date max = 오늘)", () => {
    expect(why({ mens: 2, mensDetail: { ...ALL, lmp: "2026-12-20" }, preg: NO })).toBe("마지막 생리 시작일을 고르거나 ‘모름’을 눌러 주세요");
  });
});

describe("합친 화면 — 나뉘어 있던 옛 자리에서 멈춘 답은 합친 화면으로 이어진다", () => {
  const at = (id: string, a: Partial<CheckAnswers> = {}) => {
    const c = ctx({ birth: "19900501", sex: "여", height: 162, weight: 56, start: "goal", goal: "다이어트", body: { none: true, regions: [], picks: {} }, ...a, at: id });
    // 앞 화면을 모두 답한 것으로 보려고 합친 두 화면만 남긴다
    return resumeAt(c, CHECK_STEPS.filter((d) => d.step === "extra-safety" || d.step === "period-preg"));
  };
  it("mens:* · preg:* → mens, extra:* → extra", () => {
    const done = { extra: { purge: 0 as const } };
    for (const id of ["mens", "mens:lmp", "mens:clot", "preg:now", "preg:maybe"]) expect(at(id, done), id).toBe("mens");
    expect(at("extra:purge", done)).toBe("extra");
  });
});
