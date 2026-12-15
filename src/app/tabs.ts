// 아래 탭(휴대폰) · 왼쪽 메뉴(PC)와 틀을 정하는 규칙 (이슈 #122 → #123). 그리기는 AppShell, 고르기는 Frame.
// 예약 신청 뒤부터 메뉴는 늘 넷: 홈 · 상담 · 내 경과 · 내 정보 (raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18585 tabBar).
// '상담 전 체크'는 탭이 아니라 홈의 '상담 전 체크하기' 칸이다 (2026-12-15 사용자 결정 · app/check/CheckSlot.tsx).
// 앱 시작 · 연결 · 동의와 예약 전(날짜 · 시간 고르기, 거절 · 만료 뒤 포함)은 탭이 없다.
import type { HomeStage } from "../rules/booking";

/** 늘 있는 탭 넷 (원문 순서) */
export const TABS = [
  { to: "/", label: "홈", end: true },
  { to: "/consult", label: "상담" },
  { to: "/progress", label: "내 경과" },
  { to: "/me", label: "내 정보" },
] as const;

/** 틀: 탭 없는 온보딩 틀, 또는 탭 틀 */
export type FrameKind = { shell: "onboarding" } | { shell: "tabs" };

/**
 * 어느 틀로 그릴지.
 * - 수령 뒤(복약 문서 있음 · 6단계): 탭 틀
 * - 예약 신청 뒤(stage pending · approved): 탭 틀
 * - 앱 연결 전 · 예약 전 · 거절 · 만료(stage none · ended): 탭 없는 온보딩 틀
 */
export function frameKind({ inCourse, linked, stage }: { inCourse: boolean; linked: boolean; stage: HomeStage }): FrameKind {
  if (inCourse) return { shell: "tabs" };
  if (linked && (stage.kind === "pending" || stage.kind === "approved")) return { shell: "tabs" };
  return { shell: "onboarding" };
}
