// 상담 전 체크 보내기 — 하루 시계 · 생활 · 건강 · 안전 7문항 · 핵심 18문항 · 불편 합계 (티켓 #110). API 묶음(메모리 가짜 구현)으로만 확인한다.
import type { AppConsentInput, CheckAnswers } from "../api/types";
import { clearClock, paintHour, setAllNo, setDx, setLife, setSafety, setThy } from "../rules/check/life";
import { setEtc, toggleUrgent } from "../rules/check/body";
import { newAnswers } from "../rules/check/order";
import { createMemoryMock } from ".";
import { NOW, rejects } from "./testKit";

const REQ: AppConsentInput = { req: { age: true, basic: true, sens: true }, opt: { noti: false, track: false, hq: false, mkt: false, wear: false } };

/** 앱 연결 + 내일 11:00 확정 예약 + 앱 동의를 미리 채운 가짜 구현 */
async function ready() {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, name: "김지수", phone: "010-1234-5678" });
  mock.store.set("booking.list", [
    { id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", name: "김지수", phone: "010-1234-5678", requestedAt: NOW.toISOString() },
  ]);
  await mock.api.link.saveConsent(REQ);
  return mock.api;
}

/** 1990-05-01생 여자 · 두통(강도 6 · 3~4일) · 잠들기 어려움(강도 9 · 매일) 두 증상을 고른 답 */
function filled(): CheckAnswers {
  return {
    ...newAnswers(),
    birth: "19900501",
    sex: "여",
    height: 140,
    weight: 35,
    start: "body",
    body: {
      none: false,
      regions: [0, 6],
      picks: { "0.0.0": { since: 1, days: 2, intensity: 6 }, "6.1.0": { since: 4, days: 4, intensity: 9 } },
    },
    priority: { id: "6.1.0", value: 9 },
    mens: 2, mensDetail: { lmp: "unknown", col: 0, clot: 0 },
    preg: { now: 0, plan: 0, lact: 0, ivf: 0, maybe: 0 },
  };
}

/** 건강 · 안전을 다 답한 것 (질환 없음 · 안전 문항 모두 아니요) */
const withHealth = (a: CheckAnswers): CheckAnswers => setAllNo({ answers: setDx(a, "없음"), age: 36, sex: "여" });

describe("체크 보내기 — 건강 · 안전 문항", () => {
  it("질환이나 안전 문항을 답하지 않으면 보낼 수 없다", async () => {
    const api = await ready();
    expect((await rejects(api.check.submit(filled()))).code).toBe("invalid-input");
    const noSafety = setDx(filled(), "당뇨");
    const e = await rejects(api.check.submit(noSafety));
    expect(e.code).toBe("invalid-input");
    expect(e.message).toBe("6개 문항이 남았어요 · 모르면 ‘모름’");
  });

  it("안전 7문항 답 · 질환 · 갑상선 종류가 보내는 데이터에 들어간다 (그 나이에 보이는 문항만)", async () => {
    const api = await ready();
    let a = setThy(setDx(filled(), "갑상선 질환"), 1);
    a = setAllNo({ answers: a, age: 36, sex: "여" });
    a = setSafety(a, "meds", 1);
    a = setSafety(a, "allergy", 2);
    a = setSafety(a, "fall", 1); // 만 36세에게는 안 보이는 문항 — 보내지 않는다
    await api.check.submit(a);
    const st = await api.check.status();
    expect(st.state).toBe("sent");
    if (st.state !== "sent") return;
    expect(st.answers.health).toEqual({
      dx: ["갑상선 질환"],
      thy: 1,
      safety: { meds: 1, diet: 0, herbx: 0, allergy: 2, op2w: 0, bleed: 0 },
    });
  });

  it("몸 그림에서 '멍이 잘 듦'을 골랐으면 멍 · 출혈 문항은 '예'로 채워져 간다", async () => {
    const api = await ready();
    const body = { none: false, regions: [6], picks: { "6.5.4": { since: 1, days: 2, intensity: 4 } } };
    let a: CheckAnswers = { ...filled(), body, priority: null };
    a = setDx(a, "없음");
    a = setAllNo({ answers: a, age: 36, sex: "여" }); // 멍 · 출혈은 이미 '예'로 채워져 있어 그대로
    await api.check.submit(a);
    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 못했어요");
    expect(st.answers.health?.safety.bleed).toBe(1);
  });
});

describe("체크 보내기 — 핵심 18문항 · 불편 합계", () => {
  it("몸 그림 답에서 핵심 18문항 점수와 불편 합계를 계산해 붙인다 (K01~K15만 더함)", async () => {
    const api = await ready();
    await api.check.submit(withHealth(filled()));
    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 못했어요");
    // 잠들기(K05): 며칠 4 · 강도 9 → (4+4)/2 = 4. 두통은 핵심 문항이 아니다. 나머지 K는 0.
    expect(st.answers.core?.scores).toMatchObject({ K05: 4, K01: 0, K15: 0, W01: 0, A01: 2, A02: 1 });
    expect(st.answers.core?.sum).toBe(4);
  });

  it("'불편한 곳 없어요'면 불편 합계는 0", async () => {
    const api = await ready();
    const none: CheckAnswers = { ...filled(), body: { none: true, regions: [], picks: {} }, priority: null };
    await api.check.submit(withHealth(none));
    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 못했어요");
    expect(st.answers.core?.sum).toBe(0);
  });
});

describe("체크 보내기 — 하루 시계 · 생활", () => {
  it("하루 시계 값으로 수면 시간 · 커피 문항이 채워져 간다 (잠 7시간 → 7~8시간 미만, 커피 1칸 → 1~2잔)", async () => {
    const api = await ready();
    let a = clearClock(withHealth(filled()));
    for (const h of [0, 1, 2, 3, 4, 5, 6]) a = paintHour(a, "slp", h);
    a = paintHour(a, "caf", 10);
    await api.check.submit(a);
    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 못했어요");
    expect(st.answers.life).toMatchObject({ sleepH5: 3, caf: 1 });
    expect(st.answers.clock?.bad).toEqual([]);
  });

  it("고객이 고른 생활 답이 담기고, 몸 그림으로 알 수 있는 칸(대변 모양)은 앞 답으로 채워진다", async () => {
    const api = await ready();
    const body = { none: false, regions: [4], picks: { "4.2.1": { since: 1, days: 2, intensity: 4 } } };
    let a: CheckAnswers = { ...withHealth({ ...filled(), body, priority: null }) };
    const c = { answers: a, age: 36, sex: "여" as const };
    a = setLife(a, "alc", 2, c);
    a = setLife(a, "ex", 1, c);
    await api.check.submit(a);
    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 못했어요");
    expect(st.answers.life).toMatchObject({ alc: 2, ex: 1, stool4: 2 });
    expect(st.answers.lifeOpen).toBeUndefined();
  });

  it("바로 진료가 먼저인 증상 · 그 밖에 직접 쓴 글도 그대로 간다", async () => {
    const api = await ready();
    let a = withHealth({ ...filled(), body: { none: false, regions: [6], picks: { "6.1.0": { since: 1, days: 3, intensity: 5 } } }, priority: null });
    a = toggleUrgent(a, "6.w.1");
    a = setEtc(a, 6, "요즘 자꾸 깜빡해요");
    await api.check.submit(a);
    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 못했어요");
    expect(st.answers.body.urgent).toEqual(["6.w.1"]);
    expect(st.answers.body.etc).toEqual({ "6": "요즘 자꾸 깜빡해요" });
  });

  it("이어서 하기 저장에도 하루 시계 · 생활 답이 남는다", async () => {
    const api = await ready();
    const a = paintHour({ ...filled(), at: "clock" }, "bad", 22);
    await api.check.saveDraft(a);
    expect((await api.check.draft())?.clock).toMatchObject({ bad: [22], edited: true });
  });
});

describe("체크 보내기 — 분야를 바꾼 뒤 · 이어서 하기 값 (#134)", () => {
  it("앞 분야의 체크만 하는 칸 · 추가 안전 확인 답 · 돌아갈 곳(ret)은 보내지 않는다", async () => {
    const api = await ready();
    const a: CheckAnswers = {
      ...withHealth(filled()),
      start: "goal",
      goal: "여성",
      chk: ["dt.soft", "fm.etc"],
      extra: { purge: 0, oc: 0 },
      ret: { via: "map" },
      at: "review",
    };
    await api.check.submit(a);
    const st = await api.check.status();
    if (st.state !== "sent") throw new Error("보내지 못했어요");
    expect(st.answers.chk).toEqual(["fm.etc"]);
    expect(st.answers.extra).toEqual({ oc: 0 });
    expect(st.answers).not.toHaveProperty("ret");
    expect(st.answers).not.toHaveProperty("at");
  });
});

describe("여기까지 보내기 (원문 '저장' → '여기까지 보내기' :54561-54571 · saveNow :25567)", () => {
  it("덜 된 답도 보낸다 — 체크는 '이어서 하기'로 남고(이어서 끝까지 할 수 있다) 언제 · 어느 화면까지 보냈는지 남는다", async () => {
    const api = await ready();
    const half: CheckAnswers = { ...newAnswers(), birth: "19900501", sex: "여", height: 162, weight: 56, at: "start" };
    await api.check.sendPartial(half);
    expect(await api.check.status()).toMatchObject({ state: "in-progress", partial: { sentAt: NOW.toISOString(), at: "start" } });
    expect(await api.check.draft()).toMatchObject({ birth: "19900501", at: "start" });
  });

  it("끝까지 보내면 여기까지 보낸 기록은 지운다", async () => {
    const api = await ready();
    await api.check.sendPartial({ ...newAnswers(), birth: "19900501", at: "basic" });
    await api.check.submit(setAllNo({ answers: setDx(filled(), "없음"), age: 36, sex: "여" }));
    const st = await api.check.status();
    expect(st.state).toBe("sent");
    expect("partial" in st).toBe(false);
  });

  it("앱 동의 전에는 보내지 않는다", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.store.set("link.status", { linked: true, name: "김지수", phone: "010-1234-5678" });
    mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", name: "김지수", phone: "010-1234-5678", requestedAt: NOW.toISOString() }]);
    expect((await rejects(mock.api.check.sendPartial({ ...newAnswers(), at: "birth" }))).code).toBe("conflict");
  });
});
