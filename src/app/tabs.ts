// 아래 탭(휴대폰) · 왼쪽 메뉴(PC)를 어떻게 그릴지 정하는 규칙 (이슈 #122). 그리기는 AppShell, 고르기는 Frame.
// 원문 2단계 홈(상담 전)부터 탭이 있다: 홈 · 상담 전 체크 · 상담 · 내 경과 · 내 정보 (raw/assignment/v3/ownherb-pharmacy-v13.15R.html:32261 탭 넷
// + :58333 '상담 전 체크'를 홈 다음에 끼움 + :1613 같은 방문 전 상태에서는 모든 화면에 5개 그대로). 앱 시작 · 연결 · 동의와 예약 전 소개는 탭이 없다.
import type { CheckStatus } from "../api/types";
import type { HomeStage } from "../rules/booking";
import { CHECK_PATH } from "./check/CheckCard";

/** 늘 있는 탭 넷 (원문 순서) */
export const TABS = [
  { to: "/", label: "홈", end: true },
  { to: "/consult", label: "상담" },
  { to: "/progress", label: "내 경과" },
  { to: "/me", label: "내 정보" },
] as const;

/** 홈 다음에 끼는 다섯째 탭 */
export const CHECK_TAB = { to: CHECK_PATH, label: "상담 전 체크" } as const;

/**
 * '상담 전 체크' 탭 상태.
 * - none: 탭 없음 (탭 넷)
 * - open: 누르면 체크로 간다
 * - locked: 보이되 잠김 — 누르면 why를 글로 알리고 체크는 열지 않는다
 */
export type CheckTab = { kind: "none" } | { kind: "open" } | { kind: "locked"; why: string };

/** 틀: 탭 없는 온보딩 틀, 또는 탭 틀(+ 체크 탭 상태) */
export type FrameKind = { shell: "onboarding" } | { shell: "tabs"; check: CheckTab };

/** 잠긴 까닭 (탭 아래 · 누른 뒤 안내에 그대로 쓴다) */
export const LOCK_WHY = {
  pending: "예약이 확정되면 열려요",
  elsewhere: (name: string) => `${name}님 휴대폰에서 열려요`,
  passed: "상담 시각이 지나 닫혔어요",
} as const;

/** 이 기기에서 체크를 열 수 있나 (보낸 뒤에도 방문 전까지는 그대로 — 보낸 답 보기) */
const checkUsable = (s: CheckStatus) => s.state === "ready" || s.state === "in-progress" || s.state === "sent";

/**
 * 어느 틀로 그릴지.
 * - 수령 뒤(복약 문서 있음 · 6단계): 탭 틀. 체크 탭은 지금처럼 이 기기에서 할 체크가 있을 때만(대개 탭 넷)
 * - 앱 연결 전 · 예약 전 소개 · 거절 · 만료(stage intro · ended): 탭 없는 온보딩 틀
 * - 예약 신청 뒤(stage pending · approved): 탭 다섯. 승인 전에는 체크 탭이 잠긴다
 */
export function frameKind({ inCourse, linked, stage, check }: { inCourse: boolean; linked: boolean; stage: HomeStage; check: CheckStatus }): FrameKind {
  if (inCourse) return { shell: "tabs", check: checkUsable(check) ? { kind: "open" } : { kind: "none" } };
  if (!linked || (stage.kind !== "pending" && stage.kind !== "approved")) return { shell: "onboarding" };
  if (checkUsable(check)) return { shell: "tabs", check: { kind: "open" } };
  const why = stage.kind === "pending" ? LOCK_WHY.pending : check.state === "elsewhere" ? LOCK_WHY.elsewhere(check.name) : LOCK_WHY.passed;
  return { shell: "tabs", check: { kind: "locked", why } };
}
