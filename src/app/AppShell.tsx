// 반응형 틀: 휴대폰은 아래 탭, 1024px 이상은 왼쪽 메뉴 (설계서 #102 '반응형').
// 같은 <nav> 하나를 CSS(src/styles/app.css의 .shell)만으로 옮긴다.
import { NavLink, Outlet } from "react-router";
import { CHECK_PATH, useCheckOpen } from "./check/CheckCard";

export const TABS = [
  { to: "/", label: "홈", end: true },
  { to: "/consult", label: "상담" },
  { to: "/progress", label: "내 경과" },
  { to: "/me", label: "내 정보" },
] as const;

/** 방문 전(확정 예약이 있을 때)에는 '상담 전 체크' 탭이 홈 다음에 끼어 5개가 된다 (N:1613 — 모든 화면에서 같은 개수) */
const CHECK_TAB = { to: CHECK_PATH, label: "상담 전 체크" } as const;

export function AppShell() {
  const checkOpen = useCheckOpen();
  const tabs = checkOpen ? [TABS[0], CHECK_TAB, ...TABS.slice(1)] : TABS;
  return (
    <div className="shell">
      <main className="shell-main" id="main">
        <Outlet />
      </main>
      <nav className="shell-nav" aria-label="주 메뉴" data-testid="main-nav">
        <ul>
          {tabs.map((t) => (
            <li key={t.to}>
              <NavLink to={t.to} end={"end" in t ? t.end : false} className="shell-tab">
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
