// 네이버 예약으로 보내는 링크 — 새 탭으로 연다. 주소는 src/config.ts 한 곳 (ADR 0003).
import type { ReactNode } from "react";
import { NAVER_BOOKING_URL } from "../config";

export function NaverLink({ className, children, testid }: { className?: string; children: ReactNode; testid?: string }) {
  return (
    <a href={NAVER_BOOKING_URL} target="_blank" rel="noopener noreferrer" className={className} data-testid={testid}>
      {children}
    </a>
  );
}
