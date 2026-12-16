// 홈 = 단계마다 다른 화면 (이슈 #120).
//   복약 문서가 있으면(수령 완료 뒤 · 6단계) 탭 틀 안의 복약 중 홈(app/course/CourseHome, #113).
//   그 전: 앱 연결 전이면 앱 시작(StartScreen — 주소는 / 그대로), 예약을 신청했으면 2단계 홈(app/onboarding/StageHome — 예약 확인 중 · 상담까지 n일),
//   연결했는데 진행 중인 예약이 없으면(처음 · 취소 뒤 · 거절 · 만료) 예약 없는 홈(NoBookingHome — '상담 예약하기' 칸, #124).
//   날짜 · 시간으로 바로 가는 것은 앱 시작의 예약 단추를 고른 사람뿐이다.
import { homeStage, nextBookings } from "../../rules/booking";
import { formatKstDate } from "../../api/clock";
import { useApiData, useNow } from "../../api/context";
import { SkeletonScreen } from "../../ui";
import { CheckStatusPreload } from "../check/CheckSlot";
import { CourseHome } from "../course/CourseHome";
import { NoBookingHome, StageHome } from "../onboarding/StageHome";
import { StartScreen } from "../onboarding/StartPages";
import { useRefreshFrame } from "../Frame";

export function HomePage() {
  const now = useNow();
  const { data, reload } = useApiData(async (api) => {
    // 체크 상태도 함께 불러온다 — '상담 전 체크하기' 칸이 홈과 같이 나타나게 (따로 불러오면 늦게 떠서 아래를 민다, QA 8)
    const [link, bookings, course, hold, marketing, checkIns, alerts, check] = await Promise.all([
      api.link.status(),
      api.booking.mine(),
      api.course.current(),
      api.course.hold(),
      api.course.continueMarketing(),
      api.course.checkIns(),
      api.course.alerts(),
      api.check.status(),
    ]);
    return { link, bookings, course, hold, marketing, checkIns, alerts, check };
  });

  const refreshFrame = useRefreshFrame();
  // 카드에서 고른 일처럼 주소가 그대로인 바뀜 뒤에는 틀도 다시 고른다
  const changed = async () => {
    await reload();
    refreshFrame();
  };

  if (!data) return <SkeletonScreen label="홈을 불러오는 중" />;
  if (!data.course) {
    if (!data.link.linked) return <StartScreen />;
    const stage = homeStage(data.bookings, now);
    if (stage.kind === "none" || stage.kind === "ended")
      return <NoBookingHome name={data.link.name} ended={stage.kind === "ended" ? stage.booking : null} />;
    return (
      <CheckStatusPreload.Provider value={data.check}>
        <StageHome name={data.link.name} bookings={data.bookings} now={now} />
      </CheckStatusPreload.Provider>
    );
  }

  return (
    <CheckStatusPreload.Provider value={data.check}>
      <section className="home">
        <header className="home-head">
          <h1>홈</h1>
          <p data-testid="today">{formatKstDate(now)}</p>
        </header>
        <CourseHome
          course={data.course}
          booking={nextBookings(data.bookings, now)[0] ?? null}
          hold={data.hold}
          marketing={data.marketing}
          checkIns={data.checkIns}
          alerts={data.alerts}
          onChanged={changed}
        />
      </section>
    </CheckStatusPreload.Provider>
  );
}
