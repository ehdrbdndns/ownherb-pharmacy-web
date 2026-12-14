// 방문 전 확인 — 규칙(시작 4시간 전 ~ 1시간 전, 확정, 한 번 답하면 끝)을 시계로 시험한다.
import { showVisitCheck } from "../api/bookingRules";
import { createMemoryMock } from ".";
import { linked, NOW, rejects } from "./testKit";

const at = (hhmm: string) => new Date(`2026-12-14T${hhmm}:00+09:00`);
const b = (time: string, status: "확정" | "승인 대기" = "확정", visitConfirmed = false) => ({ status, date: "2026-12-14", time, visitConfirmed });

describe("방문 전 확인 카드가 뜨는 때", () => {
  it("확정 예약이 시작 4시간 전 ~ 1시간 전일 때만 뜬다", () => {
    expect(showVisitCheck(b("18:00"), at("13:59"))).toBe(false); // 4시간 1분 전
    expect(showVisitCheck(b("18:00"), at("14:00"))).toBe(true); // 정확히 4시간 전
    expect(showVisitCheck(b("18:00"), at("16:59"))).toBe(true); // 1시간 1분 전
    expect(showVisitCheck(b("18:00"), at("17:00"))).toBe(false); // 정확히 1시간 전부터는 출발 때
    expect(showVisitCheck(b("18:00"), at("18:30"))).toBe(false); // 지난 뒤
  });

  it("승인 대기이거나 이미 답했으면 안 뜬다", () => {
    expect(showVisitCheck(b("18:00", "승인 대기"), at("15:00"))).toBe(false);
    expect(showVisitCheck(b("18:00", "확정", true), at("15:00"))).toBe(false);
  });
});

describe("방문 전 확인 답하기", () => {
  it("카드가 뜨기 전에는 답할 수 없다 (conflict)", async () => {
    const { api, demo } = createMemoryMock({ now: NOW });
    await linked(api);
    const book = await api.booking.request({ date: "2026-12-15", time: "11:00" });
    demo.approveBooking();
    expect((await rejects(api.booking.confirmVisit(book.id))).code).toBe("conflict");
  });

  it("시연 판 '방문 3시간 전으로' 뒤에 답하면 기록되고, 두 번째는 거절된다", async () => {
    const { api, demo, clock } = createMemoryMock({ now: NOW });
    await linked(api);
    const book = await api.booking.request({ date: "2026-12-15", time: "11:00" });
    expect(demo.skipToVisitSoon()).toContain("승인된 예약이 없어요");
    demo.approveBooking();
    expect(demo.skipToVisitSoon()).toContain("3시간 전");
    expect(clock.now().toISOString()).toBe("2026-12-14T23:00:00.000Z"); // 12/15 11:00 KST - 3시간 = 08:00 KST
    const done = await api.booking.confirmVisit(book.id);
    expect(done.visitConfirmed).toBe(true);
    expect((await rejects(api.booking.confirmVisit(book.id))).code).toBe("conflict");
  });
});
