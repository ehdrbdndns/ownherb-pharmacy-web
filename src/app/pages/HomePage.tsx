// 홈 (방문 전): 알림 카드 + 예약 상태. 휴대폰은 한 줄(알림 → 예약), PC는 두 칸(왼쪽 예약 · 오른쪽 알림).
// 복약 문서가 있으면(수령 완료 뒤) 복약 중 홈(app/course/CourseHome)으로 갈라진다 (#113).
import { formatKstDate } from "../../api/clock";
import { useApiData, useNow } from "../../api/context";
import { SkeletonScreen } from "../../ui";
import { BookingCard, currentBooking } from "../booking/BookingCard";
import { NoticeList } from "../NoticeList";
import { CourseHome } from "../course/CourseHome";

export function HomePage() {
  const now = useNow();
  const { data, reload } = useApiData(async (api) => {
    const [bookings, notices, course] = await Promise.all([api.booking.mine(), api.notices.list(), api.course.current()]);
    return { booking: currentBooking(bookings), notices, course };
  });

  return (
    <section className="home">
      <header className="home-head">
        <h1>홈</h1>
        <p data-testid="today">{formatKstDate(now)}</p>
      </header>
      {!data ? (
        <SkeletonScreen label="홈을 불러오는 중" />
      ) : data.course ? (
        <CourseHome course={data.course} notices={data.notices} booking={data.booking} onChanged={reload} />
      ) : (
        <div className="home-grid">
          <div className="home-notices">
            <NoticeList notices={data.notices} onChanged={reload} />
          </div>
          <div className="home-main">
            <BookingCard booking={data.booking} onChanged={reload} />
          </div>
        </div>
      )}
    </section>
  );
}
