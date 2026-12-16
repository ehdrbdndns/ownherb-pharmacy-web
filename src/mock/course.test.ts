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
