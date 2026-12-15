// 반응형 틀: 휴대폰은 아래 탭, 1024px 이상은 왼쪽 메뉴 (설계서 #102 '반응형').
// 같은 <nav> 하나를 CSS(src/styles/app.css의 .shell)만으로 옮긴다.
import { NavLink, Outlet } from "react-router";
import { CHECK_PATH, useCheckOpen } from "./check/CheckCard";
import { Logo } from "./Logo";

export const TABS = [
  { to: "/", label: "홈", end: true },
  { to: "/consult", label: "상담" },
  { to: "/progress", label: "내 경과" },
  { to: "/me", label: "내 정보" },
] as const;

/** 탭 아이콘 — 원문 A 아래 탭의 선 아이콘(집 · 체크 판 · 달력 · 막대 · 사람). 글자와 함께라 읽기 프로그램에는 숨긴다 */
const ICONS: Record<string, string> = {
  "/": "M4 11l8-7 8 7M6 9.5V20h12V9.5",
  [CHECK_PATH]: "M8 4h8v3H8zM6 5.5H5V21h14V5.5h-1M9 13l2 2 4-4",
  "/consult": "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  "/progress": "M6 20v-6M10 20V9M14 20v-8M18 20V5",
  "/me": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0",
};

function TabIcon({ to }: { to: string }) {
  return (
    <span className="shell-tab-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONS[to]} />
      </svg>
    </span>
  );
}

/** 방문 전(확정 예약이 있을 때)에는 '상담 전 체크' 탭이 홈 다음에 끼어 5개가 된다 (N:1613 — 모든 화면에서 같은 개수) */
const CHECK_TAB = { to: CHECK_PATH, label: "상담 전 체크" } as const;

export function AppShell() {
  const checkOpen = useCheckOpen();
  const tabs = checkOpen ? [TABS[0], CHECK_TAB, ...TABS.slice(1)] : TABS;
  return (
    <div className="shell">
      <header className="shell-top">
        <Logo />
      </header>
      <main className="shell-main" id="main">
        <Outlet />
      </main>
      <nav className="shell-nav" aria-label="주 메뉴" data-testid="main-nav">
        <Logo className="shell-logo" decorative />
        <ul>
          {tabs.map((t) => (
            <li key={t.to}>
              <NavLink to={t.to} end={"end" in t ? t.end : false} className="shell-tab">
                <TabIcon to={t.to} />
                <span>{t.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
