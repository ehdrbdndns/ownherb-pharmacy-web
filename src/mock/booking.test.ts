// 가짜 구현 — 예약은 읽기만 (ADR 0003). 시연 [네이버 예약 들어옴]이 연결한 사람(본인)의 확정 예약을 만든다.
import { createMemoryMock } from ".";
import { linked, NOW } from "./testKit";

describe("예약 (가짜 구현)", () => {
  it("API에는 내 예약 보기 · 예약자 바꾸기만 있다", () => {
    expect(Object.keys(createMemoryMock({ now: NOW }).api.booking).sort()).toEqual(["changeTarget", "mine"]);
  });

  it("[네이버 예약 들어옴] — 연결 전이면 만들지 않는다", async () => {
    const { api, demo } = createMemoryMock({ now: NOW });
    expect(demo.naverBooking({ date: "2026-12-15", time: "11:00" })).toBe("먼저 앱을 연결해 주세요");
    expect(await api.booking.mine()).toEqual([]);
  });

  it("[네이버 예약 들어옴] — 연결한 사람 이름 · 번호로 확정 예약 하나, 진행 중이면 더 만들지 않는다", async () => {
    const { api, demo } = createMemoryMock({ now: NOW });
    await linked(api, "김민지", "010-1234-5678");
    expect(demo.naverBooking({ date: "2026-12-15", time: "11:00" })).toBe("12월 15일 (화) 11:00 확정");
    const [b] = await api.booking.mine();
    expect(b).toMatchObject({ date: "2026-12-15", time: "11:00", status: "확정", target: "본인", name: "김민지", phone: "010-1234-5678" });
    expect(b.code).toMatch(/^\d{4}$/);
    expect(demo.naverBooking({ date: "2026-12-16", time: "11:00" })).toBe("이미 진행 중인 예약이 있어요");
    expect(await api.booking.mine()).toHaveLength(1);
  });

  it("예약자 바꾸기 — 다른 분으로 바꾸면 그분 이름 · 번호, 시간 · 상태는 그대로", async () => {
    const { api, demo } = createMemoryMock({ now: NOW });
    await linked(api);
    demo.naverBooking({ date: "2026-12-15", time: "11:00" });
    const [b] = await api.booking.mine();
    const next = await api.booking.changeTarget(b.id, { kind: "다른 분", name: "이민수", phone: "01099998888" });
    expect(next).toMatchObject({ target: "다른 분", name: "이민수", phone: "010-9999-8888", date: "2026-12-15", time: "11:00", status: "확정" });
  });
});
