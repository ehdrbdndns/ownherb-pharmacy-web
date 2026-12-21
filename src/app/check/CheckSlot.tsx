// 홈의 '상담 전 체크하기' 칸 (이슈 #123): 금색 테두리 칸 + 금색 안내 한 줄, 칸 전체가 단추 · 글자는 가운데(2026-12-16 사용자, 원문은 왼쪽) (원문 A 2단계 홈 .ap151
// raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18624 · B-8 모양 :58083~58087 · 안내 글은 원문이 덮어쓰기 전 문구 :18624를 해요체로 — #124 C1).
// 2단계 홈(상담까지 n일)과 6단계 '다음 상담' 카드(확정 뒤)가 같은 칸을 쓴다. 메뉴의 '상담 전 체크' 탭은 없다.
// 잠김('다른 분' 예약 · 상담 시각 지남): 칸은 보이되 단추가 아니다 — 까닭을 글로 보이고, 눌러도 체크가 열리지 않는다.
// 주소로 /check에 바로 와도 체크는 열리지 않는다(CheckPage가 api.check.status로 막는다).
import { createContext, useContext, useId } from "react";
import { Link, useLocation } from "react-router";
import { useApiData } from "../../api/context";
import type { CheckStatus } from "../../api/types";
import { kstDate, kstTime } from "../../rules/date";
import "./check.css";

export const CHECK_PATH = "/check";

/** '다른 분' 예약 안내 — 예약자(그분)의 휴대폰에서 체크한다 (GLOSSARY 예약자) */
export const elsewhereText = (name: string) => `예약 확정 문자를 받은 ${name} 님 휴대폰에서 앱을 연결하면 상담 전 체크를 할 수 있어요.`;

/** 잠긴 까닭 (칸 안 글에 그대로 쓴다) */
export const LOCK_WHY = {
  passed: "상담 시각이 지나 닫혔어요",
} as const;

/** 칸 상태: open = 체크로 가는 단추 · sent = 보냄(단추 아님) · locked = 잠김(까닭 글) · none = 칸 없음 */
export type CheckSlotState =
  | { kind: "open"; going: boolean }
  | { kind: "sent"; sentAt: string }
  | { kind: "locked"; why: string }
  | { kind: "none" };

/**
 * 칸을 어떻게 보일지.
 * - confirmed(2단계 확정): 체크 상태대로, 체크할 예약이 없으면(상담 시각이 지난 오늘) 잠김 '상담 시각이 지나 닫혔어요'
 * - next(6단계 다음 상담 확정): 체크 상태대로, 체크할 예약이 없으면 칸 없음
 */
export function checkSlotState(where: "confirmed" | "next", check: CheckStatus | null): CheckSlotState {
  if (!check) return { kind: "none" };
  switch (check.state) {
    case "ready":
    case "in-progress":
      return { kind: "open", going: check.state === "in-progress" };
    case "sent":
      return { kind: "sent", sentAt: check.sentAt };
    case "elsewhere":
      return { kind: "locked", why: elsewhereText(check.name) };
    case "no-booking":
      return where === "confirmed" ? { kind: "locked", why: LOCK_WHY.passed } : { kind: "none" };
  }
}

const sentText = (iso: string) => {
  const [, m, d] = kstDate(iso).split("-").map(Number);
  return `${m}월 ${d}일 ${kstTime(iso)}에 보냈어요. 한약사가 상담 전에 미리 살펴봐요.`;
};

/**
 * 홈이 홈 데이터와 함께 미리 불러온 체크 상태 (QA 8 — 칸이 늦게 나타나 아래 내용을 밀던 것).
 * 이 값이 있으면 칸은 따로 불러오지 않고 바로 그린다. 없으면(undefined) 칸이 스스로 불러온다.
 */
export const CheckStatusPreload = createContext<CheckStatus | undefined>(undefined);

/** 체크에서 홈으로 돌아올 때 함께 넘기는 잠깐 알림 (여기까지 보내기 — 원문 saveNow 알림이 앱 홈에 뜬다 :25581) */
export interface CheckFlashState {
  checkToast?: string;
}

/**
 * 칸 바로 아래 알림 글줄. 버그 고침(원문에도 있음): 원문은 2.2초 떠 있는 알림이라 홈 카드를 가렸다 →
 * 글줄 흐름 안에 처음부터 그리고 홈을 떠날 때까지 둔다 (나타날 때 · 사라질 때 아래 카드가 밀리지 않게)
 */
function CheckFlash() {
  const text = (useLocation().state as CheckFlashState | null)?.checkToast ?? "";
  return text ? (
    <p className="home-check-flash" role="status">
      {text}
    </p>
  ) : null;
}

/** 체크 상태를 불러와 칸을 그린다 */
export function CheckSlot({ where }: { where: "confirmed" | "next" }) {
  const preloaded = useContext(CheckStatusPreload);
  return (
    <>
      {preloaded !== undefined ? <CheckSlotView state={checkSlotState(where, preloaded)} /> : <FetchedCheckSlot where={where} />}
      <CheckFlash />
    </>
  );
}

function FetchedCheckSlot({ where }: { where: "confirmed" | "next" }) {
  const { data } = useApiData((api) => api.check.status(), [where]);
  if (data === undefined) return null;
  return <CheckSlotView state={checkSlotState(where, data)} />;
}

function LockIcon() {
  return (
    <svg className="home-check-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function CheckSlotView({ state }: { state: CheckSlotState }) {
  const titleId = useId();
  const descId = useId();
  if (state.kind === "none") return null;
  if (state.kind === "open")
    return (
      // 칸 전체가 단추 — 단추 글은 제목만. 이어서 하기 칸은 원문의 '중간 저장한 곳부터 이어서 해요' 설명 줄을 뺀다 (사용자 결정 2026-12-18).
      // 처음 칸의 안내 문장은 원문처럼 단추 안이 아니라 단추 바로 아래에 둔다 (사용자 결정 2026-12-21). 화면 읽기는 단추 설명으로 읽는다
      <>
        <Link to={CHECK_PATH} className="home-check home-check--center glow-box" data-testid="check-card" data-state="open" aria-labelledby={titleId} aria-describedby={state.going ? undefined : descId}>
          <span id={titleId} className="home-check-title">
            {state.going ? "상담 전 체크 이어서 하기" : "상담 전 체크하기"}
          </span>
        </Link>
        {!state.going && (
          <p id={descId} className="home-check-lead">
            미리 해 두면 상담 때 한약사와 더 자세히 이야기할 수 있어요
          </p>
        )}
      </>
    );
  if (state.kind === "sent")
    return (
      // 사용자 결정(2026-12-21): 보낸 뒤에는 단추처럼 보이는 테두리 칸을 없애고 두 줄 상태 표시로 — '보냈어요'가 두 번 나오던 것도 한 번으로
      <div className="home-check-done" data-testid="check-card" data-state="sent">
        <p className="home-check-done-title">
          <span aria-hidden="true">✓ </span>상담 전 체크 완료
        </p>
        <p className="home-check-done-lead">{sentText(state.sentAt)}</p>
      </div>
    );
  return (
    <div className="home-check home-check--center" data-testid="check-card" data-state="locked">
      <p className="home-check-title">상담 전 체크하기</p>
      <p className="home-check-desc">
        <LockIcon />
        <span>
          <span className="ui-visually-hidden">잠김 · </span>
          {state.why}
        </span>
      </p>
    </div>
  );
}
