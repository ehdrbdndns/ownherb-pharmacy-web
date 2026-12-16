// 예약 규칙 — 홈 단계(homeStage) 고르기 (QA 버그 1: 취소 뒤 옛 거절 까닭이 다시 보이던 것)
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

describe("homeStage — 거절 · 만료 까닭(ended)", () => {
  it("가장 최근에 신청한 예약이 거절이면 ended", () => {
    const declined = bk("거절");
    expect(homeStage([bk("취소"), declined], NOW)).toEqual({ kind: "ended", booking: declined });
  });

  it("가장 최근에 신청한 예약이 만료여도 ended", () => {
    const expired = bk("만료");
    expect(homeStage([expired], NOW)).toEqual({ kind: "ended", booking: expired });
  });

  it("거절 뒤에 새로 신청한 예약을 취소하면 옛 거절 까닭은 보이지 않는다 (none)", () => {
    expect(homeStage([bk("거절"), bk("취소", "2026-12-16")], NOW)).toEqual({ kind: "none" });
  });

  it("만료 뒤에 새로 신청한 예약이 있으면 그 예약 단계다", () => {
    const pending = bk("승인 대기", "2026-12-16");
    expect(homeStage([bk("만료"), pending], NOW)).toEqual({ kind: "pending", booking: pending });
  });
});
