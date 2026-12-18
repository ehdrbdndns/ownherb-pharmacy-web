// 한 화면 한 질문 틀 (시안 선택 ①-A) — 상담 전 체크(CheckPage)와 점검 · 지금 컨디션(CheckInFlow)이 함께 쓴다.
// 위: ‹ 이전(첫 화면은 ‹ 홈) · 진행 n / N · 진행 줄 · 머리글 · 질문(h1, 화면이 바뀌면 초점) · 도움말 / 가운데: 본문 / 아래: 안내 · 알림 · 오류 · 다음 단추.
import type { ReactNode, RefObject } from "react";
import { Link } from "react-router";
import { Button } from "../../ui";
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
  children: ReactNode;
}

export function QuestionFrame(p: QuestionFrameProps) {
  return (
    <section className={["check", p.className].filter(Boolean).join(" ")} aria-labelledby={p.titleId}>
      <header className="check-head">
        <div className="check-bar">
          {p.onPrev ? (
            <Button variant="quiet" onClick={p.onPrev}>
              ‹ 이전
            </Button>
          ) : (
            <Link to="/" className="ui-btn ui-btn--quiet">
              ‹ 홈
            </Link>
          )}
          <span className="check-count" data-testid={p.countTestId}>
            {p.count}
          </span>
        </div>
        <div className="check-track" aria-hidden="true">
          <div className="check-fill" style={{ width: `${p.progress}%` }} />
        </div>
        {/* 질문 뒤 금빛 번짐 (원문 A 체크 질문 머리) */}
        <div className="check-q-head glow-host">
          {p.chip && (
            <p className="check-chip">
              <span>{p.chip}</span>
            </p>
          )}
          {p.eyebrow && <p className="check-eyebrow">{p.eyebrow}</p>}
          <h1 id={p.titleId} ref={p.headingRef} tabIndex={-1} className={`${p.titleClassName ?? "check-title"} glow`}>
            {p.title}
          </h1>
          {p.lead && <p className="check-lead">{p.lead}</p>}
        </div>
      </header>
      {p.children}
      <footer className="check-foot">
        {p.hint && (
          <p className="check-hint" id={p.hintId}>
            {p.hint}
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
        <Button block disabled={p.nextDisabled} aria-describedby={p.hint ? p.hintId : undefined} onClick={p.onNext}>
          {p.nextLabel}
        </Button>
      </footer>
    </section>
  );
}
