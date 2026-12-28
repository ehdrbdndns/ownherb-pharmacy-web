// 6단계 공용 부품 — 칸 · 단추 · 꼬리표 · 막대 · 스위치 (티켓 #138). 모양 값은 parts.css에 원문 줄 번호와 함께 있다.
// 화면은 이 부품을 놓기만 한다. 쓰는 법은 각 부품의 설명, 모든 상태는 /stage6 (src/demo/stage6).
import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import type { Overall } from "../../api/stage6";
import "./tokens.css";
import "./base.css";
import "./parts.css";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");
type Btn = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">;

/** 불편 순서 표 (원문 NUM) */
export const NUM = ["①", "②", "③", "④"] as const;
/** 전반 답 이름 (원문 OVT :61746) */
export const OVERALL_LABEL: Record<Overall, string> = { better: "편해졌어요", same: "비슷해요", worse: "불편해졌어요" };

// ── 칸 ──

/** 둥근 칸 (원문 .h37-c). grow = 남는 높이를 차지 · tone once = 동의 확인 칸 · gap answers = 내 경과 답변 칸(6, 보통 4) · justify = 남는 높이를 어떻게 나눌지 */
export function S6Card({ grow, tone, gap, justify, className, children, ...rest }: { grow?: boolean; tone?: "once"; gap?: "answers"; justify?: "between" | "evenly"; className?: string; children: ReactNode; "aria-label"?: string }) {
  return (
    <section className={cx("s6-card", className)} data-grow={grow || undefined} data-tone={tone} data-gap={gap} data-justify={justify} {...rest}>
      {children}
    </section>
  );
}

/** 칸 안 작은 이름표 14/600 (.h37-l) */
export const CardLabel = ({ children }: { children: ReactNode }) => <p className="s6-label">{children}</p>;
/** 칸 안 큰 글 (.h37-big). size xl = 24 (내 예약 시각) · dim = 16 옅게 ('잡힌 예약이 없어요') · glow = 화면 첫 큰 글 뒤 푸른빛 번짐 */
export const CardTitle = ({ size, glow, children }: { size?: "xl" | "dim"; glow?: boolean; children: ReactNode }) => (
  <p className={cx("s6-big", glow && "s6-glow")} data-size={size}>
    {children}
  </p>
);
/** 칸 안 설명 14/400 (.h37-s) */
export const CardNote = ({ children }: { children: ReactNode }) => <p className="s6-note">{children}</p>;
/** 왼쪽 글 · 오른쪽 꼬리표나 단추 한 줄 (.h37-row) */
export const CardRow = ({ children }: { children: ReactNode }) => <div className="s6-row">{children}</div>;

/** 두 칸 줄 — 남은 약 · 다음 점검 (.h37-strip) */
export function S6Strip({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="s6-strip">
      {items.map((x) => (
        <div key={x.label}>
          <span>{x.label}</span>
          <b>{x.value}</b>
        </div>
      ))}
    </div>
  );
}

// ── 단추 ──

/** 화면마다 하나뿐인 큰 금 단추 (.h36-go) */
export const GoldButton = ({ className, ...p }: Btn) => <button type="button" className={cx("s6-go", className)} {...p} />;
/** 작은 단추 (.h37-sm). gold = '확인했어요' · height 30 = 상담 칸의 전화하기 (.h37-call). href를 주면 링크 */
export function SmallButton({ gold, height = 36, href, className, children, ...p }: Btn & { gold?: boolean; height?: 36 | 30; href?: string }) {
  const c = { className: cx("s6-sm", className), "data-gold": gold || undefined, "data-h": height };
  return href ? (
    <a href={href} {...c}>
      {children}
    </a>
  ) : (
    <button type="button" {...c} {...p}>
      {children}
    </button>
  );
}
/** 지금 컨디션 화면의 알약 단추 (.h31-btn). quiet = 둘째 단추(테두리만). 막히면 옅어진다 */
export const PillButton = ({ quiet, className, ...p }: Btn & { quiet?: boolean }) => <button type="button" className={cx("s6-pill", className)} data-quiet={quiet || undefined} {...p} />;
/** 큰 전화 단추 (.h37-callbig) — 전화 링크 */
export const CallButton = ({ href, note, children }: { href: string; note?: string; children: ReactNode }) => (
  <a className="s6-call" href={href}>
    <b>{children}</b>
    {note && <small>{note}</small>}
  </a>
);
/** 글자만 있는 단추. 기본 = 칸 안 '약재 6가지 보기 ›' (.h37-lk) · foot = 화면 맨 아래 오른쪽 밑줄 '동의 내역' (.h37-foot1) */
export const TextButton = ({ foot, className, ...p }: Btn & { foot?: boolean }) => <button type="button" className={cx("s6-text", className)} data-foot={foot || undefined} {...p} />;

// ── 꼬리표 · 막대 ──

/** 전반 답 꼬리표 (.h37-chip) */
export const OverallChip = ({ overall }: { overall: Overall }) => (
  <span className="s6-chip" data-overall={overall}>
    {OVERALL_LABEL[overall]}
  </span>
);

/**
 * 열 칸 막대. kind: home 96×9 · condition-done 132.5×8 · checkin-done 167×10 · report 78×6 (종이).
 * 값은 늘 옆에 숫자로 있으므로 화면 읽기에는 숨긴다.
 * report는 첫 불편도 켜진 칸이 보인다 — 사용자 결정(2026-12-22): 원문은 첫 불편의 켜진 칸이 꺼진 칸과 같은 색이었다. 둘째 불편의 켜짐 모양으로 맞춤
 */
export const ScoreBar = ({ value, kind }: { value: number | null; kind: "home" | "condition-done" | "checkin-done" | "report" }) => (
  <span className="s6-bar" data-kind={kind} aria-hidden="true">
    {Array.from({ length: 10 }, (_, k) => (
      <i key={k} data-on={k < (value ?? 0) || undefined} />
    ))}
  </span>
);

// ── 스위치 ──

/**
 * 켜기 줄 — 줄 전체가 누르는 곳 (.h37-tg). compact = 동의 확인 칸이 있을 때 낮은 줄(38).
 * 켬 · 끔 모양은 하나뿐이다 — 사용자 결정(2026-12-22): 원문은 '글자 크게 보기'가 켜도 꺼진 모양이었다. 점검 알림 스위치의 켬 모양으로 맞춤
 */
/** 켜기 줄과 같은 모양에 스위치 대신 '켜짐 ›' — 누르면 그 설정 화면으로 간다 (.f36-row) */
export function OpenRow({ label, note, state, compact, onClick }: { label: string; note: string; state: string; compact?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="s6-switch-row" data-compact={compact || undefined} onClick={onClick}>
      <span className="s6-switch-text">
        <b>{label}</b>
        <small>{note}</small>
      </span>
      <span className="s6-open">{state} ›</span>
    </button>
  );
}

export function SwitchRow({ label, note, checked, onChange, compact, disabled }: { label: string; note?: string; checked: boolean; onChange: (next: boolean) => void; compact?: boolean; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="s6-switch-row" data-compact={compact || undefined} disabled={disabled} onClick={() => onChange(!checked)}>
      <span className="s6-switch-text">
        <b>{label}</b>
        {note && <small>{note}</small>}
      </span>
      <span className="s6-switch" data-on={checked || undefined} aria-hidden="true">
        <i />
      </span>
    </button>
  );
}

// ── 접는 칸 · 고르기 · 시각 · 입력 (원문 v13.69R) ──

/** 접는 칸 — 높이 44 테두리 줄을 누르면 아래에 내용이 펼쳐진다. 오른쪽 글은 '펼치기 ›' ↔ '접기' (details.h37-fold) */
export function Fold({ label, open, onToggle, children }: { label: string; open: boolean; onToggle: (next: boolean) => void; children: ReactNode }) {
  const id = useId();
  return (
    <div className="s6-fold">
      <button type="button" className="s6-fold-head" aria-expanded={open} aria-controls={id} onClick={() => onToggle(!open)}>
        {label}
        <span aria-hidden="true">{open ? "접기" : "펼치기 ›"}</span>
      </button>
      <div id={id} hidden={!open}>
        {open && children}
      </div>
    </div>
  );
}

/** 둘 중 고르기 (.f36-ch). low = 받는 사람 줄의 낮은 단추 (.f36-to) */
export function ChoicePair<T extends string>({ label, options, value, onChange, low, disabled }: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void; low?: boolean; disabled?: boolean }) {
  return (
    <div className="s6-pair" role="group" aria-label={label} data-low={low || undefined}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} disabled={disabled} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** 시각 − / + 단추 (.f36-pm) — 한 번에 10분. 넘길 수 없는 쪽(canEarlier · canLater)은 막힌다 */
export function TimeStepper({ label, time, onStep, canEarlier = true, canLater = true, disabled }: { label: string; time: string; onStep: (minutes: -10 | 10) => void; canEarlier?: boolean; canLater?: boolean; disabled?: boolean }) {
  return (
    <span className="s6-stepper" role="group" aria-label={`${label} 시각`}>
      <button type="button" aria-label={`${label} 10분 앞당기기`} disabled={disabled || !canEarlier} onClick={() => onStep(-10)}>
        −
      </button>
      <output>{time}</output>
      <button type="button" aria-label={`${label} 10분 늦추기`} disabled={disabled || !canLater} onClick={() => onStep(10)}>
        +
      </button>
    </span>
  );
}

/** 한 줄 입력칸 — 원문에 없는 칸(보호자 등록)이라 원문 질문 칸(#kq textarea)의 글자 · 여백 · 밑줄을 그대로 쓴다. 사용자 결정(2026-12-28) */
export function S6Field({ label, error, ...input }: { label: string; error?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className">) {
  const id = useId();
  return (
    <div className="s6-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined} {...input} />
      {error && (
        <p id={`${id}-e`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** 새로 생긴 항목 앞의 점 (.f49n b::before) */
export const NewDot = () => (
  <>
    <i className="s6-newdot" aria-hidden="true" />
    <span className="ui-visually-hidden">새로 생긴 항목 </span>
  </>
);

// ── 끝 · 알림 ──

/** 끝 화면 동그라미 체크 — 점검 64 · 지금 컨디션 56 · 질문 접수 72 */
export const DoneMark = ({ kind }: { kind: "checkin" | "condition" | "ask" }) => (
  <span className="s6-done" data-kind={kind} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12l5 5 9-10" />
    </svg>
  </span>
);

/** 잠깐 뜨는 알림. 띄우고 2.2초 뒤 지우는 일은 화면이 한다. 틀(S6Frame) 안 아무 데나 두면 아래쪽 가운데에 뜬다 */
export const S6Toast = ({ children }: { children: ReactNode }) => (
  <div className="s6-toast" role="status">
    {children}
  </div>
);
