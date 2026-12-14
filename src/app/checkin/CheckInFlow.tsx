// 점검 · 지금 컨디션 공통 틀 — 한 화면 한 문항 + 진행 n / N + 이전 / 다음 (상담 전 체크와 같은 꼴, 시안 ①-A).
// 무엇을 어떤 순서로 묻나는 규칙 모듈(src/rules/course/checkin.ts), 안전 신호 · 경보 판정은 src/rules/course/safety.ts · 가짜 구현(서버)이 한다.
// 안전 신호는 답하는 그 화면에서 바로 보인다(새 증상 · 묽은 변 · 임신 가능성). 보낸 뒤에는 결과 화면(CheckInResult).
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { errorMessage } from "../../api/errors";
import type { CheckInAnswers, CheckInResult } from "../../api/types";
import { allNone, canNext, checkInScreens, firstMissing, type CheckInFacts } from "../../rules/course/checkin";
import { Button } from "../../ui";
import { ResultView } from "./ResultView";
import { ScreenBody } from "./screens";
import "../check/check.css";
import "./checkin.css";

export interface CheckInFlowProps {
  facts: CheckInFacts;
  /** 진행 줄 오른쪽 이름 ('3일째 · 첫 반응' · '지금 컨디션') */
  label: string;
  submit: (answers: CheckInAnswers) => Promise<CheckInResult>;
  /** 보낸 뒤 결과 화면에 보일 다음 점검 글 */
  nextText?: string;
}

export function CheckInFlow({ facts, label, submit, nextText }: CheckInFlowProps) {
  const [answers, setAnswers] = useState<CheckInAnswers>({ side: [], core: {} });
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [confirmNone, setConfirmNone] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const screens = checkInScreens(facts, answers);
  const index = Math.min(at, screens.length - 1);
  const screen = screens[index];
  const ok = canNext(screen, answers);
  const last = index === screens.length - 1;

  useEffect(() => {
    if (!moved.current) return;
    headingRef.current?.focus();
    window.scrollTo?.({ top: 0 });
  }, [screen.id, result]);

  const go = (i: number) => {
    moved.current = true;
    setError("");
    setAt(i);
  };

  const onNext = async () => {
    if (!ok || busy) return;
    if (!last) return go(index + 1);
    setBusy(true);
    setError("");
    try {
      moved.current = true;
      setResult(await submit(answers));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (result) return <ResultView result={result} nextText={nextText} headingRef={headingRef} />;

  const progress = Math.round(((index + 1) / screens.length) * 100);
  const noneOffer = facts.kind === "condition" && index === 0;

  return (
    <section className="check checkin" aria-labelledby="checkin-title">
      <header className="check-head">
        <div className="check-bar">
          {index > 0 ? (
            <Button variant="quiet" onClick={() => go(index - 1)}>
              ‹ 이전
            </Button>
          ) : (
            <Link to="/" className="ui-btn ui-btn--quiet">
              ‹ 홈
            </Link>
          )}
          <span className="check-count" data-testid="checkin-count">
            {label} · 질문 {index + 1} / {screens.length}
          </span>
        </div>
        <div className="check-track" aria-hidden="true">
          <div className="check-fill" style={{ width: `${progress}%` }} />
        </div>
        {screen.eyebrow && <p className="check-eyebrow">{screen.eyebrow}</p>}
        <h1 id="checkin-title" ref={headingRef} tabIndex={-1} className="check-title">
          {screen.title}
        </h1>
        {screen.lead && <p className="check-lead">{screen.lead}</p>}
      </header>
      <ScreenBody screen={screen} facts={facts} answers={answers} onChange={setAnswers} />
      {noneOffer && (
        <button type="button" className="checkin-none" onClick={() => setConfirmNone(true)}>
          지난 7일, 불편한 곳이 전부 없었어요
        </button>
      )}
      {confirmNone && (
        <div className="checkin-sheet" role="dialog" aria-modal="true" aria-labelledby="checkin-none-title">
          <div className="checkin-sheet-box">
            <h2 id="checkin-none-title">지난 7일 동안 몸 상태 불편이 전부 없었나요?</h2>
            <p>며칠 있었는지 묻는 문항을 한 번에 '없었어요'로 기록해요. 추위 · 더위와 대변 모양은 따로 물어봐요.</p>
            <Button
              block
              autoFocus
              onClick={() => {
                const next = allNone(answers, facts);
                setAnswers(next);
                setConfirmNone(false);
                const miss = firstMissing(facts, next);
                const i = checkInScreens(facts, next).findIndex((s) => s.id === miss);
                go(i < 0 ? screens.length - 1 : i);
              }}
            >
              네, 전부 없었어요
            </Button>
            <Button variant="secondary" block onClick={() => setConfirmNone(false)}>
              아니요, 하나씩 답할게요
            </Button>
          </div>
        </div>
      )}
      <footer className="check-foot">
        {!ok && (
          <p className="check-hint" id="checkin-hint">
            답을 골라 주세요
          </p>
        )}
        {error && (
          <p className="booking-error" role="alert">
            {error}
          </p>
        )}
        <Button block disabled={!ok || busy} aria-describedby={!ok ? "checkin-hint" : undefined} onClick={onNext}>
          {last ? (facts.kind === "condition" ? "기록하기" : "보내기") : "다음"}
        </Button>
      </footer>
    </section>
  );
}
