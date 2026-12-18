// 아이 체크 · 보호자 동의 — API 묶음(메모리 가짜 구현)에서 본 동작 (티켓 #112). 화면 시험은 app/check/Guardian.test.tsx.
// 근거: 만 14세 미만 필수 · 링크 10분 · 최대 3번 · 번호 바꾸면 먼저 보낸 링크 만료 N:1855 · N:28186-28230, 동의 전에는 보호자 이름 · 번호만 받음 N:28161.
import { createMemoryMock, type Mock } from ".";
import type { CheckAnswers, CheckTarget } from "../api/types";
import { setAllNo, setDx } from "../rules/check/life";
import { newAnswers } from "../rules/check/order";
import { NOW, rejects } from "./testKit";

const ME = { name: "김민지", phone: "010-1234-5678" };
const MIN = 60e3;
const GUARD = { name: "김보호", phone: "01022223333" };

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
const minutes = (mock: Mock, n: number) => mock.store.set("clock.offsetMs", (mock.store.get<number>("clock.offsetMs") ?? 0) + n * MIN);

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

describe("보호자 동의 요청 → 기다림 → 완료", () => {
  it("요청을 보내면 기다림(링크 10분 · 1/3번째), 보호자가 동의하면 완료", async () => {
    const { api, demo } = setup();
    expect(await api.check.guardian()).toEqual({ state: "none", sentCount: 0 });

    const g = await api.check.requestGuardian(GUARD);
    expect(g).toMatchObject({ state: "waiting", how: "phone", name: "김보호", phone: "01022223333", sentCount: 1 });
    expect(g.sentAt).toBe(NOW.toISOString());
    expect(g.expiresAt).toBe(new Date(NOW.getTime() + 10 * MIN).toISOString());

    expect(demo.agreeGuardian()).toBe("보호자가 휴대폰에서 동의했어요");
    expect(await api.check.guardian()).toMatchObject({ state: "agreed", how: "phone", agreedAt: NOW.toISOString() });
  });

  it("보호자 이름 · 휴대폰이 틀리면 보내지 않는다", async () => {
    const { api } = setup();
    expect((await rejects(api.check.requestGuardian({ name: "김", phone: GUARD.phone }))).code).toBe("invalid-input");
    expect((await rejects(api.check.requestGuardian({ name: "김보호", phone: "021234567" }))).code).toBe("invalid-input");
    expect(await api.check.guardian()).toEqual({ state: "none", sentCount: 0 });
    // 원문(:28200 · :28232)은 숫자 10자리 이상이면 보낸다 — 01로 시작하지 않아도
    expect(await api.check.requestGuardian({ name: "김보호", phone: "0212345678" })).toMatchObject({ state: "waiting", phone: "0212345678" });
  });

  it("보호자가 곁에 있으면 이 화면에서 바로 동의 (방법 · 시각 기록)", async () => {
    const { api } = setup();
    const g = await api.check.agreeGuardianHere();
    expect(g).toMatchObject({ state: "agreed", how: "here", agreedAt: NOW.toISOString() });
  });

  it("보낸 요청이 없으면 시연 페이지 '보호자 동의함'은 아무것도 하지 않는다", async () => {
    const { api, demo } = setup();
    expect(demo.agreeGuardian()).toBe("기다리는 보호자 동의 요청이 없어요");
    expect((await api.check.guardian()).state).toBe("none");
  });
});

describe("요청 만료 (링크 10분)", () => {
  it("9분 59초까지는 기다림, 10분이 되면 만료 — 만료된 링크로는 동의할 수 없다", async () => {
    const mock = setup();
    await mock.api.check.requestGuardian(GUARD);
    mock.store.set("clock.offsetMs", 10 * MIN - 1000);
    expect((await mock.api.check.guardian()).state).toBe("waiting");
    mock.store.set("clock.offsetMs", 10 * MIN);
    expect((await mock.api.check.guardian()).state).toBe("expired");
    expect(mock.demo.agreeGuardian()).toBe("링크가 닫혔어요 (10분이 지났어요) · 다시 보내 주세요");
    expect((await mock.api.check.guardian()).state).toBe("expired");
  });

  it("만료 뒤 다시 보내면 새 링크가 10분 열린다", async () => {
    const mock = setup();
    await mock.api.check.requestGuardian(GUARD);
    minutes(mock, 12);
    const g = await mock.api.check.resendGuardian();
    expect(g).toMatchObject({ state: "waiting", sentCount: 2 });
    expect(g.expiresAt).toBe(new Date(NOW.getTime() + 22 * MIN).toISOString());
    expect(mock.demo.agreeGuardian()).toBe("보호자가 휴대폰에서 동의했어요");
  });
});

describe("다시 보내기 제한 (최대 3번)", () => {
  it("처음 1번 + 다시 보내기 2번까지, 4번째는 거절", async () => {
    const { api } = setup();
    await api.check.requestGuardian(GUARD);
    expect((await api.check.resendGuardian()).sentCount).toBe(2);
    expect((await api.check.resendGuardian()).sentCount).toBe(3);
    const e = await rejects(api.check.resendGuardian());
    expect(e.code).toBe("conflict");
    expect(e.message).toBe("3번 보냈어요 · 보호자와 함께 다시 해 주세요");
    expect((await api.check.guardian()).sentCount).toBe(3);
  });

  it("같은 번호로 요청을 다시 넣어도 횟수는 이어진다 (제한을 돌아가지 못함)", async () => {
    const { api } = setup();
    await api.check.requestGuardian(GUARD);
    await api.check.resendGuardian();
    await api.check.resendGuardian();
    expect((await rejects(api.check.requestGuardian({ ...GUARD, phone: "010-2222-3333" }))).code).toBe("conflict");
  });

  it("번호를 바꾸면 먼저 보낸 링크는 닫히고 새 번호로 1번째부터 (원문 '번호 바꾸기')", async () => {
    const { api, demo } = setup();
    await api.check.requestGuardian(GUARD);
    await api.check.resendGuardian();
    const g = await api.check.requestGuardian({ name: "김보호", phone: "01044445555" });
    expect(g).toMatchObject({ state: "waiting", phone: "01044445555", sentCount: 1 });
    expect(demo.agreeGuardian()).toBe("보호자가 휴대폰에서 동의했어요");
  });

  it("이미 동의를 받았으면 다시 보내지 않는다", async () => {
    const { api, demo } = setup();
    await api.check.requestGuardian(GUARD);
    demo.agreeGuardian();
    expect((await rejects(api.check.resendGuardian())).code).toBe("conflict");
    expect((await rejects(api.check.requestGuardian(GUARD))).code).toBe("conflict");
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

  it("기다림 중(아직 동의 전)에도 저장하지 않는다", async () => {
    const { api } = setup();
    await api.check.requestGuardian(GUARD);
    expect((await rejects(api.check.saveDraft(kidAnswers()))).code).toBe("conflict");
    expect(await api.check.draft()).toBeNull();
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
    const { api, demo } = setup("kid");
    expect(await api.check.status()).toEqual({ state: "ready", bookingId: "b1", target: "kid" });
    await api.check.requestGuardian(GUARD);
    demo.agreeGuardian();
    await api.check.saveDraft(kidAnswers());
    expect(await api.check.status()).toMatchObject({ state: "in-progress", target: "kid" });
    await api.check.submit(kidAnswers({ target: "self" })); // 화면이 대상을 잘못 보내도 예약 대상이 이긴다
    const st = await api.check.status();
    expect(st).toMatchObject({ state: "sent", bookingId: "b1", answers: { target: "kid", birth: "20150301" } });
    expect(st.state === "sent" && st.guardian).toMatchObject({ how: "phone", name: "김보호", phone: "01022223333", agreedAt: NOW.toISOString() });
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
  it("보호자 번호가 연결한 번호와 같으면 보내지 않는다 (숫자로 견줌)", async () => {
    const { api } = setup();
    const e = await rejects(api.check.requestGuardian({ name: "김보호", phone: "010-1234-5678" }));
    expect(e.code).toBe("invalid-input");
    expect(e.message).toBe("지금 연결한 휴대폰 번호예요 · 보호자가 곁에 있으면 ‘보호자가 함께 있어요’를 골라 주세요");
    expect(await api.check.guardian()).toEqual({ state: "none", sentCount: 0 });
  });

  it("대상을 바꾸면 앞 대상의 보호자 요청 · 동의가 남지 않는다 (같은 아이로 돌아와도 새로)", async () => {
    const { api, demo } = setup("kid");
    await api.check.requestGuardian(GUARD);
    expect((await api.check.guardian()).state).toBe("waiting");

    await api.booking.changeTarget("b1", { kind: "아이", name: "김하윤" });
    expect(await api.check.guardian()).toEqual({ state: "none", sentCount: 0 });

    await api.check.requestGuardian(GUARD);
    expect(demo.agreeGuardian()).toBe("보호자가 휴대폰에서 동의했어요");
    await api.booking.changeTarget("b1", { kind: "본인" });
    expect(await api.check.guardian()).toEqual({ state: "none", sentCount: 0 });
    await api.booking.changeTarget("b1", { kind: "아이", name: "김하윤" });
    expect(await api.check.guardian()).toEqual({ state: "none", sentCount: 0 });
  });

  it("대상을 바꿔도 이어서 하기 답은 지우지 않는다 (되돌릴 칸은 화면이 정한다)", async () => {
    const { api } = setup("self");
    await api.check.saveDraft({ ...newAnswers(), birth: "19900501", at: "basic" });
    await api.booking.changeTarget("b1", { kind: "아이", name: "김하윤" });
    expect(await api.check.draft()).toMatchObject({ birth: "19900501", at: "basic" });
  });
});


describe("보호자가 동의하지 않음 (원문 g184No :28227 · 화면 :28205 · 막힘 :28262, #135)", () => {
  it("휴대폰 요청에 보호자가 '동의 안 함' → 거절 상태 · 보호자 이름 · 번호는 지운다", async () => {
    const { api, demo } = setup();
    await api.check.requestGuardian(GUARD);
    expect(demo.refuseGuardian()).toBe("보호자가 휴대폰에서 동의하지 않았어요");
    const g = await api.check.guardian();
    expect(g).toMatchObject({ state: "refused", how: "phone", refusedAt: NOW.toISOString() });
    expect(g.name).toBeUndefined();
    expect(g.phone).toBeUndefined();
  });

  it("거절 뒤에는 다시 보내기 · 함께 동의 · 보내기를 받지 않는다", async () => {
    const { api, demo } = setup();
    await api.check.requestGuardian(GUARD);
    demo.refuseGuardian();
    expect((await rejects(api.check.resendGuardian())).code).toBe("conflict");
    expect((await rejects(api.check.requestGuardian(GUARD))).code).toBe("conflict");
    expect((await rejects(api.check.agreeGuardianHere())).code).toBe("conflict");
    expect((await rejects(api.check.submit(kidAnswers()))).code).toBe("conflict");
  });

  it("[처음 화면으로] = restartCheck: 거절 기록과 이어서 하기 답을 지우고 처음부터 (예약은 그대로)", async () => {
    const { api, demo } = setup();
    await api.check.requestGuardian(GUARD);
    demo.refuseGuardian();
    await api.check.restartCheck();
    expect(await api.check.guardian()).toEqual({ state: "none", sentCount: 0 });
    expect(await api.check.draft()).toBeNull();
    expect((await api.check.status()).state).toBe("ready");
  });

  it("기다리는 요청이 없으면 '동의 안 함'은 아무것도 하지 않는다", () => {
    const { demo } = setup();
    expect(demo.refuseGuardian()).toBe("기다리는 보호자 동의 요청이 없어요");
  });
});
