// 로고 OWNHERB · PHARMACY — 원문 A 얼굴 머리 (N:58065~58078: Noto Sans KR 500 · 자간 .42em · PHARMACY는 옅은 금색).
// 링크면 처음 화면으로 간다. PC 왼쪽 메뉴 안의 것은 장식(링크 아님 · 읽기 프로그램에 숨김) — 메뉴 링크 수 · 탭 간격 측정에 끼지 않게.
import { Link } from "react-router";

export function Logo({ className = "", decorative = false }: { className?: string; decorative?: boolean }) {
  const cls = `logo ${className}`.trim();
  const body = (
    <>
      <span>OWNHERB</span>
      <span className="logo-sub">PHARMACY</span>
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
