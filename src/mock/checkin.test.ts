// 점검 · 지금 컨디션 API 이음매 (티켓 #114) — 복용 전 기준 채우기 · 보내기 · 안전 신호 · 경보 기록.
import type { CheckAnswers, CheckInAnswers } from "../api/types";
import { createMemoryMock, type Mock } from ".";
import { setAllNo, setDx } from "../rules/check/life";
import { newAnswers } from "../rules/check/order";
import { rejects } from "./testKit";

// 2026-12-14 (월) 14:00 KST
const MON = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김민지", phone: "01012345678" };

/** 상담 전 체크를 API로 보낸다 (확정 예약 · 앱 연결은 저장소에 미리 채움) */
async function sendCheck(mock: Mock, over: Partial<CheckAnswers> = {}) {
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", ...ME, requestedAt: MON.toISOString() }]);
  await mock.api.link.saveConsent({ req: { age: true, basic: true, sens: true }, opt: { noti: false, track: false, hq: false, mkt: false, wear: false } });
  await mock.api.check.submit({
    ...newAnswers(),
    birth: "19900501",
    sex: "여",
    height: 140,
    weight: 35,
    start: "body",
    body: { none: false, regions: [6], picks: { "6.1.0": { since: 2, days: 2, intensity: 4 } } },
    priority: { id: "6.1.0", value: 4 },
    mens: 2, mensDetail: { lmp: "unknown", col: 0, clot: 0 },
    // 건강 · 안전은 다 답한 것 (#110)
    health: setAllNo({ answers: setDx(newAnswers(), "없음"), age: 36, sex: "여" }).health,
    preg: { now: 0, plan: 0, lact: 0, ivf: 0, maybe: 0 },
    ...over,
  });
}

const K = ["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"];
/** 다 답한 점검 (아무 일 없음). over로 고친다 */
const fullCheck = (over: Partial<CheckInAnswers> = {}, core: CheckInAnswers["core"] = {}): CheckInAnswers => ({
  take: 0,
  sideAny: false,
  side: [],
  core: { ...Object.fromEntries(K.map((k) => [k, { days: 0 }])), A02: { direction: 1 }, ...core },
  priority: 2,
  overall: 2,
  loose: false,
  newMed: false,
  pregnant: false,
  surgery: false,
  ...over,
});
const fullCondition = (core: CheckInAnswers["core"] = {}): CheckInAnswers => ({
  side: [],
  core: { ...Object.fromEntries(K.map((k) => [k, { days: 0 }])), A01: { direction: 2 }, A02: { direction: 1 }, ...core },
  taste: 2,
  ease: 2,
});

describe("복용 전 기준 (수령 완료 때 상담 전 체크 답에서)", () => {
  it("보낸 체크가 있으면 핵심 18문항 · 1순위 고민 · 성별 · 생년월일이 채워진다", async () => {
    const mock = createMemoryMock({ now: MON });
    await sendCheck(mock);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" });
    const b = (await mock.api.course.current())!.baseline!;
    expect(b.core.K05).toBe(2); // 3~4일 · 강도 4 → (2 + 2) / 2
    expect(b.core.K01).toBe(0);
    expect(b.priority).toEqual({ label: "잠들기 어려움", value: 4 });
    expect(b.sex).toBe("여");
    expect(b.birth).toBe("19900501");
  });

  it("보낸 체크가 없으면 기준은 없다 (null)", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" });
    expect((await api.course.current())!.baseline).toBeNull();
  });
});

describe("점검 보내기", () => {
  // 수령일 12-12 → 오늘(12-14) = 3일째 = 첫 반응
  async function ready(withCheck = true) {
    const mock = createMemoryMock({ now: MON });
    if (withCheck) await sendCheck(mock);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" });
    return mock;
  }

  it("점검 날에 다 답해 보내면 기록이 남고, 아무 조건도 없으면 안전 신호 · 경보가 없다", async () => {
    const { api } = await ready();
    const r = await api.course.submitCheckIn(3, fullCheck());
    expect(r.record).toMatchObject({ kind: "check-in", day: 3, stage: "첫 반응", safety: null, reasons: [] });
    expect(r.alert).toBeNull();
    expect((await api.course.checkIns()).map((x) => x.day)).toEqual([3]);
    expect(await api.course.alerts()).toEqual([]);
  });

  it("새 증상 '검은 변'이면 안전 신호 119 · 경보 '연락 필요'", async () => {
    const { api } = await ready();
    const r = await api.course.submitCheckIn(3, fullCheck({ sideAny: true, side: ["검은 변"] }));
    expect(r.record.safety).toBe("119");
    expect(r.alert).toMatchObject({ status: "연락 필요", safety: "119", day: 3, kind: "check-in", recordId: r.record.id });
    expect((await api.course.alerts()).map((a) => a.status)).toEqual(["연락 필요"]);
  });

  it("복용 전 기준보다 2단계 이상 오르면 경보 (잠들기 2 → 4)", async () => {
    const { api } = await ready();
    const r = await api.course.submitCheckIn(3, fullCheck({}, { K05: { days: 4, intensity: 9 } }));
    expect(r.alert?.reasons.map((x) => x.kind)).toEqual(["worse", "severe"]);
    expect(r.record.core.K05).toBe(4);
  });

  it("체크 답이 없으면 2단계 악화는 못 보지만 '심함' 이상은 경보로 본다", async () => {
    const { api } = await ready(false);
    const r = await api.course.submitCheckIn(3, fullCheck({ pregnant: undefined }, { K05: { days: 3, intensity: 6 } }));
    expect(r.alert?.reasons.map((x) => x.kind)).toEqual(["severe"]);
  });

  it("체크 답이 없으면 생리통 · 임신 질문 없이도 다 답한 것으로 본다", async () => {
    const { api } = await ready(false);
    const a = fullCheck();
    delete a.pregnant;
    await expect(api.course.submitCheckIn(3, a)).resolves.toBeTruthy();
  });

  it("열리기 전 · 이미 답했으면 conflict, 덜 답했으면 invalid-input", async () => {
    const { api } = await ready();
    expect((await rejects(api.course.submitCheckIn(7, fullCheck()))).code).toBe("conflict"); // 7일째 점검은 아직
    expect((await rejects(api.course.submitCheckIn(3, { ...fullCheck(), overall: undefined }))).code).toBe("invalid-input");
    await api.course.submitCheckIn(3, fullCheck());
    expect((await rejects(api.course.submitCheckIn(3, fullCheck()))).code).toBe("conflict");
  });

  it("점검 날이 지나도 다음 점검 날 전까지는 보낼 수 있고, 다음 점검 날이 되면 닫힌다 (R1)", async () => {
    const { api, demo } = await ready();
    demo.advanceDays(2); // 5일째
    const r = await api.course.submitCheckIn(3, fullCheck());
    expect(r.record).toMatchObject({ kind: "check-in", day: 3, stage: "첫 반응" });

    const late = await ready();
    late.demo.advanceDays(4); // 7일째 — 3일째 점검은 닫히고 7일째 점검이 열림
    expect((await rejects(late.api.course.submitCheckIn(3, fullCheck()))).code).toBe("conflict");
    await late.api.course.submitCheckIn(7, fullCheck());
  });

  it("시연 페이지 '다음 점검 날로'는 시계를 다음 점검 날로 옮긴다", async () => {
    const { api, demo } = await ready();
    expect(demo.toNextCheckIn()).toBe("점검 날(7일째 · 중간 점검)로 넘겼어요");
    await api.course.submitCheckIn(7, fullCheck());
    expect(demo.toNextCheckIn()).toBe("점검 날(21일째 · 다 드신 뒤)로 넘겼어요");
  });

  it("복약 중이 아니면 conflict", async () => {
    const { api } = createMemoryMock({ now: MON });
    expect((await rejects(api.course.submitCheckIn(3, fullCheck()))).code).toBe("conflict");
    expect((await rejects(api.course.submitCondition(fullCondition()))).code).toBe("conflict");
  });
});

describe("지금 컨디션 보내기", () => {
  it("점검 날이 아니어도 남기고, 그날 n일째로 기록된다", async () => {
    const mock = createMemoryMock({ now: MON });
    await sendCheck(mock);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-10" }); // 5일째
    const r = await mock.api.course.submitCondition(fullCondition());
    expect(r.record).toMatchObject({ kind: "condition", day: 5, safety: null, reasons: [] });
    expect(r.alert).toBeNull();
  });

  it("복용 전 기준보다 2단계 이상 악화면 경보", async () => {
    const mock = createMemoryMock({ now: MON });
    await sendCheck(mock);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-10" });
    const r = await mock.api.course.submitCondition(fullCondition({ K05: { days: 4, intensity: 9 } }));
    expect(r.alert?.reasons.map((x) => x.kind)).toEqual(["worse"]);
  });

  it("덜 답했으면 invalid-input", async () => {
    const mock = createMemoryMock({ now: MON });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-10" });
    expect((await rejects(mock.api.course.submitCondition({ side: [], core: {} }))).code).toBe("invalid-input");
  });
});

it("'처음으로'는 점검 기록 · 경보도 지운다", async () => {
  const mock = createMemoryMock({ now: MON });
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" });
  await mock.api.course.submitCheckIn(3, fullCheck({ loose: true }));
  mock.demo.reset();
  expect(await mock.api.course.checkIns()).toEqual([]);
  expect(await mock.api.course.alerts()).toEqual([]);
});
