// 복약 중 API 이음매 (티켓 #113) — 시연 페이지 '수령 완료'가 복약 문서를 만들고, API가 그것을 돌려준다.
import { createMemoryMock } from ".";
import { linked, NOW } from "./testKit";

// 2026-12-14 (월) 14:00 KST
const MON = new Date("2026-12-14T05:00:00Z");

describe("복약 문서 (course.current)", () => {
  it("수령 완료 전에는 없다", async () => {
    const { api } = createMemoryMock({ now: MON });
    expect(await api.course.current()).toBeNull();
  });

  it("수령 완료 뒤에는 수령일 · 복용 일수 · 하루 시간표 · 점검 일정이 담긴 문서가 있다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-07" });

    const course = await api.course.current();
    expect(course).toMatchObject({
      startDate: "2026-12-07",
      days: 14,
      form: "탕",
      timing: "식후 30분",
      doses: [
        { slot: "아침", time: "08:00", what: "탕약 1봉" },
        { slot: "저녁", time: "18:30", what: "탕약 1봉" },
      ],
      baseline: null, // 복용 전 기준은 상담 전 체크 답에서 온다 (#114가 잇는다)
    });
    expect(course?.checks.map((c) => [c.day, c.date, c.stage])).toEqual([
      [3, "2026-12-09", "첫 반응"],
      [7, "2026-12-13", "중간 점검"],
      [21, "2026-12-27", "다 드신 뒤"],
    ]);
  });

  it("고객에게 가는 문서에는 처방 이름 칸이 없다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const keys = Object.keys((await api.course.current()) ?? {});
    expect(keys).not.toContain("prescription");
    expect(keys).not.toContain("prescriptionName");
  });

  it("수령일이 오늘보다 뒤이거나 일수가 1 미만이면 만들지 않고 이유를 글로 돌려준다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    expect(demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-15" })).toMatch(/오늘보다 뒤/);
    expect(demo.completePickup({ preset: "tang-2", days: 0, receivedOn: "2026-12-14" })).toMatch(/1일 이상/);
    expect(await api.course.current()).toBeNull();
  });

  it("날짜를 넘겨도 문서는 그대로다 (n일째 · 다음 점검은 화면이 시계로 센다)", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const before = await api.course.current();
    demo.advanceDays(5);
    expect(await api.course.current()).toEqual(before);
  });

  it("'처음으로'는 복약 문서도 지운다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    demo.reset();
    expect(await api.course.current()).toBeNull();
  });
});

describe("수령 완료 → 그 상담 예약은 '완료'", () => {
  it("상담 시각 전에 수령을 마쳐도 그날 예약은 '완료'가 되고, 다음 상담을 바로 신청할 수 있다", async () => {
    const { api, demo } = createMemoryMock({ now: NOW }); // 12월 14일 14:00
    await linked(api);
    const today = await api.booking.request({ date: "2026-12-14", time: "18:30" });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    expect((await api.booking.mine()).find((b) => b.id === today.id)?.status).toBe("완료");
    await expect(api.booking.request({ date: "2026-12-16", time: "11:00" })).resolves.toMatchObject({ status: "승인 대기" });
  });
});

describe("새로 수령하면 앞 복약의 기록을 넘기지 않는다", () => {
  /** 14일치 11-24 수령 → 오늘(12-14) 21일째 다 드신 뒤 점검까지 답하고 경보 · 보류가 남은 상태 */
  async function afterFirstCourse() {
    const mock = createMemoryMock({ now: MON });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-11-24" });
    const K = Object.fromEntries(["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"].map((k) => [k, { days: 0 }]));
    await mock.api.course.submitCheckIn(21, { sideAny: false, side: [], core: { ...K, A02: { direction: 1 } }, priority: 0, overall: 2, loose: true, newMed: false, surgery: false });
    mock.demo.setHold("hold", 2);
    return mock;
  }

  it("점검 기록 · 경보 · 리포트 · 보류가 비고, 새 복약 1일째에 3일 · 7일 점검이 '답함'이 아니다", async () => {
    const mock = await afterFirstCourse();
    expect(await mock.api.course.checkIns()).toHaveLength(1);
    expect(await mock.api.course.alerts()).toHaveLength(1);
    mock.demo.contactAlerts(); // 리포트 발송
    expect(await mock.api.course.report()).not.toBeNull();

    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14", forChild: "서연" });
    expect(await mock.api.course.checkIns()).toEqual([]);
    expect(await mock.api.course.alerts()).toEqual([]);
    expect(await mock.api.course.report()).toBeNull();
    expect(await mock.api.course.hold()).toBeNull();
  });

  it("새 복약의 3일째 점검을 열고 보낼 수 있다 (앞 복약의 3일째 기록에 막히지 않음)", async () => {
    const mock = await afterFirstCourse();
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" }); // 오늘 3일째
    const K = Object.fromEntries(["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"].map((k) => [k, { days: 0 }]));
    await expect(
      mock.api.course.submitCheckIn(3, { take: 0, sideAny: false, side: [], core: { ...K, A02: { direction: 1 } }, priority: 0, overall: 2, loose: false, newMed: false, surgery: false }),
    ).resolves.toMatchObject({ alert: null });
  });
});

describe("수령 완료 → 그때 진행 중이던 예약은 날짜와 상관없이 '완료'", () => {
  it("수령일 뒤 날짜로 잡힌 확정 예약(이 수령으로 이어진 상담)도 '완료'가 되고, 수령 뒤에 새로 신청한 예약만 다음 상담으로 남는다", async () => {
    const { api, demo } = createMemoryMock({ now: NOW }); // 12월 14일 14:00
    await linked(api);
    const later = await api.booking.request({ date: "2026-12-17", time: "11:00" });
    demo.approveBooking();
    expect((await api.booking.mine()).find((b) => b.id === later.id)?.status).toBe("확정");

    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    expect((await api.booking.mine()).find((b) => b.id === later.id)?.status).toBe("완료");

    const next = await api.booking.request({ date: "2026-12-18", time: "11:00" });
    expect((await api.booking.mine()).find((b) => b.id === next.id)?.status).toBe("승인 대기");
  });
});
