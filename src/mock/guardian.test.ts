// 아이 체크 · 보호자 동의 — API 묶음(휴대폰 안 층 + 메모리 가짜 서버)에서 본 동작 (티켓 #112). 화면 시험은 app/check/Guardian.test.tsx.
// 근거: 만 14세 미만 필수 N:1855. 사용자 결정(2026-12-21): 보호자 휴대폰 문자 동의(N:28186-28230)는 뺐다 — 보호자가 곁에서 동의하고, 체크를 보낼 때 함께 간다.
import { createMemoryMock, type Mock } from ".";
import type { CheckAnswers, CheckTarget } from "../api/types";
import { setAllNo, setDx } from "../rules/check/life";
import { newAnswers } from "../rules/check/order";
import { NOW, rejects } from "./testKit";

const ME = { name: "김민지", phone: "010-1234-5678" };
const MIN = 60e3;

const KIND: Record<CheckTarget, "본인" | "아이" | "다른 분"> = { self: "본인", kid: "아이", other: "다른 분" };

/** 앱 연결 · 앱 동의 · 내일 11:00 확정 예약(대상 target)을 미리 채운 가짜 구현 */
function setup(target: CheckTarget = "kid"): Mock {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("link.consent", { ver: "v13.15R", req: { age: true, basic: true, sens: true }, opt: {}, at: NOW.toISOString(), updatedAt: NOW.toISOString() });
  mock.store.set("booking.list", [
    { id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: KIND[target], name: target === "kid" ? "김하준" : ME.name, phone: ME.phone, requestedAt: NOW.toISOString() },
  ]);
  return mock;
}

/** 보호자 동의만 빼고 다 채운 2015년생(만 11세) 답 */
const kidAnswers = (more: Partial<CheckAnswers> = {}): CheckAnswers => ({
  ...newAnswers(),
  target: "kid",
  under14: true,
  birth: "20150301",
  sex: "남",
  height: 140,
  weight: 35,
  start: "body",
  body: { none: true, regions: [], picks: {} },
  // 건강 · 안전은 다 답한 것 (#110) — 보내는 쪽 나이에 맞춘 문항
  health: setAllNo({ answers: setDx(newAnswers(), "없음"), age: 11, sex: "남" }).health,
  ...more,
});

describe("보호자가 곁에서 동의", () => {
  it("이 화면에서 바로 동의 (방법 · 시각 기록) · 두 번은 받지 않는다", async () => {
    const { api } = setup();
    expect(await api.check.guardian()).toEqual({ state: "none" });
    expect(await api.check.agreeGuardianHere()).toEqual({ state: "agreed", how: "here", agreedAt: NOW.toISOString() });
    expect(await api.check.guardian()).toMatchObject({ state: "agreed", how: "here" });
    expect((await rejects(api.check.agreeGuardianHere())).code).toBe("conflict");
  });

  it("보호자 동의는 휴대폰 안에만 두고 서버에는 보낼 때 함께 간다", async () => {
    const mock = setup();
    await mock.api.check.agreeGuardianHere();
    expect(mock.store.get("check.sent")).toBeUndefined();
  });
});

describe("동의 없이 아이 답은 저장되지 않는다", () => {
  it("만 14세 미만 답은 보호자 동의 전에는 이어서 하기 저장도 보내기도 거절", async () => {
    const { api } = setup();
    expect((await rejects(api.check.saveDraft(kidAnswers()))).message).toBe("보호자 동의 전에는 답을 저장하지 않아요");
    expect((await rejects(api.check.saveDraft(kidAnswers({ birth: "" })))).code).toBe("conflict"); // '만 14세 미만'만 답해도
    expect((await rejects(api.check.submit(kidAnswers()))).code).toBe("conflict");
    expect(await api.check.draft()).toBeNull();
    expect((await api.check.status()).state).toBe("ready");
  });

  it("본인 대상이어도 생년월일이 만 14세 미만이면 같다 (경로와 상관없이)", async () => {
    const { api } = setup("self");
    const a = kidAnswers({ target: "self", under14: undefined });
    expect((await rejects(api.check.saveDraft(a))).code).toBe("conflict");
    await api.check.agreeGuardianHere();
    await api.check.saveDraft(a);
    expect(await api.check.draft()).toMatchObject({ birth: "20150301" });
  });

  it("넣다 만 생년월일(7자리)은 저장하지 않는다 — 나이를 모르는 채로 일부가 남지 않게", async () => {
    const { api } = setup("self");
    await api.check.saveDraft(kidAnswers({ target: "self", under14: undefined, birth: "2012121" }));
    expect(await api.check.draft()).toMatchObject({ birth: "" });
  });

  it("만 14세 이상은 보호자 동의 없이 저장된다", async () => {
    const { api } = setup("self");
    await api.check.saveDraft(kidAnswers({ target: "self", under14: undefined, birth: "20121214" }));
    expect(await api.check.draft()).toMatchObject({ birth: "20121214" });
  });

  it("생일 경계는 서버 시계로 — 생일 전날 23:59(한국)는 13세라 거절, 자정이 지나면 14세라 저장", async () => {
    const mock = setup("self");
    const a = kidAnswers({ target: "self", under14: undefined, birth: "20121215" });
    mock.store.set("clock.offsetMs", 9 * 3600e3 + 59 * MIN); // 2026-12-14 23:59 KST
    expect((await rejects(mock.api.check.saveDraft(a))).code).toBe("conflict");
    mock.store.set("clock.offsetMs", 10 * 3600e3); // 2026-12-15 00:00 KST
    await mock.api.check.saveDraft(a);
    expect(await mock.api.check.draft()).toMatchObject({ birth: "20121215" });
  });
});

describe("아이 체크 답은 아이 대상으로 저장된다", () => {
  it("상태에 예약 대상이 실리고, 보낸 답은 대상 '아이' + 보호자 동의 기록과 함께 아이 예약에 묶인다", async () => {
    const { api } = setup("kid");
    expect(await api.check.status()).toEqual({ state: "ready", bookingId: "b1", target: "kid" });
    await api.check.agreeGuardianHere();
    await api.check.saveDraft(kidAnswers());
    expect(await api.check.status()).toMatchObject({ state: "in-progress", target: "kid" });
    await api.check.submit(kidAnswers({ target: "self" })); // 화면이 대상을 잘못 보내도 예약 대상이 이긴다
    const st = await api.check.status();
    expect(st).toMatchObject({ state: "sent", bookingId: "b1", answers: { target: "kid", birth: "20150301" } });
    expect(st.state === "sent" && st.guardian).toEqual({ state: "agreed", how: "here", agreedAt: NOW.toISOString() });
  });

  it("보호자 동의가 필요 없는 체크는 보호자 기록 없이 보낸다", async () => {
    const { api } = setup("self");
    await api.check.submit(kidAnswers({ target: "self", under14: undefined, birth: "19900501", health: setAllNo({ answers: setDx(newAnswers(), "없음"), age: 36, sex: "남" }).health }));
    const st = await api.check.status();
    expect(st).toMatchObject({ state: "sent", answers: { target: "self" } });
    expect(st.state === "sent" && st.guardian).toBeUndefined();
  });
});

describe("대상 고르기와 보호자 동의 (#130)", () => {
  it("대상을 바꾸면 앞 대상의 보호자 동의가 남지 않는다 (같은 아이로 돌아와도 새로)", async () => {
    const { api } = setup("kid");
    await api.check.agreeGuardianHere();
    await api.booking.changeTarget("b1", { kind: "본인" });
    expect(await api.check.guardian()).toEqual({ state: "none" });
    await api.booking.changeTarget("b1", { kind: "아이", name: "김하윤" });
    expect(await api.check.guardian()).toEqual({ state: "none" });
  });

  it("대상을 바꿔도 이어서 하기 답은 지우지 않는다 (되돌릴 칸은 화면이 정한다)", async () => {
    const { api } = setup("self");
    await api.check.saveDraft({ ...newAnswers(), birth: "19900501", at: "basic" });
    await api.booking.changeTarget("b1", { kind: "아이", name: "김하윤" });
    expect(await api.check.draft()).toMatchObject({ birth: "19900501", at: "basic" });
  });
});
