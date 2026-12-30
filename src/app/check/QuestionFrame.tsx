// 한 화면 한 질문 틀 (시안 선택 ①-A) — 상담 전 체크(CheckPage)와 점검 · 지금 컨디션(CheckInFlow)이 함께 쓴다.
// 위: ‹ 이전(첫 화면은 ‹ 홈) · 진행 n / N · 진행 줄 · 머리글 · 질문(h1, 화면이 바뀌면 초점) · 도움말 / 가운데: 본문 / 아래: 안내 · 알림 · 오류 · 다음 단추.
// strip(상담 전 체크만, #135 사용자 결정): 원문 휴대폰 체크처럼 위는 진행 줄 + 오른쪽 단추(여기까지 보내기) 하나, 아래 띠는 '이전 / 다음' 두 단추.
//   진행 n / N 글은 보이지 않고 진행 줄의 화면 읽기 값(aria-valuetext)으로만 둔다.
import { useId, useRef, type ReactNode, type RefObject } from "react";
import { Link } from "react-router";
import { Button } from "../../ui";
import { useNextGlow } from "./nextGlow";
import "./check.css";

export interface QuestionFrameProps {
  /** 질문 제목 id (section 이름) */
  titleId: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** ‹ 이전. 없으면 ‹ 홈 */
  onPrev?: () => void;
  /** 진행 글 ('질문 3 / 20') */
  count: ReactNode;
  countTestId?: string;
  /** 진행 0~100 */
  progress: number;
  eyebrow?: string;
  /** 대상 칩 — 아이면 '아이 기준' (원문 RELN 칩 :3111, 대상 화면부터 모든 화면) */
  chip?: string;
  title: string;
  /** 제목 줄 오른쪽에 둘 것 (안전 확인의 동그라미) */
  titleEnd?: ReactNode;
  /** 제목 아래 한 줄: 왼쪽 이름 · 오른쪽 몇 번째 (원문 .b81-h — 부위 · 증상 화면) */
  sub?: { name: string; count: string; goal?: string; at?: [number, number] };
  titleClassName?: string;
  lead?: string;
  /** 다음을 누를 수 없을 때의 안내 (없으면 null) */
  hint: string | null;
  hintId: string;
  error?: string;
  /** 잠깐 보이는 알림 (원문 toast) — 화면 읽기 프로그램이 읽는다 */
  status?: string;
  nextLabel: string;
  nextDisabled: boolean;
  onNext: () => void;
  className?: string;
  /** 원문 휴대폰 체크 모양 (상담 전 체크): 위 오른쪽에 둘 것(여기까지 보내기) · 아래 '이전 / 다음' 띠 */
  strip?: { top?: ReactNode };
  /** 아래 띠 바로 위에 둘 것 (상담 전 체크의 '추가 질문 건너뛰기' — 화면마다 같은 자리 · 사용자 결정 2026-12-21) */
  footTop?: ReactNode;
  children: ReactNode;
}

/** 조각 막대: 지난 것은 채우고 지금 것은 옅게 (원문 .g3-sub · .l1p-dots). 번호는 옆 글이 말한다 */
export function StepBars({ at, of }: { at: number; of: number }) {
  return (
    <span className="check-steps" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i + 1 < at ? "is-done" : i + 1 === at ? "is-on" : undefined} />
      ))}
    </span>
  );
}

export function QuestionFrame(p: QuestionFrameProps) {
  const root = useRef<HTMLElement>(null);
  const subId = useId();
  useNextGlow(root, !!p.strip && p.nextDisabled);
  const track = (
    <div
      className="check-track"
      {...(p.strip
        ? { role: "progressbar", "aria-label": "진행", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": p.progress, "aria-valuetext": typeof p.count === "string" ? p.count : undefined }
        : { "aria-hidden": true })}
    >
      <div className="check-fill" style={{ width: `${p.progress}%` }} />
    </div>
  );
  // 아래 띠의 [이전]은 테두리 단추 — 밑줄 글자는 단추로 덜 보여서 (사용자 결정 2026-12-21)
  const prev = p.onPrev ? (
    <Button variant={p.strip ? "secondary" : "quiet"} onClick={p.onPrev}>
      {p.strip ? "이전" : "‹ 이전"}
    </Button>
  ) : (
    <Link to="/" className={p.strip ? "ui-btn ui-btn--secondary" : "ui-btn ui-btn--quiet"}>
      {p.strip ? "이전" : "‹ 홈"}
    </Link>
  );
  const heading = (
    <h1 id={p.titleId} ref={p.headingRef} tabIndex={-1} aria-describedby={p.sub ? subId : undefined} className={`${p.titleClassName ?? "check-title"} glow`}>
      {p.title}
    </h1>
  );
  return (
    <section ref={root} className={["check", p.strip ? "check--strip" : null, p.className].filter(Boolean).join(" ")} aria-labelledby={p.titleId}>
      <header className="check-head">
        {p.strip ? (
          <div className="check-top">
            {track}
            {p.strip.top}
          </div>
        ) : (
          <>
            <div className="check-bar">
              {prev}
              <span className="check-count" data-testid={p.countTestId}>
                {p.count}
              </span>
            </div>
            {track}
          </>
        )}
        {/* 질문 뒤 푸른빛 번짐 (원문 A 체크 질문 머리) */}
        <div className="check-q-head glow-host">
          {p.chip && (
            <p className="check-chip">
              <span>{p.chip}</span>
            </p>
          )}
          {p.eyebrow && <p className="check-eyebrow">{p.eyebrow}</p>}
          {p.titleEnd ? (
            <div className="check-title-row">
              {heading}
              {p.titleEnd}
            </div>
          ) : (
            heading
          )}
          {/* 제목이 화면마다 같으므로 초점이 제목에 가면 이 줄까지 읽힌다 */}
          {p.sub && !p.sub.at && (
            <div id={subId} className="check-sub">
              <h2>{p.sub.name}</h2> <span>{p.sub.count}</span>
            </div>
          )}
          {p.sub?.at && (
            <>
              <div id={subId} className="check-sub check-sub--goal">
                <div>
                  <h2>{p.sub.name}</h2> <p>{p.sub.goal}</p>
                </div>{" "}
                <span>
                  <b>{p.sub.at[0]}</b> / {p.sub.at[1]}
                </span>
              </div>
              <StepBars at={p.sub.at[0]} of={p.sub.at[1]} />
            </>
          )}
          {p.lead && <p className="check-lead">{p.lead}</p>}
        </div>
      </header>
      {p.children}
      <footer className="check-foot">
        {p.hint && (
          <p className="check-hint" id={p.hintId}>
            {/* 원문 아래 띠 안내 줄의 자물쇠 (.fik-why) */}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 11h12v10H6zM8 11V8a4 4 0 1 1 8 0v3" />
            </svg>
            <span>{p.hint}</span>
          </p>
        )}
        {p.status && (
          <p className="check-status" role="status">
            {p.status}
          </p>
        )}
        {p.error && (
          <p className="booking-error" role="alert">
            {p.error}
          </p>
        )}
        {p.strip ? (
          // 원문 k-foot '이전 | 다음' (휴대폰 화면 덤프)
          <>
            {p.footTop}
            <div className="check-strip">
              {prev}
              <Button block disabled={p.nextDisabled} aria-describedby={p.hint ? p.hintId : undefined} onClick={p.onNext}>
                {p.nextLabel}
              </Button>
            </div>
          </>
        ) : (
          <Button block disabled={p.nextDisabled} aria-describedby={p.hint ? p.hintId : undefined} onClick={p.onNext}>
            {p.nextLabel}
          </Button>
        )}
      </footer>
    </section>
  );
}
