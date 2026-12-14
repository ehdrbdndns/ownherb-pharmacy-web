// 반응형 틀: 휴대폰은 아래 탭, 1024px 이상은 왼쪽 메뉴 (설계서 #102 '반응형').
// 같은 <nav> 하나를 CSS(src/styles/app.css의 .shell)만으로 옮긴다.
import { NavLink, Outlet } from "react-router";

export const TABS = [
  { to: "/", label: "홈", end: true },
  { to: "/consult", label: "상담" },
  { to: "/progress", label: "내 경과" },
  { to: "/me", label: "내 정보" },
] as const;

export function AppShell() {
  return (
    <div className="shell">
      <main className="shell-main" id="main">
        <Outlet />
      </main>
      <nav className="shell-nav" aria-label="주 메뉴" data-testid="main-nav">
        <ul>
          {TABS.map((t) => (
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
