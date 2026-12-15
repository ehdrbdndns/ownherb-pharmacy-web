// 아래 탭(휴대폰) · 왼쪽 메뉴(PC)와 틀을 정하는 규칙 (이슈 #122 → #123 → #124). 그리기는 AppShell, 고르기는 Frame.
// 앱 연결 뒤부터 메뉴는 늘 넷: 홈 · 상담 · 내 경과 · 내 정보 (raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18585 tabBar).
// 예약 없는 홈(처음 · 취소 · 거절 · 만료 뒤)에서도 넷이다 (#124). '상담 전 체크'는 탭이 아니라 홈의 '상담 전 체크하기' 칸이다 (app/check/CheckSlot.tsx).
// 앱 시작 · 연결 · 동의, 그리고 연결 전에 앱 시작의 예약 단추로 들어간 날짜 · 시간 고르기는 탭이 없다.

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
 * - 앱 연결 · 앱 동의 뒤(예약 없음 · 확인 중 · 확정 · 거절 · 만료 모두): 탭 틀 (#124)
 * - 그 전(앱 시작 · 연결 · 동의 · 앱 시작에서 고른 날짜 · 시간): 탭 없는 온보딩 틀
 */
export function frameKind({ inCourse, joined }: { inCourse: boolean; /** 앱 연결 + 필수 동의까지 마침 */ joined: boolean }): FrameKind {
  return inCourse || joined ? { shell: "tabs" } : { shell: "onboarding" };
}
