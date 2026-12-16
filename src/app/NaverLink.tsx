// 네이버 예약으로 보내는 링크 — 새 탭으로 연다. 주소는 src/config.ts 한 곳 (ADR 0003).
import type { ReactNode } from "react";
import { NAVER_BOOKING_URL } from "../config";

/** 예약 바꾸기 · 취소 링크 글 (원문 :18613 · :18624) — 네이버 예약으로 보낸다 */
export const NAVER_CHANGE_TEXT = "네이버 예약에서 바꾸기 · 취소";

export function NaverLink({ className, children, testid }: { className?: string; children: ReactNode; testid?: string }) {
  return (
    <a href={NAVER_BOOKING_URL} target="_blank" rel="noopener noreferrer" className={className} data-testid={testid}>
      {children}
    </a>
  );
}
