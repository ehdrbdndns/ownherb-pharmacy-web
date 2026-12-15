// 반응형 틀: 휴대폰은 아래 탭, 1024px 이상은 왼쪽 메뉴 (설계서 #102 '반응형').
// 같은 <nav> 하나를 CSS(src/styles/app.css의 .shell)만으로 옮긴다. 어떤 탭을 그릴지는 tabs.ts(frameKind)가 정해 Frame이 넘긴다 (#122).
import { useEffect, useId, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { CHECK_TAB, TABS, type CheckTab } from "./tabs";
import { Logo } from "./Logo";

/** 탭 아이콘 — 원문 A 아래 탭의 선 아이콘 그대로 (N:32256~32259 집 · 달력 · 막대 · 사람, N:58333 체크 판). 글자와 함께라 읽기 프로그램에는 숨긴다 */
const ICONS: Record<string, ReactNode> = {
  "/": <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  [CHECK_TAB.to]: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4h6v3H9zM9 12l2 2 4-4" />
    </>
  ),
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

function TabIcon({ to, locked = false }: { to: string; locked?: boolean }) {
  return (
    <span className="shell-tab-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {ICONS[to]}
      </svg>
      {/* 잠김 자물쇠 — 색만으로 잠김을 알리지 않게 모양으로도 (글은 아래 까닭 · 누른 뒤 안내) */}
      {locked && (
        <svg className="shell-tab-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      )}
    </span>
  );
}

/**
 * 잠긴 '상담 전 체크' 탭: 보이되 aria-disabled. 누르면 체크를 열지 않고 까닭을 글로 알린다(아래 role=status).
 * 까닭은 탭에도 붙어 있다(aria-describedby · PC는 메뉴에 글로 보임).
 */
function LockedTab({ why, onPress }: { why: string; onPress: () => void }) {
  const id = useId();
  return (
    <button type="button" className="shell-tab" aria-disabled="true" aria-describedby={id} data-locked="" onClick={onPress}>
      <TabIcon to={CHECK_TAB.to} locked />
      <span className="shell-tab-label">{CHECK_TAB.label}</span>
      {/* 이름은 '상담 전 체크'만, 까닭은 설명으로 (aria-hidden이어도 aria-describedby로 읽힌다) */}
      <span id={id} className="shell-tab-why" aria-hidden="true">
        잠김 · {why}
      </span>
    </button>
  );
}

export function AppShell({ check = { kind: "none" } }: { check?: CheckTab }) {
  const { pathname } = useLocation();
  const [told, setTold] = useState("");
  // 다른 화면으로 가거나 잠김이 풀리면 안내를 거둔다
  useEffect(() => setTold(""), [pathname, check.kind]);
  const tabs = check.kind === "none" ? TABS : [TABS[0], CHECK_TAB, ...TABS.slice(1)];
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
              {t.to === CHECK_TAB.to && check.kind === "locked" ? (
                <LockedTab why={check.why} onPress={() => setTold(`상담 전 체크는 ${check.why}.`)} />
              ) : (
                <NavLink to={t.to} end={"end" in t ? t.end : false} className="shell-tab" data-check={t.to === CHECK_TAB.to ? "" : undefined}>
                  <TabIcon to={t.to} />
                  <span className="shell-tab-label">{t.label}</span>
                </NavLink>
              )}
            </li>
          ))}
        </ul>
        {/* 잠긴 탭을 누른 뒤 안내 — 휴대폰은 탭 줄 위 말풍선, PC는 메뉴의 까닭 글로 이미 보여 읽기 프로그램에만 */}
        <p className="shell-told" role="status" data-testid="tab-lock-told">
          {told}
        </p>
      </nav>
    </div>
  );
}
