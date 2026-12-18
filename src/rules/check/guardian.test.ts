// 아이 체크 · 보호자 동의 — 순서 모듈 단위 시험 (티켓 #112).
// 기대값은 새 기준 문서에서 손으로 적었다: 만 14세 미만이면 경로와 상관없이 보호자 동의 필수 N:1855(v12.84),
// 아이 길 '만 14세 미만인가요?' → 보호자 동의 → 생년월일 N:56836 · N:56973, 동의 안 되면 [다음] 막힘 N:28262.
import type { CheckAnswers, CheckTarget } from "../../api/check";
import { ageOf } from "./basic";
import { guardianInputError, needsGuardian } from "./guardian";
import { setAllNo, setDx } from "./life";
import { canNext, checkScreens, firstIncomplete, newAnswers, nextScreen, resumeAt, submitError, type CheckContext } from "./order";

const TODAY = "2026-12-14";
const ctx = (a: Partial<CheckAnswers> = {}, guardianOk = false, today = TODAY): CheckContext => ({
  answers: { ...newAnswers(), ...a },
  consented: true,
  today,
  guardianOk,
});
const ids = (c: CheckContext) => checkScreens(c).map((s) => s.id);

/** 다 채운 답 (몸 그림 '불편한 곳 없어요') — 보호자 동의만 빼고 보낼 수 있는 상태 */
const done = (birth: string, target: CheckTarget = "self", more: Partial<CheckAnswers> = {}): Partial<CheckAnswers> => ({
  target,
  birth,
  sex: "남",
  height: 140,
  weight: 35,
  start: "body",
  body: { none: true, regions: [], picks: {} },
  // 건강 · 안전은 다 답한 것 (#110): 질환 없음 · 안전 문항 모두 아니요 — 문항은 나이로 달라진다
  health: setAllNo({ answers: setDx(newAnswers(), "없음"), age: ageOf(birth, TODAY), sex: "남" }).health,
  ...more,
});

describe("만 나이 — 생일 경계 (시계의 한국 날짜 기준)", () => {
  it("생일 전날은 아직 13세, 생일 당일부터 14세", () => {
    expect(ageOf("20121215", "2026-12-14")).toBe(13);
    expect(ageOf("20121214", "2026-12-14")).toBe(14);
    expect(ageOf("20121213", "2026-12-14")).toBe(14);
  });

  it("2월 29일생은 평년에 2월 28일까지 13세, 3월 1일부터 14세 (민법 제160조 ③)", () => {
    expect(ageOf("20120229", "2026-02-28")).toBe(13);
    expect(ageOf("20120229", "2026-03-01")).toBe(14);
  });

  it("해가 바뀌어도 생일이 안 지났으면 한 살 적다", () => {
    expect(ageOf("20120601", "2026-01-01")).toBe(13);
  });
});

describe("보호자 동의가 필요한가", () => {
  it("생년월일로 만 14세 미만이면 필요 — 본인 · 아이 · 다른 분 모두", () => {
    for (const target of ["self", "kid", "other"] as const) {
      expect(needsGuardian({ ...newAnswers(), target, birth: "20121215" }, TODAY)).toBe(true);
      expect(needsGuardian({ ...newAnswers(), target, birth: "20121214" }, TODAY)).toBe(false);
    }
  });

  it("아이가 '만 14세 미만'이라고 답했으면 생년월일 전에도 필요", () => {
    expect(needsGuardian({ ...newAnswers(), target: "kid", under14: true }, TODAY)).toBe(true);
    expect(needsGuardian({ ...newAnswers(), target: "kid", under14: false }, TODAY)).toBe(false);
  });

  it("생년월일이 있으면 생년월일이 이긴다 ('아니요'라고 했어도 13세면 필요)", () => {
    expect(needsGuardian({ ...newAnswers(), target: "kid", under14: false, birth: "20150101" }, TODAY)).toBe(true);
    expect(needsGuardian({ ...newAnswers(), target: "kid", under14: true, birth: "20100101" }, TODAY)).toBe(false);
  });
});

describe("체크 순서 — 보호자 동의", () => {
  it("본인 · 다른 분: 생년월일이 만 14세 미만이면 생년월일 바로 뒤 동의 화면에서 보호자 동의 (#135 동의 화면 안으로 :28274 — 앱 동의를 마쳤어도 동의 화면이 보인다)", () => {
    for (const target of ["self", "other"] as const) {
      const s = ids(ctx(done("20121215", target)));
      expect(s.slice(0, 4)).toEqual(["who", "birth", "consent", "basic"]);
    }
  });

  it("따로 '보호자 동의' 화면은 없다 — 동의 화면 하나 (#135)", () => {
    expect(ids(ctx(done("20121215")))).not.toContain("guardian");
    expect(ids(ctx({ target: "kid", under14: true }))).not.toContain("guardian");
  });

  it("만 14세 생일 당일부터는 앱 동의를 마쳤으면 동의 화면이 없다", () => {
    expect(ids(ctx(done("20121214")))).not.toContain("consent");
  });

  it("동의 화면 제목 · 도움말 — 원문 in-check 동의 (아이는 '아이: ', 보호자 동의가 있을 때만 도움말)", () => {
    const kid = checkScreens(ctx({ target: "kid", under14: true }))[1];
    expect(kid).toMatchObject({ id: "consent", title: "아이: 정보 이용에 동의해 주세요", lead: "상담과 조제에 필요한 정보만 받아요. 건강 정보는 따로 동의를 받습니다." });
    const self = checkScreens({ ...ctx(done("20100101")), consented: false }).find((x) => x.id === "consent")!;
    expect(self.title).toBe("정보 이용에 동의해 주세요");
    expect(self.lead).toBeUndefined();
  });

  it("아이: 대상 화면의 '만 14세 미만인가요?' → 예 → 동의(보호자 동의 포함) → 생년월일 (생년월일은 동의 뒤에 받는다, #130 대상 화면에 합침)", () => {
    expect(ids(ctx({ target: "kid" })).slice(0, 2)).toEqual(["who", "birth"]);
    const s = ids(ctx({ target: "kid", under14: true }));
    expect(s.slice(0, 3)).toEqual(["who", "consent", "birth"]);
    expect(canNext(ctx({ target: "kid" }), "who")).toEqual({ ok: false, reason: "아이가 만 14세 미만인지 골라 주세요" });
  });

  it("아이가 '아니요'라고 했는데 생년월일이 만 14세 미만이면 생년월일 뒤에 보호자 동의", () => {
    const s = ids(ctx(done("20150101", "kid", { under14: false })));
    expect(s.slice(0, 3)).toEqual(["who", "birth", "consent"]);
  });

  it("본인 · 다른 분은 '만 14세 미만인가요?'를 묻지 않는다 (아이만)", () => {
    expect(canNext(ctx({ target: "self" }), "who")).toEqual({ ok: true });
    expect(canNext(ctx({ target: "other" }), "who")).toEqual({ ok: true });
  });

  it("보호자 동의 전에는 [다음]이 막히고, 동의하면 열린다", () => {
    const a = done("20121215");
    expect(canNext(ctx(a), "consent")).toEqual({ ok: false, reason: "보호자 동의 방법을 골라 주세요" });
    expect(canNext(ctx(a, true), "consent")).toEqual({ ok: true });
    expect(nextScreen(ctx(a, true), "consent")).toBe("basic");
  });

  it("만 14세 미만이면 어떤 대상 · 어떤 갈래든 보호자 동의 없이 보낼 수 없다", () => {
    for (const target of ["self", "kid", "other"] as const)
      for (const start of ["goal", "body"] as const)
        for (const under14 of [true, false, undefined]) {
          const a = done("20121215", target, { start, under14: target === "kid" ? under14 ?? true : undefined });
          expect(submitError(ctx(a))).toBe("보호자 동의 방법을 골라 주세요");
          expect(firstIncomplete(ctx(a))).toBe("consent");
          // 뒤쪽 화면에 저장해 둔 자리가 있어도 동의 화면(보호자 동의)으로 돌아간다
          expect(resumeAt(ctx({ ...a, at: "review" }))).toBe("consent");
        }
  });

  it("동의를 받으면 보낼 수 있다", () => {
    expect(submitError(ctx(done("20121215"), true))).toBeNull();
    expect(submitError(ctx(done("20121215", "kid", { under14: true }), true))).toBeNull();
  });

  it("만 14세 이상은 보호자 동의 없이 보낼 수 있다", () => {
    expect(submitError(ctx(done("20121214")))).toBeNull();
    expect(submitError(ctx(done("20100101", "kid", { under14: false })))).toBeNull();
  });

  it("생일 경계는 오늘(시계 날짜)로 정한다 — 같은 답도 하루 뒤면 보호자 동의가 필요 없다", () => {
    expect(ids(ctx(done("20121215"), false, "2026-12-14"))).toContain("consent");
    expect(ids(ctx(done("20121215"), false, "2026-12-15"))).not.toContain("consent");
  });
});

describe("보호자 이름 · 휴대폰 검사 — 원문대로 이름 2자 이상 · 숫자 10자리 이상 (raw :28200 · :28232)", () => {
  it("01로 시작하지 않아도 10자리면 받는다", () => {
    expect(guardianInputError("김보호", "0212345678")).toBeNull();
    expect(guardianInputError("김보호", "02-1234-5678")).toBeNull();
    expect(guardianInputError("김보호", "01022223333")).toBeNull();
  });
  it("9자리 · 이름 1자는 막는다 (글은 그대로)", () => {
    expect(guardianInputError("김보호", "021234567")).toBe("보호자 휴대폰 번호를 다시 확인해 주세요");
    expect(guardianInputError("김", "01022223333")).toBe("보호자 이름을 2자 이상 넣어 주세요");
  });
});

describe("보호자 번호가 연결한 번호와 같으면 막는다 (#130 버그 — 원문 문구 없음, 판단)", () => {
  it("숫자만 견준다 ('-' · +82 꼴이 달라도 같은 번호)", () => {
    const SAME = "지금 연결한 휴대폰 번호예요 · 보호자가 곁에 있으면 ‘보호자가 함께 있어요’를 골라 주세요";
    expect(guardianInputError("김보호", "010-1234-5678", "01012345678")).toBe(SAME);
    expect(guardianInputError("김보호", "+82 10-1234-5678", "010-1234-5678")).toBe(SAME);
    expect(guardianInputError("김보호", "01022223333", "01012345678")).toBeNull();
    expect(guardianInputError("김보호", "01022223333")).toBeNull();
  });
});

describe("동의 화면 [다음] 막힘 — 한 규칙(consentVerdict)이 화면 · canNext · 보내기 검사에 같은 말 (원문 ikCan :28262, #135)", () => {
  const kid = done("20121215", "kid", { under14: true });
  const at = (c: CheckContext) => [canNext(c, "consent"), submitError(c)];
  const no = (reason: string) => [{ ok: false, reason }, reason];

  it("방법을 안 골랐으면 '보호자 동의 방법을 골라 주세요'", () => {
    expect(at({ ...ctx(kid), guardian: { state: "none" } })).toEqual(no("보호자 동의 방법을 골라 주세요"));
  });

  it("휴대폰: 보내기 전 · 기다리는 중", () => {
    expect(at({ ...ctx(kid), guardian: { state: "none", how: "phone" } })).toEqual(no("보호자 휴대폰으로 동의 요청을 보내 주세요"));
    expect(at({ ...ctx(kid), guardian: { state: "expired", how: "phone" } })).toEqual(no("보호자 휴대폰으로 동의 요청을 보내 주세요"));
    expect(at({ ...ctx(kid), guardian: { state: "waiting", how: "phone" } })).toEqual(no("보호자 동의를 기다리는 중이에요"));
  });

  it("함께 있어요: [필수] 보호자 동의도 남은 필수 수에 든다 (앱 동의를 마쳤으면 1개)", () => {
    expect(at({ ...ctx(kid), guardian: { state: "none", how: "here" } })).toEqual(no("필수 동의 1개가 남았어요"));
    expect(at({ ...ctx(kid), consented: false, guardian: { state: "none", how: "here" } })).toEqual(no("필수 동의 4개가 남았어요"));
    expect(at({ ...ctx(kid), consented: false, appLeft: 1, guardian: { state: "none", how: "here" } })).toEqual(no("필수 동의 2개가 남았어요"));
  });

  it("화면에서 고른 방법(how)이 서버 값보다 먼저", () => {
    expect(canNext({ ...ctx(kid), guardian: { state: "none" }, how: "phone" }, "consent")).toEqual({ ok: false, reason: "보호자 휴대폰으로 동의 요청을 보내 주세요" });
  });

  it("보호자가 동의하지 않았으면 '보호자가 동의하지 않아 문진을 이어 갈 수 없어요' (원문 g184No · :28262)", () => {
    expect(at({ ...ctx(kid), guardian: { state: "refused", how: "phone" } })).toEqual(no("보호자가 동의하지 않아 문진을 이어 갈 수 없어요"));
  });

  it("보호자 동의가 필요 없으면 앱 필수 동의만 센다", () => {
    const adult = done("19900101");
    expect(canNext({ ...ctx(adult), consented: false }, "consent")).toEqual({ ok: false, reason: "필수 동의 3개가 남았어요" });
    expect(canNext({ ...ctx(adult), consented: false, appLeft: 0 }, "consent")).toEqual({ ok: true });
    // 본인 만 14세 미만은 '만 14세 이상'을 보호자 동의로 대신하니 앱 필수는 둘
    expect(canNext({ ...ctx(done("20121215")), consented: false, guardianOk: true }, "consent")).toEqual({ ok: false, reason: "필수 동의 2개가 남았어요" });
  });
});
