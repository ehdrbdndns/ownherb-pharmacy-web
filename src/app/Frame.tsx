// 틀 고르기 (이슈 #120): 복약 문서가 생긴 뒤(6단계, 수령 완료)에만 탭 틀(AppShell). 그 전에는 탭 없는 온보딩 틀.
// 모든 경로가 이 틀 안에 있다 — 같은 주소(/me · /check …)도 단계에 따라 틀만 바뀐다.
import { Outlet, useLocation } from "react-router";
import { useApiData } from "../api/context";
import { SkeletonScreen } from "../ui";
import { AppShell } from "./AppShell";
import { Logo } from "./Logo";
import "./onboarding/onboarding.css";

export function Frame() {
  const { pathname } = useLocation();
  // 주소가 바뀔 때마다 다시 본다 (수령 완료 뒤 틀이 바로 바뀌게). 불러오는 동안은 앞 틀을 그대로 둔다
  const { data } = useApiData(async (api) => ({ inCourse: !!(await api.course.current()) }), [pathname]);
  if (!data)
    return (
      <main className="onb-main" id="main">
        <SkeletonScreen label="앱을 여는 중" />
      </main>
    );
  return data.inCourse ? <AppShell /> : <OnboardingShell />;
}

/**
 * 탭 없는 틀: 위에 로고(OWNHERB / PHARMACY) 한 줄만 가운데 — 원문 A 머리 (2026-12-15 사용자 지적으로 정리).
 * 글자 크게 보기 · 내 정보 링크는 두지 않는다: 글자 크게 보기는 내 정보 · 6단계 홈에서, 내 정보는 수령 뒤 탭에서 들어간다.
 * 뒤로 가기는 화면마다 본문에 있다(이전 단추 · 서랍 닫기). 머리 왼쪽 칸은 비워 두어 로고가 늘 가운데다.
 */
function OnboardingShell() {
  return (
    <div className="onb" data-testid="onboarding-frame">
      <header className="onb-head">
        <Logo />
      </header>
      <main className="onb-main" id="main">
        <Outlet />
      </main>
    </div>
  );
}
