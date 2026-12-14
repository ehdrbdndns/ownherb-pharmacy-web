// 예약 규칙 — 화면과 가짜 구현(그리고 실제 서버를 만들 때 맞출 기준)이 같이 쓰는 값 · 함수. 시각은 늘 인자로 받는다(시계는 한 곳).
// 원천: consult-app/src/domain/booking.ts (CANCEL_REASONS · CHECK_MIN · DEPART_MIN · CHANGE_LATE · canChange · showCheck). 예약금 · 환불 규칙은 v3에서 없어져 가져오지 않았다.
import type { Booking, BookingSlotInput } from "../api/types";

/** 취소 이유 (고르지 않아도 된다) */
export const CANCEL_REASONS = ["일정이 생겼어요", "몸 상태가 바뀌었어요", "다른 곳에서 상담해요", "기타"];

/** 확정된 예약은 시작 이 분 전까지만 바꾼다 (4시간) */
export const CHANGE_LIMIT_MIN = 240;
/** 방문 전 확인 카드는 시작 이 분 전부터 시작 1시간 전까지 뜬다 (4시간 전 ~ 1시간 전) */
export const VISIT_CHECK_FROM_MIN = 240;
export const VISIT_CHECK_UNTIL_MIN = 60;
export const CHANGE_LATE = "변경은 예약 4시간 전까지만 가능해요";

/** 진행 중인 예약 (시간을 잡고 있고 아직 끝나지 않음) */
export const isOpenBooking = (b: Pick<Booking, "status">) => b.status === "승인 대기" || b.status === "확정" || b.status === "시간 제안";

/** 예약 시각 (밀리초). 날짜 · 시간은 한국 기준 */
export const slotMs = (s: BookingSlotInput) => Date.parse(`${s.date}T${s.time}:00+09:00`);
/** 예약 시각까지 남은 분 (지났으면 음수) */
export const minutesLeft = (b: Pick<Booking, "date" | "time">, now: Date) => (slotMs(b) - now.getTime()) / 60000;

/** 지금 이 예약의 시간 · 날짜를 바꿀 수 있나: 승인 대기 · 시간 제안은 늘, 확정은 4시간 전까지 */
export const canChangeBooking = (b: Pick<Booking, "status" | "date" | "time">, now: Date) =>
  b.status === "확정" ? minutesLeft(b, now) > CHANGE_LIMIT_MIN : b.status === "승인 대기" || b.status === "시간 제안";

/** 확정 예약이 방문 전 확인 때(시작 4시간 전 ~ 1시간 전)인가. 카드는 이 동안 보이고, 답하면 '확인했어요'로 바뀐다 */
export const inVisitCheckWindow = (b: Pick<Booking, "status" | "date" | "time">, now: Date) => {
  const left = minutesLeft(b, now);
  return b.status === "확정" && left > VISIT_CHECK_UNTIL_MIN && left <= VISIT_CHECK_FROM_MIN;
};

/** 방문 전 확인에 아직 답할 수 있나 */
export const showVisitCheck = (b: Pick<Booking, "status" | "date" | "time" | "visitConfirmed">, now: Date) => inVisitCheckWindow(b, now) && !b.visitConfirmed;

/** 홈에 보일 예약: 진행 중이고 아직 안 지난 것(가까운 순). 없으면 가장 나중에 거절된 것 하나(다시 예약하게) */
export function homeBookings(list: Booking[], now: Date): Booking[] {
  const open = list.filter((b) => isOpenBooking(b) && !isPastBooking(b, now)).sort((a, b) => slotMs(a) - slotMs(b));
  if (open.length) return open;
  const last = [...list].reverse().find((b) => b.status !== "취소");
  return last?.status === "거절" ? [last] : [];
}

/** 내 정보 '다음 예약' = 홈과 같은 진행 중 예약 (거절된 것은 뺀다) */
export const nextBookings = (list: Booking[], now: Date) => list.filter((b) => isOpenBooking(b) && !isPastBooking(b, now)).sort((a, b) => slotMs(a) - slotMs(b));

/** 내 정보 '지난 예약': 끝났거나 시각이 지난 예약, 최근 것부터 */
export const pastBookings = (list: Booking[], now: Date) => list.filter((b) => isPastBooking(b, now)).sort((a, b) => slotMs(b) - slotMs(a));

/** 화면에 보이는 대상 이름: 본인 · 김하준 (아이) · 이민수 (다른 분) */
export const targetLabel = (b: Pick<Booking, "target" | "name">) => (b.target === "본인" ? "본인" : `${b.name} (${b.target})`);

/** 지난 예약: 끝난(취소 · 거절) 예약이거나 예약 시각이 지난 예약 */
export const isPastBooking = (b: Pick<Booking, "status" | "date" | "time">, now: Date) => !isOpenBooking(b) || minutesLeft(b, now) <= 0;
