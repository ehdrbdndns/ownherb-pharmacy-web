// 틀 고르기 (이슈 #120 → #123 → #124): 앱 연결 · 동의 뒤(예약 없는 홈 · 상담까지 n일)와 수령 뒤(6단계)는 탭 틀(AppShell, 탭 넷).
// 앱 시작 · 연결 · 동의는 탭 없는 온보딩 틀. 고르는 규칙은 tabs.ts frameKind.
// 모든 경로가 이 틀 안에 있다 — 같은 주소(/me · /check …)도 단계에 따라 틀만 바뀐다.
// 머리 로고 줄: 앱 시작과 2단계 홈은 원문처럼 화면 안 작은 OWNHERB 하나만 두므로 틀 머리를 뺀다 (2026-12-15 사용자).
// 탭 없는 온보딩 틀: 위에 로고(OWNHERB / PHARMACY) 한 줄만 가운데 — 원문 A 머리. 글자 크게 보기 · 내 정보 링크는 두지 않는다
//   (글자 크게 보기는 내 정보 · 6단계 홈에서, 내 정보는 연결 · 동의 뒤 탭에서). 뒤로 가기는 화면마다 본문에 있다.
import { createContext, useContext, useEffect } from "react";
import { useLocation } from "react-router";
import { useApiData } from "../api/context";
import { reqDone } from "../rules/check/consent";
import { LINK_PREFIX } from "../rules/link";
import { SkeletonScreen } from "../ui";
import { AppShell } from "./AppShell";
import { CourseTabs, isCourseTab, loadCourseTabs } from "./stage6/CourseTabs";
import { frameKind } from "./tabs";
import "./onboarding/onboarding.css";

/** 틀 다시 고르기 — 주소가 그대로인 채 상태가 바뀌는 곳(홈 카드에서 고른 일)이 부른다 */
const FrameRefresh = createContext<() => void>(() => {});
export const useRefreshFrame = () => useContext(FrameRefresh);

/**
 * 주소(경로)가 바뀌면 맨 위로 (QA 4 — /me에서 내려 둔 채 /me/consent가 열리던 것).
 * 주소 뒤 검색 값(?…)만 바뀔 때는 그대로 둔다. 본문보다 먼저 놓여 본문 화면이 스스로 하는 스크롤(체크 질문 바뀜)을 덮지 않는다.
 */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [pathname]);
  return null;
}

export function Frame() {
  const { pathname } = useLocation();
  // 주소가 바뀔 때마다 다시 본다 (동의 · 수령 완료 뒤 틀이 바로 바뀌게). 시계 · 시연 동작 뒤에도 다시 본다(useApiData). 불러오는 동안은 앞 틀을 그대로 둔다
  const { data, reload } = useApiData(async (api) => {
    const [course, link, consent] = await Promise.all([loadCourseTabs(api), api.link.status(), api.link.consent()]);
    return { course, inCourse: !!course, ...frameKind({ inCourse: !!course, joined: link.linked && reqDone(consent) }) };
  }, [pathname]);
  if (!data)
    return (
      <main className="onb-main" id="main">
        <SkeletonScreen label="앱을 여는 중" />
      </main>
    );
  // 홈(/) · /start는 화면 안에 작은 OWNHERB(로고 링크)가 있다 — 앱 시작 · 2단계 홈. 6단계 복약 중 홈은 머리 로고 그대로.
  // 알림톡 링크(/r/예약코드)는 확인한 뒤 홈(/)으로 가므로 그동안도 머리 로고 줄을 두지 않는다 — 앱 시작 화면 위에 로고 줄이 끼었다 빠지지 않게 (#127)
  const ownLogo = pathname === "/start" || pathname.startsWith(LINK_PREFIX) || (pathname === "/" && !data.inCourse);
  // 동의 설정(/start/consent)은 머리 띠 '동의 설정'이 있어 위 로고 줄이 불필요 — 뺀다 (사용자 결정 2026-12-18)
  // 연결 · 로그인(/start/link, 이름 · 번호)도 같은 까닭으로 위 로고 줄을 뺀다 (사용자 결정 2026-12-18)
  const noLogo = ownLogo || pathname === "/start/consent" || pathname === "/start/link";
  return (
    <FrameRefresh.Provider value={reload}>
      <ScrollToTop />
      {/* 탭 틀 · 온보딩 틀을 같은 부품으로 — 틀이 바뀌어도 본문을 다시 그리지 않는다 (AppShell) */}
      {/* 상담 전 체크는 원문 휴대폰 체크처럼 탭 없이 로고 + 아래 '이전 / 다음' 띠만 (#135 사용자 결정) — 주소로 바로 정해 탭이 깜빡이지 않게 */}
      {/* 약을 받은 뒤의 네 탭은 자기 틀로 그린다 (#145). 그 밖의 주소와 약을 받기 전은 지금 틀 그대로 */}
      {data.course && isCourseTab(pathname) ? <CourseTabs data={data.course} reload={reload} pathname={pathname} /> : <AppShell tabs={data.shell === "tabs" && pathname !== "/check"} logo={!noLogo} />}
    </FrameRefresh.Provider>
  );
}
