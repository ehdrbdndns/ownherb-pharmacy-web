// 승인 대기 4시간 만료 (이슈 #120) — API 묶음(메모리 가짜 구현)에서 본 동작. 실제 서버도 같은 규칙을 지킨다.
import { createMemoryMock } from ".";
import { linked, NOW, rejects } from "./testKit";

const HOUR = 3600e3;

describe("승인 대기 4시간 만료", () => {
  it("신청하면 4시간 뒤가 만료 시각이고, 그 전까지는 승인 대기", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api);
    const b = await mock.api.booking.request({ date: "2026-12-15", time: "11:00" });
    expect(b.expiresAt).toBe(new Date(NOW.getTime() + 4 * HOUR).toISOString());
    mock.store.set("clock.offsetMs", 4 * HOUR - 60e3);
    expect((await mock.api.booking.mine())[0].status).toBe("승인 대기");
  });

  it("4시간 안에 한약사가 답하지 않으면 '만료' — 시간이 다시 비고, 같은 대상이 새로 예약할 수 있다", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api);
    await mock.api.booking.request({ date: "2026-12-15", time: "11:00" });
    mock.store.set("clock.offsetMs", 4 * HOUR);
    const [b] = await mock.api.booking.mine();
    expect(b.status).toBe("만료");
    expect((await rejects(mock.api.booking.cancel(b.id))).code).toBe("conflict");
    expect(mock.demo.approveBooking()).toBe("승인 대기 예약이 없어요");
    const day = (await mock.api.booking.days()).find((d) => d.date === "2026-12-15");
    expect(day?.slots.find((s) => s.time === "11:00")?.state).toBe("free");
    expect((await mock.api.booking.request({ date: "2026-12-15", time: "11:00" })).status).toBe("승인 대기");
  });

  it("예약 시각이 4시간보다 먼저면 그 시각이 만료 시각", async () => {
    const mock = createMemoryMock({ now: NOW }); // 14:00
    await linked(mock.api);
    const b = await mock.api.booking.request({ date: "2026-12-14", time: "15:00" });
    expect(b.expiresAt).toBe("2026-12-14T06:00:00.000Z");
  });

  it("확정 · 거절되면 만료 시각은 지운다 (확정 예약은 만료되지 않는다)", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api);
    await mock.api.booking.request({ date: "2026-12-15", time: "11:00" });
    mock.demo.approveBooking();
    mock.store.set("clock.offsetMs", 5 * HOUR);
    const [b] = await mock.api.booking.mine();
    expect(b).toMatchObject({ status: "확정" });
    expect(b.expiresAt).toBeUndefined();
  });

  it("시간을 바꾸면 바꾼 때부터 다시 4시간", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api);
    const b = await mock.api.booking.request({ date: "2026-12-15", time: "11:00" });
    mock.store.set("clock.offsetMs", 3 * HOUR);
    const changed = await mock.api.booking.change(b.id, { date: "2026-12-15", time: "15:00" });
    expect(changed.expiresAt).toBe(new Date(NOW.getTime() + 7 * HOUR).toISOString());
    mock.store.set("clock.offsetMs", 5 * HOUR);
    expect((await mock.api.booking.mine())[0].status).toBe("승인 대기");
  });

  it("상담 시각이 지난 확정 예약은 같은 대상의 다음 예약을 막지 않는다 (6단계 '다음 상담 예약')", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api);
    await mock.api.booking.request({ date: "2026-12-14", time: "15:00" });
    mock.demo.approveBooking();
    expect((await rejects(mock.api.booking.request({ date: "2026-12-16", time: "11:00" }))).code).toBe("conflict");
    mock.store.set("clock.offsetMs", 2 * HOUR); // 16:00 — 상담 시각이 지남
    expect((await mock.api.booking.request({ date: "2026-12-16", time: "11:00" })).status).toBe("승인 대기");
  });
});
