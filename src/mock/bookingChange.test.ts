// 예약 취소 · 바꾸기 규칙 · 대상 바꾸기 · 방문 전 확인 — API 묶음(메모리 가짜 구현)에서 본 동작.
import { createMemoryMock } from ".";
import { linked, NOW, rejects } from "./testKit";

describe("예약 취소", () => {
  it("진행 중 예약을 취소하면 '취소'가 되고 그 시간은 다시 빈다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({ date: "2026-12-15", time: "11:00" });
    const done = await api.booking.cancel(b.id, "일정이 생겼어요");
    expect(done).toMatchObject({ status: "취소", cancelReason: "일정이 생겼어요" });
    const day = (await api.booking.days()).find((d) => d.date === "2026-12-15");
    expect(day?.slots.find((s) => s.time === "11:00")?.state).toBe("free");
  });

  it("이유는 안 골라도 되지만 목록 밖 이유는 거절한다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({ date: "2026-12-15", time: "11:00" });
    expect((await rejects(api.booking.cancel(b.id, "그냥"))).code).toBe("invalid-input");
    expect((await api.booking.cancel(b.id)).status).toBe("취소");
  });

  it("이미 끝난 예약은 다시 취소할 수 없고, 취소하면 같은 대상이 새로 예약할 수 있다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({ date: "2026-12-15", time: "11:00" });
    await api.booking.cancel(b.id);
    expect((await rejects(api.booking.cancel(b.id))).code).toBe("conflict");
    expect((await api.booking.request({ date: "2026-12-15", time: "12:00" })).status).toBe("승인 대기");
  });

  it("없는 예약은 not-found", async () => {
    const { api } = createMemoryMock({ now: NOW });
    expect((await rejects(api.booking.cancel("없는-id"))).code).toBe("not-found");
  });
});

describe("예약 바꾸기 규칙", () => {
  it("승인 대기는 언제든 바꾼다 (다시 승인 대기)", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({ date: "2026-12-14", time: "15:00" });
    expect(await api.booking.change(b.id, { date: "2026-12-15", time: "11:00" })).toMatchObject({ date: "2026-12-15", time: "11:00", status: "승인 대기" });
  });

  it("확정 예약은 예약 4시간 전까지만 바꾼다", async () => {
    const { api, demo } = createMemoryMock({ now: NOW });
    await linked(api);
    // 14:00 지금: 18:00 예약 = 정확히 4시간 전 → 이미 늦음 / 19:30 = 5시간 30분 전 → 가능
    const late = await api.booking.request({ date: "2026-12-14", time: "18:00", target: { kind: "아이", name: "김하준" } });
    const early = await api.booking.request({ date: "2026-12-14", time: "19:30" });
    demo.approveBooking();
    demo.approveBooking();
    expect((await api.booking.mine()).map((b) => b.status)).toEqual(["확정", "확정"]);
    const e = await rejects(api.booking.change(late.id, { date: "2026-12-15", time: "11:00" }));
    expect(e).toMatchObject({ code: "conflict", message: "예약 4시간 전까지만 바꿀 수 있어요" });
    expect((await api.booking.change(early.id, { date: "2026-12-15", time: "11:00" })).status).toBe("승인 대기");
  });

  it("취소한 예약은 바꿀 수 없다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({ date: "2026-12-15", time: "11:00" });
    await api.booking.cancel(b.id);
    expect((await rejects(api.booking.change(b.id, { date: "2026-12-15", time: "12:00" }))).code).toBe("conflict");
  });
});

describe("대상 바꾸기", () => {
  it("본인 예약을 다른 분으로 바꾸면 예약자가 그분 이름 · 휴대폰으로 바뀌고, 시간은 그대로다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({ date: "2026-12-15", time: "11:00" });
    const next = await api.booking.changeTarget(b.id, { kind: "다른 분", name: "이민수", phone: "010-9999-8888" });
    expect(next).toMatchObject({ target: "다른 분", name: "이민수", phone: "010-9999-8888", date: "2026-12-15", time: "11:00", status: "승인 대기" });
    expect((await api.booking.changeTarget(b.id, { kind: "본인" })).name).toBe("김민지");
  });

  it("이미 진행 중 예약이 있는 대상으로는 바꿀 수 없다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    await api.booking.request({ date: "2026-12-15", time: "11:00" });
    const kid = await api.booking.request({ date: "2026-12-15", time: "12:00", target: { kind: "아이", name: "김하준" } });
    expect((await rejects(api.booking.changeTarget(kid.id, { kind: "본인" }))).code).toBe("conflict");
  });
});
