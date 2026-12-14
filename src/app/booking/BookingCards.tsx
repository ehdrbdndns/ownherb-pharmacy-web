// 홈의 예약 영역: 진행 중인 예약마다 카드 하나(대상별), 방문 전 확인 카드는 해당 예약 위에. 예약이 없으면 '상담 예약하기'.
// 홈 화면은 이 부품 하나만 놓는다 (복약 중 홈이 갈라 만들 때도 그대로 쓴다).
import { Link } from "react-router";
import { homeBookings, inVisitCheckWindow, isOpenBooking } from "../../api/bookingRules";
import type { Booking } from "../../api/types";
import { BookingCard } from "./BookingCard";
import { bookPath } from "./flow";
import { VisitCheckCard } from "./VisitCheckCard";

export function BookingCards({ bookings, now, onChanged }: { bookings: Booking[]; now: Date; onChanged: () => void }) {
  const shown = homeBookings(bookings, now);
  if (!shown.length) return <BookingCard booking={null} onChanged={onChanged} />;
  return (
    <div className="booking-cards">
      {shown.map((b) => (
        <div key={b.id} className="booking-group">
          {inVisitCheckWindow(b, now) && <VisitCheckCard booking={b} onChanged={onChanged} />}
          <BookingCard booking={b} onChanged={onChanged} />
        </div>
      ))}
      {shown.some(isOpenBooking) && (
        <Link to={bookPath()} className="ui-btn ui-btn--quiet ui-btn--block">
          다른 대상 예약 더하기
        </Link>
      )}
    </div>
  );
}
