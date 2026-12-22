// 약을 받기 전의 홈 = 단계마다 다른 화면 (이슈 #120 · #126). 약을 받은 뒤의 홈은 app/stage6/CourseTabs.tsx (고르는 곳은 app/Frame.tsx).
//   앱 연결 전이면 앱 시작(StartScreen — 주소는 / 그대로), 확정된 예약이 있으면 2단계 홈(app/onboarding/StageHome — 상담까지 n일),
//   연결했는데 확정된 예약이 없으면(처음 · 취소 뒤) 예약 없는 홈(NoBookingHome — '상담 예약하기' 칸 → 네이버 예약, #124).
import { Navigate } from "react-router";
import { useApiData, useNow } from "../../api/context";
import { homeStage } from "../../rules/booking";
import { reqDone } from "../../rules/check/consent";
import { SkeletonScreen } from "../../ui";
import { CheckStatusPreload } from "../check/CheckSlot";
import { NoBookingHome, StageHome } from "../onboarding/StageHome";
import { StartScreen } from "../onboarding/StartPages";

export function HomePage() {
  const now = useNow();
  const { data } = useApiData(async (api) => {
    // 체크 상태도 함께 불러온다 — '상담 전 체크하기' 칸이 홈과 같이 나타나게 (따로 불러오면 늦게 떠서 아래를 민다, QA 8)
    const [link, consent, bookings, check] = await Promise.all([api.link.status(), api.link.consent(), api.booking.mine(), api.check.status()]);
    return { link, consent, bookings, check };
  });

  if (!data) return <SkeletonScreen label="홈을 불러오는 중" />;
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
