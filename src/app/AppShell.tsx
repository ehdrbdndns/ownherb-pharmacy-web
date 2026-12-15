// 반응형 틀: 휴대폰은 아래 탭, 1024px 이상은 왼쪽 메뉴 (설계서 #102 '반응형').
// 같은 <nav> 하나를 CSS(src/styles/app.css의 .shell)만으로 옮긴다. 탭은 늘 넷(tabs.ts TABS, #123).
import type { ReactNode } from "react";
import { NavLink, Outlet } from "react-router";
import { TABS } from "./tabs";
import { Logo } from "./Logo";

/** 탭 아이콘 — 원문 A 아래 탭의 선 아이콘 그대로 (N:18578~18582 집 · 달력 · 막대 · 사람). 글자와 함께라 읽기 프로그램에는 숨긴다 */
const ICONS: Record<string, ReactNode> = {
  "/": <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  "/consult": (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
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
        {ICONS[to]}
      </svg>
    </span>
  );
}

/** logo=false: 휴대폰 위 로고 줄을 뺀다 (2단계 홈은 화면 안 작은 OWNHERB가 로고 링크) */
export function AppShell({ logo = true }: { logo?: boolean }) {
  return (
    <div className="shell">
      {logo && (
        <header className="shell-top">
          <Logo />
        </header>
      )}
      <main className="shell-main" id="main">
        <Outlet />
      </main>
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
    </div>
  );
}
