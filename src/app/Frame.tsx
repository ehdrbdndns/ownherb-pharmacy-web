// 틀 고르기 (이슈 #120 → #123): 예약 신청 뒤(확인 중 · 상담까지 n일)와 수령 뒤(6단계)는 탭 틀(AppShell, 탭 넷).
// 앱 시작 · 연결 · 동의와 예약 전(날짜 · 시간 고르기, 거절 · 만료 뒤 포함)은 탭 없는 온보딩 틀. 고르는 규칙은 tabs.ts frameKind.
// 모든 경로가 이 틀 안에 있다 — 같은 주소(/me · /check …)도 단계에 따라 틀만 바뀐다.
// 머리 로고 줄: 앱 시작과 2단계 홈은 원문처럼 화면 안 작은 OWNHERB 하나만 두므로 틀 머리를 뺀다 (2026-12-15 사용자).
import { createContext, useContext } from "react";
import { Outlet, useLocation } from "react-router";
import { useApiData, useClock } from "../api/context";
import { homeStage } from "../rules/booking";
import { SkeletonScreen } from "../ui";
import { AppShell } from "./AppShell";
import { Logo } from "./Logo";
import { frameKind } from "./tabs";
import "./onboarding/onboarding.css";

/** 틀 다시 고르기 — 주소가 그대로인 채 예약이 바뀌는 곳(내 정보의 예약 취소 · 제안 받기)이 부른다. 취소하면 탭이 바로 빠진다 */
const FrameRefresh = createContext<() => void>(() => {});
export const useRefreshFrame = () => useContext(FrameRefresh);

export function Frame() {
  const { pathname } = useLocation();
  const clock = useClock();
  // 주소가 바뀔 때마다 다시 본다 (신청 · 수령 완료 뒤 틀이 바로 바뀌게). 시계 · 시연 동작 뒤에도 다시 본다(useApiData). 불러오는 동안은 앞 틀을 그대로 둔다
  const { data, reload } = useApiData(async (api) => {
    const [course, link, bookings] = await Promise.all([api.course.current(), api.link.status(), api.booking.mine()]);
    return { inCourse: !!course, ...frameKind({ inCourse: !!course, linked: link.linked, stage: homeStage(bookings, clock.now()) }) };
  }, [pathname]);
  if (!data)
    return (
      <main className="onb-main" id="main">
        <SkeletonScreen label="앱을 여는 중" />
      </main>
    );
  // 홈(/) · /start는 화면 안에 작은 OWNHERB(로고 링크)가 있다 — 앱 시작 · 2단계 홈. 6단계 복약 중 홈은 머리 로고 그대로
  const ownLogo = pathname === "/start" || (pathname === "/" && !data.inCourse);
  return (
    <FrameRefresh.Provider value={reload}>
      {data.shell === "tabs" ? <AppShell logo={!ownLogo} /> : <OnboardingShell logo={!ownLogo} />}
    </FrameRefresh.Provider>
  );
}

/**
 * 탭 없는 틀: 위에 로고(OWNHERB / PHARMACY) 한 줄만 가운데 — 원문 A 머리. 앱 시작은 화면 안 로고가 대신해 머리가 없다.
 * 글자 크게 보기 · 내 정보 링크는 두지 않는다: 글자 크게 보기는 내 정보 · 6단계 홈에서, 내 정보는 예약 신청 뒤 탭에서 들어간다.
 * 뒤로 가기는 화면마다 본문에 있다(이전 · 그만두기 · 시간 다시 고르기).
 */
function OnboardingShell({ logo }: { logo: boolean }) {
  return (
    <div className="onb" data-testid="onboarding-frame">
      {logo && (
        <header className="onb-head">
          <Logo />
        </header>
      )}
      <main className="onb-main" id="main">
        <Outlet />
      </main>
    </div>
  );
}
