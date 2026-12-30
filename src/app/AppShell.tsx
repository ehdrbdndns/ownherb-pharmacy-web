// 반응형 틀: 휴대폰은 아래 탭, 1024px 이상은 왼쪽 메뉴 (설계서 #102 '반응형'). 탭 없는 온보딩 틀도 이 부품이 그린다(tabs=false).
// 같은 <nav> 하나를 CSS(src/styles/app.css의 .shell)만으로 옮긴다. 탭은 늘 넷(tabs.ts TABS, #123).
import type { ReactNode } from "react";
import { NavLink, Outlet } from "react-router";
import { TABS } from "./tabs";
import { Logo } from "./Logo";
import { tapGlow } from "./tapGlow";

/** 탭 아이콘 — 원문 A 아래 탭의 선 아이콘 그대로 (N:18578~18582 집 · 달력 · 막대 · 사람). 글자와 함께라 읽기 프로그램에는 숨긴다 */
export const TAB_ICONS: Record<string, ReactNode> = {
  "/": <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  "/consult": (
    // 달력이 아니라 말풍선 (원문 v13.69R :63826, 선 굵기 1.8)
    <g strokeWidth="1.8">
      <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
      <path d="M8 10h8M8 13h5" />
    </g>
  ),
  "/progress": <path d="M5 19.5V13M10 19.5V8.5M15 19.5v-8M20 19.5V5" />,
  "/me": (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c1.3-3.6 4.2-5.4 7.5-5.4s6.2 1.8 7.5 5.4" />
    </>
  ),
};

function TabIcon({ to }: { to: string }) {
  return (
    <span className="shell-tab-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {TAB_ICONS[to]}
      </svg>
    </span>
  );
}

/** 주 메뉴 — 휴대폰은 아래 탭, 1024px 이상은 왼쪽 메뉴. 6단계 PC 틀(stage6/Frame.tsx S6Shell)도 이 왼쪽 메뉴를 쓴다 (#138) */
export function MainNav() {
  return (
    <nav className="shell-nav" aria-label="주 메뉴" data-testid="main-nav">
      <Logo className="shell-logo" decorative />
      <ul>
        {TABS.map((t) => (
          <li key={t.to}>
            <NavLink to={t.to} end={"end" in t ? t.end : false} className="shell-tab">
              <TabIcon to={t.to} />
              <span className="shell-tab-label">{t.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** 원문은 휴대폰 안의 단추 모두 — 원문에서 단추인 링크 · 탭 · 체크 줄도 같이. 원문에도 없는 곳: 숨쉬는 빛이 있는 켜진 주 단추 ·
 *  오른쪽 동그라미가 있는 대상 카드(who.css) · '무엇부터 이야기할까요?'의 문 두 개 */
const tap = tapGlow("button:not(.check .ui-btn--primary.ui-btn--block, .ui-sheet-foot > .ui-btn--primary, .who-card, .check-door-btn), a:not(.logo), .ui-check");

/**
 * 틀 하나로 두 모양을 그린다: tabs = 탭 틀(아래 탭 · 왼쪽 메뉴), 아니면 탭 없는 온보딩 틀(Frame.tsx).
 * 두 모양이 같은 나무(div > header? · main > Outlet · nav?)라서 틀이 바뀌어도 본문(Outlet)이 다시 그려지지 않는다
 * — 동의를 마치고 홈으로 갈 때 뼈대 화면이 한 번 번쩍이던 것 (QA 8).
 * logo=false: 위 로고 줄을 뺀다 (앱 시작 · 2단계 홈은 화면 안 작은 OWNHERB가 로고 링크)
 */
export function AppShell({ tabs = true, logo = true }: { tabs?: boolean; logo?: boolean }) {
  return (
    <div className={tabs ? "shell" : "onb"} data-testid={tabs ? undefined : "onboarding-frame"} onPointerDown={tap}>
      {logo && (
        <header className={tabs ? "shell-top" : "onb-head"}>
          <Logo />
        </header>
      )}
      <main className={tabs ? "shell-main" : "onb-main"} id="main">
        <Outlet />
      </main>
      {tabs && <MainNav />}
    </div>
  );
}
