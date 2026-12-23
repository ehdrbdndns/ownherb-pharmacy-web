// 예약 규칙 — 화면과 가짜 구현(그리고 실제 서버를 만들 때 맞출 기준)이 같이 쓰는 값 · 함수. 시각은 늘 인자로 받는다(시계는 한 곳).
// 예약은 네이버 예약으로만 받는다(ADR 0003). 고객 웹은 그 결과를 읽기만 하므로 바꾸기 · 취소 · 승인 규칙은 없다.
import type { Booking, BookingSlotInput, Course } from "../api/types";
import { daysBetween, kstDate } from "./date";

/** 진행 중인 예약 (확정이고 아직 끝나지 않음) */
export const isOpenBooking = (b: Pick<Booking, "status">) => b.status === "확정";

/** 예약 시각 (밀리초). 날짜 · 시간은 한국 기준 */
export const slotMs = (s: BookingSlotInput) => Date.parse(`${s.date}T${s.time}:00+09:00`);
/** 예약 시각까지 남은 분 (지났으면 음수) */
export const minutesLeft = (b: Pick<Booking, "date" | "time">, now: Date) => (slotMs(b) - now.getTime()) / 60000;

/**
 * 복약 문서가 생기기 전(6단계 전) 홈이 어느 단계인가.
 * - confirmed: 확정 예약이 오늘이나 뒤에 있음 → 'OOO님 · 상담까지 n일' + 상담 전 체크 (여럿이면 가장 가까운 확정)
 * - none: 그런 예약이 없음(처음 · 취소 · 지난 예약뿐) → 예약 없는 홈 ('상담 예약하기' 칸 → 네이버 예약)
 * 앱 연결 전(첫 방문)은 이 함수 밖에서 가른다 — 앱 시작 · 연결 · 동의.
 */
export type HomeStage = { kind: "none" } | { kind: "confirmed"; booking: Booking };

export function homeStage(list: Booking[], now: Date): HomeStage {
  const today = kstDate(now);
  // 확정은 그날 하루 내내 (상담 시각이 지나도 오늘이면 '오늘 상담이 있어요')
  const confirmed = list.filter((b) => isOpenBooking(b) && b.date >= today).sort((a, b) => slotMs(a) - slotMs(b))[0];
  return confirmed ? { kind: "confirmed", booking: confirmed } : { kind: "none" };
}

/** 그 예약의 손님이 전에 온 적 있나 — 끝난(수령 완료) 예약이 있거나, 지금 약을 드시는 사람(course)이다 */
export const hasVisited = (b: Booking, list: Booking[], course: Pick<Course, "name" | "forChild">) =>
  (b.name === course.name && (b.target === "아이") === !!course.forChild) ||
  list.some((x) => x.status === "완료" && x.target === b.target && (b.target === "본인" || x.name === b.name));

/** 상담까지 남은 날 (오늘 = 0) */
export const daysUntil = (b: Pick<Booking, "date">, now: Date) => daysBetween(kstDate(now), b.date);

/** 아직 시각이 오지 않은 진행 중 예약, 가까운 것부터 */
export const nextBookings = (list: Booking[], now: Date) => list.filter((b) => isOpenBooking(b) && !isPastBooking(b, now)).sort((a, b) => slotMs(a) - slotMs(b));

/** 지난 예약: 끝난(취소 · 완료) 예약이거나 예약 시각이 지난 예약 */
export const isPastBooking = (b: Pick<Booking, "status" | "date" | "time">, now: Date) => !isOpenBooking(b) || minutesLeft(b, now) <= 0;
