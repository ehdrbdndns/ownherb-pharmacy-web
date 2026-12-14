// 홈 (방문 전): 알림 카드 + 예약 상태. 휴대폰은 한 줄(알림 → 예약), PC는 두 칸(왼쪽 예약 · 오른쪽 알림).
// 복약 중 홈은 #113이 이 화면에서 갈라 만든다.
import { formatKstDate } from "../../api/clock";
import { useApiData, useNow } from "../../api/context";
import { SkeletonScreen } from "../../ui";
import { BookingCard, currentBooking } from "../booking/BookingCard";
import { CheckCard } from "../check/CheckCard";
import { NoticeList } from "../NoticeList";

export function HomePage() {
  const now = useNow();
  const { data, reload } = useApiData(async (api) => {
    const [bookings, notices] = await Promise.all([api.booking.mine(), api.notices.list()]);
    return { booking: currentBooking(bookings), notices };
  });

  return (
    <section className="home">
      <header className="home-head">
        <h1>홈</h1>
        <p data-testid="today">{formatKstDate(now)}</p>
      </header>
      {!data ? (
        <SkeletonScreen label="홈을 불러오는 중" />
      ) : (
        <div className="home-grid">
          <div className="home-notices">
            <NoticeList notices={data.notices} onChanged={reload} />
          </div>
          <div className="home-main">
            <BookingCard booking={data.booking} onChanged={reload} />
            <CheckCard />
          </div>
        </div>
      )}
    </section>
  );
}
