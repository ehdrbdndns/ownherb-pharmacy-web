// 예약 규칙 — 홈 단계(homeStage): 네이버 예약을 읽은 결과로 confirmed(상담까지 n일) · none(예약 없는 홈) 둘만 (ADR 0003)
import type { Booking, BookingStatus } from "../api/types";
import { homeStage } from "./booking";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

let seq = 0;
const bk = (status: BookingStatus, date = "2026-12-15", time = "11:00"): Booking => ({
  id: `b${++seq}`,
  code: "1234",
  date,
  time,
  status,
  target: "본인",
  name: "김지수",
  phone: "010-1234-5678",
  requestedAt: NOW.toISOString(),
});

describe("homeStage", () => {
  it("예약이 없으면 none", () => {
    expect(homeStage([], NOW)).toEqual({ kind: "none" });
  });

  it("확정 예약이 오늘이나 뒤에 있으면 confirmed — 여럿이면 가장 가까운 것", () => {
    const near = bk("확정", "2026-12-15");
    expect(homeStage([bk("확정", "2026-12-17"), near], NOW)).toEqual({ kind: "confirmed", booking: near });
  });

  it("확정 예약은 상담 시각이 지나도 그날 하루는 confirmed", () => {
    const today = bk("확정", "2026-12-14", "11:00");
    expect(homeStage([today], NOW)).toEqual({ kind: "confirmed", booking: today });
  });

  it("취소 · 완료 · 지난 날짜의 확정만 있으면 none", () => {
    expect(homeStage([bk("취소"), bk("완료"), bk("확정", "2026-12-13")], NOW)).toEqual({ kind: "none" });
  });
});
