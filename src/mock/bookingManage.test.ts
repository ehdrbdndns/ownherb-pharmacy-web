// 예약 대상 · 바꾸기 · 취소 · 방문 전 확인 — API 묶음(메모리 가짜 구현)에서 본 동작. 화면 시험은 app/booking/BookingManage.test.tsx.
import { createMemoryMock } from ".";
import { linked, NOW, rejects } from "./testKit";

describe("예약 대상 3가지", () => {
  it("대상을 안 고르면 본인이고, 예약자는 연결한 이름 · 휴대폰이다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({ date: "2026-12-15", time: "11:00" });
    expect(b).toMatchObject({ target: "본인", name: "김민지", phone: "010-1234-5678" });
  });

  it("휴대폰 없는 아이: 예약 이름은 아이, 휴대폰은 보호자(연결한 번호) 그대로", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({ date: "2026-12-15", time: "11:00", target: { kind: "아이", name: "김하준" } });
    expect(b).toMatchObject({ target: "아이", name: "김하준", phone: "010-1234-5678", guardianName: "김민지" });
  });

  it("다른 분이 방문: 예약자가 그분 이름 · 휴대폰으로 바뀐다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const b = await api.booking.request({
      date: "2026-12-15",
      time: "11:00",
      target: { kind: "다른 분", name: "이민수", phone: "01099998888" },
    });
    expect(b).toMatchObject({ target: "다른 분", name: "이민수", phone: "010-9999-8888" });
    expect((await api.booking.mine())[0]).toMatchObject({ name: "이민수", phone: "010-9999-8888" });
  });

  it("아이 이름이 없거나 다른 분 번호가 틀리면 거절한다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const slot = { date: "2026-12-15", time: "11:00" };
    expect((await rejects(api.booking.request({ ...slot, target: { kind: "아이", name: " " } }))).code).toBe("invalid-input");
    expect((await rejects(api.booking.request({ ...slot, target: { kind: "다른 분", name: "이민수", phone: "123" } }))).code).toBe("invalid-input");
  });

  it("다른 분 번호가 지금 연결한 번호면 거절한다 (본인이면 '본인'을 고르게)", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    const e = await rejects(api.booking.request({ date: "2026-12-15", time: "11:00", target: { kind: "다른 분", name: "이민수", phone: "010-1234-5678" } }));
    expect(e.code).toBe("invalid-input");
    expect(e.message).toContain("본인");
  });

  it("대상이 다르면 진행 중 예약을 따로 가질 수 있고, 같은 대상은 하나만이다", async () => {
    const { api } = createMemoryMock({ now: NOW });
    await linked(api);
    await api.booking.request({ date: "2026-12-15", time: "11:00" });
    await api.booking.request({ date: "2026-12-15", time: "12:00", target: { kind: "아이", name: "김하준" } });
    await api.booking.request({ date: "2026-12-15", time: "13:00", target: { kind: "다른 분", name: "이민수", phone: "010-9999-8888" } });
    expect(await api.booking.mine()).toHaveLength(3);
    expect((await rejects(api.booking.request({ date: "2026-12-16", time: "11:00" }))).code).toBe("conflict");
    expect((await rejects(api.booking.request({ date: "2026-12-16", time: "12:00", target: { kind: "아이", name: "김하준" } }))).code).toBe("conflict");
    // 다른 아이는 따로
    await api.booking.request({ date: "2026-12-16", time: "12:00", target: { kind: "아이", name: "김하윤" } });
    expect(await api.booking.mine()).toHaveLength(4);
  });
});
