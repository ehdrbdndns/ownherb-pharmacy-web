// 홈 (방문 전): 알림 카드 + 예약 상태. 휴대폰은 한 줄(알림 → 예약), PC는 두 칸(왼쪽 예약 · 오른쪽 알림).
// 복약 문서가 있으면(수령 완료 뒤) 복약 중 홈(app/course/CourseHome)으로 갈라진다 (#113).
import { nextBookings } from "../../api/bookingRules";
import { formatKstDate } from "../../api/clock";
import { useApiData, useNow } from "../../api/context";
import { SkeletonScreen } from "../../ui";
import { BookingCards } from "../booking/BookingCards";
import { CheckCard } from "../check/CheckCard";
import { NoticeList } from "../NoticeList";
import { CourseHome } from "../course/CourseHome";
import { HoldCard } from "../course/HoldCard";

export function HomePage() {
  const now = useNow();
  const { data, reload } = useApiData(async (api) => {
    const [bookings, notices, course, hold, marketing, checkIns, alarms] = await Promise.all([
      api.booking.mine(),
      api.notices.list(),
      api.course.current(),
      api.course.hold(),
      api.course.continueMarketing(),
      api.course.checkIns(),
      api.course.alarms(),
    ]);
    return { bookings, notices, course, hold, marketing, checkIns, alarms };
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
        <CourseHome
          course={data.course}
          notices={data.notices}
          booking={nextBookings(data.bookings, now)[0] ?? null}
          hold={data.hold}
          marketing={data.marketing}
          checkIns={data.checkIns}
          alarms={data.alarms}
          onChanged={reload}
        />
      ) : (
        <div className="home-grid">
          <div className="home-notices">
            <NoticeList notices={data.notices} onChanged={reload} />
          </div>
          <div className="home-main">
            {data.hold && <HoldCard hold={data.hold} hasBooking={nextBookings(data.bookings, now).length > 0} />}
            <BookingCards bookings={data.bookings} now={now} onChanged={reload} />
            <CheckCard />
          </div>
        </div>
      )}
    </section>
  );
}
