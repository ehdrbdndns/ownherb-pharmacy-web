// 체크 대상 고르기 규칙 (#130) — '누가 상담받으세요?'. 기대값은 원문 v12.18 :24067 · :24080-24115 · G-ik2 :35040-35053 · 아이 길 :56990-57026에서 손으로 적었다.
import type { CheckAnswers } from "../../api/check";
import { canNext, checkScreens, newAnswers, type CheckContext } from "./order";
import { forTarget, kidNameError, otherInputError } from "./target";

const TODAY = "2026-12-14";
const ctx = (a: Partial<CheckAnswers> = {}, guardianOk = false): CheckContext => ({ answers: { ...newAnswers(), ...a }, consented: true, today: TODAY, guardianOk });
const ids = (c: CheckContext) => checkScreens(c).map((s) => s.id);

describe("누가 상담받으세요? — 체크 맨 앞", () => {
  it("첫 화면은 대상 고르기 (원문 제목 · 도움말 :24067)", () => {
    const [first] = checkScreens(ctx());
    expect(first).toMatchObject({ id: "who", step: "who", title: "누가 상담받으세요?", lead: "상담받으실 분이 직접 와서, 그분 입장에서 답해요." });
  });

  it("아이 대상이어도 제목 앞에 '아이: '를 붙이지 않는다 (원문 :28310 who 뺌)", () => {
    expect(checkScreens(ctx({ target: "kid" }))[0].title).toBe("누가 상담받으세요?");
  });

  it("본인은 바로 다음 (원문 기본 rel 'self' :2805)", () => {
    expect(canNext(ctx(), "who")).toEqual({ ok: true });
  });

  it("아이는 '만 14세 미만인가요?'를 골라야 다음 (원문 :57002)", () => {
    expect(canNext(ctx({ target: "kid" }), "who")).toEqual({ ok: false, reason: "아이가 만 14세 미만인지 골라 주세요" });
    expect(canNext(ctx({ target: "kid", under14: false }), "who")).toEqual({ ok: true });
  });

  it("따로 '만 14세 미만인가요?' 화면은 없다 — 대상 화면 안에서 묻는다", () => {
    expect(ids(ctx({ target: "kid" }))).not.toContain("kid-age");
  });

  it("아이 · 만 14세 미만: 대상 → 동의(보호자 동의) → 아이 생년월일 — 그 앞에 생년월일(어른 것)을 받지 않는다 (버그)", () => {
    const s = checkScreens(ctx({ target: "kid", under14: true }));
    expect(s.slice(0, 3).map((x) => x.id)).toEqual(["who", "consent", "birth"]);
    expect(s.filter((x) => x.step === "birth")).toHaveLength(1);
    expect(s[2].title).toBe("아이: 생년월일");
  });
});

describe("대상을 바꿀 때 되돌리는 것 — 원문 relDefaults :3129 + 아이 답 (#130 버그)", () => {
  const BODY = { none: false, regions: [0], picks: { "0.0.0": { since: 1, days: 2, intensity: 5 } } };
  const a: CheckAnswers = { ...newAnswers(), birth: "19900501", sex: "여", height: 160, weight: 50, under14: true, goal: "소화", start: "goal", body: BODY, at: "sex" };

  it("생년월일 · 키 · 몸무게 · '만 14세 미만' 답은 지우고, 몸 그림 · 갈래 · 자리 등 나머지는 그대로", () => {
    const b = forTarget(a, "self");
    expect(b).toMatchObject({ target: "self", birth: "", height: null, weight: null, start: "goal", body: BODY, at: "sex" });
    expect(b.under14).toBeUndefined();
  });

  it("성별은 본인이면 그대로, 아이 · 다른 분이면 지운다", () => {
    expect(forTarget(a, "self").sex).toBe("여");
    expect(forTarget(a, "kid").sex).toBeNull();
    expect(forTarget(a, "other").sex).toBeNull();
  });

  it("분야: 아이는 '아이' 분야, 그 밖에는 맞지 않는 분야만 뺀다", () => {
    expect(forTarget(a, "kid").goal).toBe("아이");
    expect(forTarget(a, "self").goal).toBe("소화");
    expect(forTarget({ ...a, goal: "아이" }, "self").goal).toBeNull();
    expect(forTarget({ ...a, goal: "여성" }, "other").goal).toBeNull(); // 성별을 지워서 여성 분야가 맞지 않음
  });
});

describe("입력 검사 — 원문 잣대", () => {
  it("아이 이름 2자 이상 (원문 :24125)", () => {
    expect(kidNameError(" 김 ")).toBe("아이 이름을 넣어 주세요");
    expect(kidNameError("김하준")).toBeNull();
  });

  it("다른 분: 이름 2자 이상 · 번호 /^01\\d{8,9}$/ (원문 :23983-23984 · G-ik2 :35050)", () => {
    expect(otherInputError("이", "01098765432")).toBe("이름과 휴대폰 번호(010으로 시작)를 넣어 주세요");
    expect(otherInputError("이민수", "0212345678")).toBe("이름과 휴대폰 번호(010으로 시작)를 넣어 주세요");
    expect(otherInputError("이민수", "010123456")).toBe("이름과 휴대폰 번호(010으로 시작)를 넣어 주세요");
    expect(otherInputError("이민수", "0101234567")).toBeNull();
    expect(otherInputError("이민수", "01098765432")).toBeNull();
  });
});
