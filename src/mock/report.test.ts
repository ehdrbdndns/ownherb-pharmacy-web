// 경과 리포트 · 연락 완료 API 이음매 (티켓 #115) — 다 드신 뒤 점검 답 → 리포트 알림 · 경보가 있으면 연락 완료 뒤.
import type { CheckAnswers, CheckInAnswers } from "../api/types";
import { createMemoryMock, type Mock } from ".";
import { setAllNo, setDx } from "../rules/check/life";
import { newAnswers } from "../rules/check/order";

// 2026-12-14 (월) 14:00 KST
const MON = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김민지", phone: "01012345678" };

/** 상담 전 체크: 잠들기 3~4일 · 강도 4 (점수 2), 1순위 고민 '잠들기 어려움' 4 */
async function sendCheck(mock: Mock, over: Partial<CheckAnswers> = {}) {
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", ...ME, requestedAt: MON.toISOString() }]);
  await mock.api.link.saveConsent({ req: { age: true, basic: true, sens: true }, opt: { noti: false, track: false, hq: false, mkt: false, wear: false } });
  await mock.api.check.submit({
    ...newAnswers(),
    birth: "19900501",
    sex: "남",
    height: 140,
    weight: 35,
    start: "body",
    body: { none: false, regions: [6], picks: { "6.1.0": { since: 2, days: 2, intensity: 4 }, "6.1.1": { since: 2, days: 4, intensity: 8 } } },
    priority: { id: "6.1.0", value: 4 },
    // 건강 · 안전은 다 답한 것 (#110)
    health: setAllNo({ answers: setDx(newAnswers(), "없음"), age: 36, sex: "남" }).health,
    ...over,
  });
}

const K = ["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"];
/** 다 드신 뒤 점검 답 (챙겨 드심 없음). core로 고친다 */
const afterCheck = (over: Partial<CheckInAnswers> = {}, core: CheckInAnswers["core"] = {}): CheckInAnswers => ({
  sideAny: false,
  side: [],
  core: { ...Object.fromEntries(K.map((k) => [k, { days: 0 }])), A02: { direction: 1 }, ...core },
  priority: 2,
  overall: 2,
  loose: false,
  newMed: false,
  surgery: false,
  ...over,
});

/** 2일치 · 12-06 수령 → 오늘(12-14) = 9일째 = 다 드신 뒤 점검 날 (점검은 이것 하나) */
async function onAfterDay(withCheck = true) {
  const mock = createMemoryMock({ now: MON });
  if (withCheck) await sendCheck(mock);
  mock.demo.completePickup({ preset: "tang-2", days: 2, receivedOn: "2026-12-06" });
  return mock;
}
/** 보낸 때 (저장소 course.reportSentAt — 안 보냈으면 null) */
const sentAt = (mock: Mock) => mock.store.get<string>("course.reportSentAt") ?? null;

describe("경과 리포트 발송", () => {
  it("다 드신 뒤 점검 전에는 리포트가 없다", async () => {
    const mock = await onAfterDay();
    expect(await mock.api.course.report()).toBeNull();
    expect(sentAt(mock)).toBeNull();
  });

  it("경보 없음: 다 드신 뒤 점검에 답하면 리포트를 보내고 받는다", async () => {
    const mock = await onAfterDay();
    const r = await mock.api.course.submitCheckIn(9, afterCheck());
    expect(r.alert).toBeNull();
    expect(sentAt(mock)).toBe(MON.toISOString());
    const rep = await mock.api.course.report();
    expect(rep).toMatchObject({ day: 9, from: { label: "복용 전" }, to: { label: "다 드신 뒤 7일" }, sentAt: MON.toISOString() });
  });

  it("경보 있음: 연락 완료 전에는 리포트가 오지 않고, 시연 페이지 '연락 완료' 뒤 온다", async () => {
    const mock = await onAfterDay();
    const r = await mock.api.course.submitCheckIn(9, afterCheck({ loose: true }));
    expect(r.alert?.status).toBe("연락 필요");
    expect(await mock.api.course.report()).toBeNull();
    expect(sentAt(mock)).toBeNull();

    expect(mock.demo.contactAlerts()).toBe("경보 1건 연락 완료 · 경과 리포트를 보냈어요");
    expect((await mock.api.course.alerts()).map((a) => a.status)).toEqual(["연락 완료"]);
    expect((await mock.api.course.alerts())[0].contactedAt).toBe(MON.toISOString());
    expect(sentAt(mock)).toBe(MON.toISOString());
    expect(await mock.api.course.report()).not.toBeNull();
  });

  it("다 드신 뒤 점검 전 경보만 연락 완료하면 리포트는 아직 보내지 않는다", async () => {
    const mock = createMemoryMock({ now: MON });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" }); // 3일째 첫 반응
    await mock.api.course.submitCheckIn(3, { ...afterCheck({ loose: true }), take: 0 });
    expect(mock.demo.contactAlerts()).toBe("경보 1건 연락 완료");
    expect(await mock.api.course.report()).toBeNull();
    expect(sentAt(mock)).toBeNull();
  });

  it("연락할 경보가 없으면 그렇다고 알린다 · 리포트는 한 번만 보낸다", async () => {
    const mock = await onAfterDay();
    expect(mock.demo.contactAlerts()).toBe("연락할 경보가 없어요");
    await mock.api.course.submitCheckIn(9, afterCheck());
    const first = sentAt(mock);
    mock.demo.advanceDays(1);
    mock.demo.contactAlerts();
    expect(first).not.toBeNull();
    expect(sentAt(mock)).toBe(first);
  });
});

describe("경과 리포트 내용 (판정 문구 없음)", () => {
  it("'가장 불편했던 것 0~10'을 복용 전과 다 드신 뒤로 비교한다", async () => {
    const mock = await onAfterDay();
    await mock.api.course.submitCheckIn(9, afterCheck({ priority: 1 }));
    expect((await mock.api.course.report())!.priority).toEqual({ label: "잠들기 어려움", from: 4, to: 1 });
  });

  it("바뀐 문항은 불편해진 것 먼저 (많이 늘어난 것부터), 그다음 줄어든 것", async () => {
    const mock = await onAfterDay();
    // 복용 전: 잠들기 2 · 자다 깸 4 / 다 드신 뒤: 잠들기 0 · 자다 깸 3 · 오후 기력 1 · 입 마름 3
    await mock.api.course.submitCheckIn(9, afterCheck({}, { K06: { days: 3, intensity: 6 }, K01: { days: 1, intensity: 1 }, K10: { days: 3, intensity: 6 } }));
    mock.demo.contactAlerts(); // 입 마름 '심함' 새로 생김 → 경보 → 연락 완료 뒤 리포트
    const rep = (await mock.api.course.report())!;
    expect(rep.changed.map((c) => `${c.name} ${c.from}→${c.to}`)).toEqual(["입 마름 0→3", "오후 기력 0→1", "잠들기 2→0", "자다 깸 4→3"]);
    expect(rep.sum).toEqual({ from: 6, to: 7 });
    expect(rep.sameCount).toBe(11);
  });

  it("리포트 이름은 점검 날(N일째)이 아니라 다 드신 뒤 며칠 — 2일치 9일째 점검 = '다 드신 뒤 7일'", async () => {
    const mock = await onAfterDay();
    await mock.api.course.submitCheckIn(9, afterCheck());
    const rep = (await mock.api.course.report())!;
    expect(rep.day).toBe(9);
    expect(rep.to.label).toBe("다 드신 뒤 7일");
  });

  it("체크 답(복용 전 기준)이 없으면 비교 없이 다 드신 뒤 값만", async () => {
    const mock = await onAfterDay(false);
    await mock.api.course.submitCheckIn(9, afterCheck({ priority: 3 }));
    const rep = (await mock.api.course.report())!;
    expect(rep.from).toBeNull();
    expect(rep.priority).toEqual({ label: "가장 불편한 것", from: null, to: 3 });
    expect(rep.changed).toEqual([]);
  });

  it("'처음으로'는 리포트도 지운다", async () => {
    const mock = await onAfterDay();
    await mock.api.course.submitCheckIn(9, afterCheck());
    mock.demo.reset();
    expect(await mock.api.course.report()).toBeNull();
  });
});
