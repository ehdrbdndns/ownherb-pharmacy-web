// 로고 OWNHERB · PHARMACY — 원문 A 얼굴 머리 (N:58065~58078: Noto Sans KR 500 · 자간 .42em · PHARMACY는 옅은 청록색).
// 링크면 처음 화면으로 간다. PC 왼쪽 메뉴 안의 것은 장식(링크 아님 · 읽기 프로그램에 숨김) — 메뉴 링크 수 · 탭 간격 측정에 끼지 않게.
// short: 화면 안 작은 OWNHERB 한 단어 (원문 A 앱 시작 · 2단계 홈 N:58071~58072 '.wm small{display:none}', 화면에서는 옅은 청회색) — 앱 시작 · 2단계 홈의 로고 링크.
import { Link } from "react-router";

export function Logo({ className = "", decorative = false, short = false }: { className?: string; decorative?: boolean; short?: boolean }) {
  const cls = `logo ${short ? "logo--short" : ""} ${className}`.replace(/\s+/g, " ").trim();
  const body = (
    <>
      <span>OWNHERB</span>
      {!short && <span className="logo-sub">PHARMACY</span>}
    </>
  );
  if (decorative)
    return (
      <span className={cls} aria-hidden="true" lang="en">
        {body}
      </span>
    );
  return (
    <Link to="/" className={cls} aria-label="오너브 처음 화면" lang="en">
      {body}
    </Link>
  );
}
