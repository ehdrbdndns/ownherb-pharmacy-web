// 6단계 틀 (티켓 #138): 위 줄(로고 · ‹ · 제목) + 스크롤하는 본문 + 아래(탭 넷 또는 단추 줄). 모양 값은 frame.css.
// 휴대폰 상태 줄(14:32 · 신호)과 기기 테두리는 시연용 그림이라 없다 → 우리 y = 원문 y − 44.
// 앱에 끼우는 곳은 app/Frame.tsx → CourseTabs.tsx. 여기서는 부모 높이를 채우기만 한다.
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import { MainNav, TAB_ICONS } from "../AppShell";
import { Logo } from "../Logo";
import { TABS } from "../tabs";
import { tapGlow } from "../tapGlow";
import { usePcWindow, WideContext } from "./hooks";
import "./fonts";
import "./tokens.css";
import "./base.css";
import "./frame.css";
import "./motion.css";

type TabPath = (typeof TABS)[number]["to"];

/** 본문 안쪽 여백 — 원문이 화면마다 다르다. home 6/16/0 · tab(상담 · 내 정보) 14/16/6 · progress 12/16 · consents 10/16/8 · condition 4/16/16 · step(점검 · 질문) 14/16/12 · done(점검 끝) 22/18 · sent(질문 접수) 28/16/0 */
export type S6Pad = "home" | "tab" | "progress" | "consents" | "condition" | "step" | "done" | "sent";

export interface S6FrameProps {
  pad: S6Pad;
  /** 네 탭 화면: 지금 탭. 주면 아래 탭이 나온다 */
  tab?: TabPath;
  /** 위 줄 둘째 줄의 제목 ('지금 컨디션') */
  title?: string;
  /** 주면 ‹ 가 나온다 */
  onBack?: () => void;
  /** 아래 단추 줄 (StepFoot · FootButton). 탭과 함께 쓰지 않는다. 둘 다 없으면 아래 60px은 비어 있다(지금 컨디션) */
  foot?: ReactNode;
  children: ReactNode;
}

/** 누른 단추에서 푸른빛이 퍼진다 (원문 :59465-59470). 원문은 모든 단추에 걸지만 누르면 화면을 새로 그려 대부분 바로 사라진다 —
 * 끝까지 보이는 것(이전 · 예약하기 · 자세히 · 바뀐 기록 · 카카오톡 모양 보기)에만 건다. 모양은 motion.css의 [data-tap] */
const WASH = ".s6-foot-prev, .s6-sm, .s6-consents-more, .s6-consents-history, .s6-alarm-preview";
const wash = tapGlow(WASH);

export function S6Frame({ pad, tab, title, onBack, foot, children }: S6FrameProps) {
  return (
    <div className="s6 s6-frame" onPointerDown={wash}>
      <header className="s6-top" data-second={onBack ? "back" : title ? "title" : undefined}>
        <Logo className="s6-logo" />
        {onBack && (
          <button type="button" className="s6-back" aria-label="뒤로" onClick={onBack}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        )}
        {title && <span className="s6-top-title">{title}</span>}
      </header>
      <div className="s6-body" data-pad={pad}>
        <div className="s6-pad">{children}</div>
      </div>
      <div className="s6-foot">{tab ? <S6Tabs current={tab} /> : foot}</div>
    </div>
  );
}

/** 아래 탭 넷 (원문 .ap73-tab) */
function S6Tabs({ current }: { current: TabPath }) {
  return (
    <nav className="s6-tabs" aria-label="아래 메뉴">
      {TABS.map((t) => (
        <Link key={t.to} to={t.to} className="s6-tab" aria-current={t.to === current ? "page" : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {TAB_ICONS[t.to]}
          </svg>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** PC(1024 이상): 왼쪽 메뉴 옆에 PC 전용 배치로 — 로고 · 아래 탭은 뺀다(frame.css). 휴대폰: 화면 전체. 앱에서는 이걸 맨 바깥에 두고 안에 S6Frame을 넣는다 */
export function S6Shell({ children }: { children: ReactNode }) {
  return (
    <WideContext value={usePcWindow()}>
      <div className="shell s6-shell">
        <main className="s6-shell-main" id="main">
          {children}
        </main>
        <MainNav />
      </div>
    </WideContext>
  );
}

/** 탭 화면 머리 — 왼쪽 제목 20/700 · 오른쪽 작은 글 (원문 .h36-hd). size small = 지금 컨디션 머리 18/700. onBack = 왼쪽 ‹ (복용 시간 알림 .f36-bk) */
export const TabHead = ({ title, side, size, onBack }: { title: string; side?: string; size?: "small"; onBack?: () => void }) => (
  <div className="s6-head s6-glow" data-size={size} data-back={onBack ? "" : undefined}>
    {onBack && (
      <button type="button" className="s6-head-back" aria-label="뒤로" onClick={onBack}>
        ‹
      </button>
    )}
    <h1>{title}</h1>
    {side && <span>{side}</span>}
  </div>
);

type FootBtn = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "disabled">;

/** 아래 줄에 하나만 있는 단추 ('홈으로' · '바꾼 1개 저장'). ready = 청록 테두리로 켜짐, 아니면 막힘. pressable = 막힌 모양 그대로 눌린다 */
export const FootButton = ({ ready, pressable, children, ...p }: FootBtn & { ready: boolean; pressable?: boolean }) => (
  <button type="button" className="s6-foot-btn" data-ready={ready || undefined} disabled={!ready && !pressable} {...p}>
    <span>{children}</span>
  </button>
);

/** 단계 화면 아래 줄: 이전 + 다음(보내기). ready가 아니면 다음이 막힌다.
 * pressable = 테두리 없이 눌린다 (점검 알림을 끈 안내의 다음).
 * glow = 답하기 전 줄 전체 뒤에서 숨쉬는 빛 (원문 .ph-foot.b8glow — 점검의 0~10 · 전반 답 단계) */
export const StepFoot = ({ onPrev, prevLabel = "이전", nextLabel, ready, pressable, glow, onNext }: { onPrev: () => void; prevLabel?: string; nextLabel: string; ready: boolean; pressable?: boolean; glow?: boolean; onNext: () => void }) => (
  <div className="s6-foot-row" data-glow={(glow && !ready) || undefined}>
    <button type="button" className="s6-foot-prev" onClick={onPrev}>
      {prevLabel}
    </button>
    <FootButton ready={ready} pressable={pressable} onClick={onNext}>
      {nextLabel}
    </FootButton>
  </div>
);

/** 진행 줄: '1 / 4' · 구간 이름 · 막대 (원문 .g6-top, 막대 폭은 정수 % :47510). 안전 확인 단계는 원문에 구간 이름이 없다 */
export const StepProgress = ({ step, total, section }: { step: number; total: number; section?: string }) => (
  <div className="s6-prog">
    <div className="s6-prog-row" aria-hidden="true">
      <b>
        <span>{step}</span> <span>/</span> <span>{total}</span>
      </b>
      {section && <span>{section}</span>}
    </div>
    <div className="s6-prog-bar" role="progressbar" aria-label={section ?? "진행"} aria-valuemin={0} aria-valuemax={total} aria-valuenow={step} aria-valuetext={`${total} 가운데 ${step}`}>
      <i style={{ width: `${Math.round((step / total) * 100)}%` }} />
    </div>
  </div>
);

/** 단계 화면의 질문 제목 · 설명 (원문 .g6-q · .g6-s). tone safety = '안전 확인' 제목만 원문이 고딕 800 · 옅은 파랑 회색 */
export const StepQuestion = ({ children, note, tone }: { children: ReactNode; note?: ReactNode; tone?: "safety" }) => (
  <div className="s6-q" data-tone={tone}>
    <h1 className="s6-glow">{children}</h1>
    {note && <p>{note}</p>}
  </div>
);
