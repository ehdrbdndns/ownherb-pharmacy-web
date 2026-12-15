// 홈 = 단계마다 다른 화면 (이슈 #120).
//   복약 문서가 있으면(수령 완료 뒤 · 6단계) 탭 틀 안의 복약 중 홈(app/course/CourseHome, #113).
//   그 전: 앱 연결 전이면 앱 시작(StartScreen — 주소는 / 그대로), 연결했으면 단계 화면(app/onboarding/StageHome — 소개 · 예약 확인 중 · 상담까지 n일).
import { nextBookings } from "../../rules/booking";
import { formatKstDate } from "../../api/clock";
import { useApiData, useNow } from "../../api/context";
import { SkeletonScreen } from "../../ui";
import { CourseHome } from "../course/CourseHome";
import { StageHome } from "../onboarding/StageHome";
import { StartScreen } from "../onboarding/StartPages";

export function HomePage() {
  const now = useNow();
  const { data, reload } = useApiData(async (api) => {
    const [link, bookings, notices, course, hold, marketing, checkIns, alerts] = await Promise.all([
      api.link.status(),
      api.booking.mine(),
      api.notices.list(),
      api.course.current(),
      api.course.hold(),
      api.course.continueMarketing(),
      api.course.checkIns(),
      api.course.alerts(),
    ]);
    return { link, bookings, notices, course, hold, marketing, checkIns, alerts };
  });

  if (!data) return <SkeletonScreen label="홈을 불러오는 중" />;
  if (!data.course) {
    if (!data.link.linked) return <StartScreen />;
    return <StageHome bookings={data.bookings} notices={data.notices} hold={data.hold} now={now} onChanged={reload} />;
  }

  return (
    <section className="home">
      <header className="home-head">
        <h1>홈</h1>
        <p data-testid="today">{formatKstDate(now)}</p>
      </header>
      <CourseHome
        course={data.course}
        notices={data.notices}
        booking={nextBookings(data.bookings, now)[0] ?? null}
        hold={data.hold}
        marketing={data.marketing}
        checkIns={data.checkIns}
        alerts={data.alerts}
        onChanged={reload}
      />
    </section>
  );
}
