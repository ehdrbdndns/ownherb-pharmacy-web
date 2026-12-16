// 점검 · 지금 컨디션 흐름 — 한 화면 한 문항 + 진행 n / N + 이전 / 다음. 틀은 상담 전 체크와 같은 부품 QuestionFrame (시안 ①-A).
// 무엇을 어떤 순서로 묻나는 규칙 모듈(src/rules/course/checkin.ts), 안전 신호 · 경보 판정은 src/rules/course/safety.ts · 가짜 구현(서버)이 한다.
// 안전 신호는 답하는 그 화면에서 바로 보인다(새 증상 · 묽은 변 · 임신 가능성). 보낸 뒤에는 결과 화면(CheckInResult).
// 진행은 브라우저 기록(history.state)에 둔다: 다음으로 넘길 때마다 기록 한 칸(질문 번호 + 답) — 브라우저 뒤로 = 앞 질문, 새로 고침 = 그 질문 · 답 그대로.
// 보낸 뒤에는 결과를 그 칸에 남겨 새로 고침해도 결과 화면, 결과에서 뒤로 가면 홈으로 (다시 보내지 않게). 서버 · API는 거치지 않는다 (이 기기 이 탭에서만).
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { errorMessage } from "../../api/errors";
import type { CheckInAnswers, CheckInResult } from "../../api/types";
import { allNone, canNext, checkInScreens, firstMissing, type CheckInFacts } from "../../rules/course/checkin";
import { Button } from "../../ui";
import { ResultView } from "./ResultView";
import { ScreenBody } from "./screens";
import { QuestionFrame } from "../check/QuestionFrame";
import "./checkin.css";

/** 브라우저 기록 한 칸에 두는 진행 (flow = 어느 흐름인지 — 다른 점검 · 컨디션의 기록과 섞이지 않게) */
interface FlowState {
  flow: string;
  at: number;
  answers: CheckInAnswers;
  /** [다음]으로 이 칸을 만들 때 떠난 질문 번호 — [이전]이 브라우저 뒤로와 같게 기록을 되돌릴지 정한다 */
  from?: number;
  result?: CheckInResult;
}

/** 지금 기록 칸에 이 흐름의 진행이 있으면 꺼낸다 */
export function savedFlow(state: unknown, flow: string): FlowState | null {
  const s = (state as { checkin?: FlowState } | null)?.checkin;
  return s && s.flow === flow ? s : null;
}

export interface CheckInFlowProps {
  /** 흐름 이름 ('check-in:복약 id:3' · 'condition:복약 id') — 브라우저 기록의 진행을 가려 쓴다 */
  flow: string;
  facts: CheckInFacts;
  /** 진행 줄 오른쪽 이름 ('3일째 · 첫 반응' · '지금 컨디션') */
  label: string;
  submit: (answers: CheckInAnswers) => Promise<CheckInResult>;
  /** 보낸 뒤 결과 화면에 보일 다음 점검 글 */
  nextText?: string;
}

export function CheckInFlow({ flow, facts, label, submit, nextText }: CheckInFlowProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const saved = savedFlow(location.state, flow);
  const [answers, setAnswers] = useState<CheckInAnswers>(() => saved?.answers ?? { side: [], core: {} });
  // 지금 질문 번호는 기록 칸에서 (브라우저 뒤로 · 앞으로가 그대로 질문을 옮긴다)
  const at = saved?.at ?? 0;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(() => saved?.result ?? null);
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

  /** 기록 칸에 진행을 쓴다. push = 새 칸(다음 질문), 아니면 지금 칸을 고친다 */
  const write = (state: FlowState, push = false) =>
    navigate({ pathname: location.pathname, search: location.search }, { state: { checkin: state }, replace: !push });

  /** 답을 고르면 지금 칸에도 남긴다 (새로 고침해도 답이 남게) */
  const change = (next: CheckInAnswers) => {
    setAnswers(next);
    write({ flow, at: index, answers: next, from: saved?.from });
  };

  // 결과 화면에서 브라우저 뒤로 → 앞 질문 칸이 아니라 홈으로 (보낸 답을 다시 보내지 않게).
  // 결과가 기록 칸에 한 번 쓰인 뒤(shown)에 그 칸을 떠났을 때만 — 보낸 직후 칸이 바뀌기 전에는 옮기지 않는다
  const shown = useRef(false);
  const onResultEntry = !!saved?.result;
  useEffect(() => {
    if (onResultEntry) shown.current = true;
    else if (result && shown.current) navigate("/", { replace: true });
  }, [result, onResultEntry, navigate]);

  /** 앞으로(다음 · 전부 없었어요) = 기록 새 칸 */
  const go = (i: number, withAnswers = answers) => {
    moved.current = true;
    setError("");
    write({ flow, at: i, answers: withAnswers, from: index }, true);
  };

  /** [이전] = 브라우저 뒤로와 같게: 이 칸이 바로 앞 질문에서 왔으면 기록을 하나 되돌리고, 아니면(건너뛴 뒤) 지금 칸을 앞 질문으로 고친다 */
  const back = () => {
    moved.current = true;
    setError("");
    if (saved?.from === index - 1) navigate(-1);
    else write({ flow, at: index - 1, answers });
  };

  const onNext = async () => {
    if (!ok || busy) return;
    if (!last) return go(index + 1);
    setBusy(true);
    setError("");
    try {
      moved.current = true;
      const r = await submit(answers);
      setResult(r);
      write({ flow, at: index, answers, result: r }); // 새로 고침해도 결과 화면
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
    <QuestionFrame
      className="checkin"
      titleId="checkin-title"
      headingRef={headingRef}
      onPrev={index > 0 ? back : undefined}
      count={`${label} · 질문 ${index + 1} / ${screens.length}`}
      countTestId="checkin-count"
      progress={progress}
      eyebrow={screen.eyebrow}
      title={screen.title}
      lead={screen.lead}
      hint={ok ? null : "답을 골라 주세요"}
      hintId="checkin-hint"
      error={error}
      nextLabel={last ? (facts.kind === "condition" ? "기록하기" : "보내기") : "다음"}
      nextDisabled={!ok || busy}
      onNext={onNext}
    >
      <ScreenBody screen={screen} facts={facts} answers={answers} onChange={change} />
      {noneOffer && (
        <button type="button" className="checkin-none" onClick={() => setConfirmNone(true)}>
          지난 7일, 불편한 곳이 하나도 없었어요
        </button>
      )}
      {confirmNone && (
        <div className="checkin-sheet" role="dialog" aria-modal="true" aria-labelledby="checkin-none-title">
          <div className="checkin-sheet-box">
            <h2 id="checkin-none-title">지난 7일 동안 불편한 곳이 하나도 없었나요?</h2>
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
                go(i < 0 ? screens.length - 1 : i, next);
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
    </QuestionFrame>
  );
}
