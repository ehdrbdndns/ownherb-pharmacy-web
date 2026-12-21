// 홈 = 단계마다 다른 화면 (이슈 #120 · #126).
//   복약 문서가 있으면(수령 완료 뒤 · 6단계) 탭 틀 안의 복약 중 홈(app/course/CourseHome, #113).
//   그 전: 앱 연결 전이면 앱 시작(StartScreen — 주소는 / 그대로), 확정된 예약이 있으면 2단계 홈(app/onboarding/StageHome — 상담까지 n일),
//   연결했는데 확정된 예약이 없으면(처음 · 취소 뒤) 예약 없는 홈(NoBookingHome — '상담 예약하기' 칸 → 네이버 예약, #124).
import { homeStage, nextBookings } from "../../rules/booking";
import { formatKstDate } from "../../api/clock";
import { useApiData, useNow } from "../../api/context";
import { reqDone } from "../../rules/check/consent";
import { Navigate } from "react-router";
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
    const [link, consent, bookings, course, hold, marketing, checkIns, alerts, check, questions] = await Promise.all([
      api.link.status(),
      api.link.consent(),
      api.booking.mine(),
      api.course.current(),
      api.course.hold(),
      api.course.continueMarketing(),
      api.course.checkIns(),
      api.course.alerts(),
      api.check.status(),
      api.course.questions(),
    ]);
    return { link, consent, bookings, course, hold, marketing, checkIns, alerts, check, questions };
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
    // 연결했어도 앱 동의(필수 셋)를 저장하기 전에는 홈 대신 동의 설정으로 (2026-12-18 사용자 발견 버그)
    if (!reqDone(data.consent)) return <Navigate to="/start/consent" replace />;
    const stage = homeStage(data.bookings, now);
    if (stage.kind === "none") return <NoBookingHome name={data.link.name} />;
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
          questions={data.questions}
          onChanged={changed}
        />
      </section>
    </CheckStatusPreload.Provider>
  );
}
