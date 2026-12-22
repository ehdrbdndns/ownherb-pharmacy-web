// 지금 컨디션 (티켓 #143): 리포트 불편을 한 화면에서 0~10으로 → 기록 뒤. 원문 v13.37R liveHTML :60996-61012, 모양 :61252-61265
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../../../api/errors";
import type { ReportDiscomfort } from "../../../api/stage6";
import type { ConditionAnswer } from "../../../rules/stage6/checkin";
import { ConditionScore, DoneMark, NUM, PillButton, S6Frame, S6Toast, ScoreBar, TabHead } from "..";
import "./condition.css";

export interface ConditionProps {
  discomforts: ReportDiscomfort[];
  /** 기록하기. 실패하면 던진다 — 고른 점수는 그대로 남고 글이 뜬다 */
  onSend: (answer: ConditionAnswer) => Promise<void>;
  onHome: () => void;
  /** 내 경과 보기 */
  onProgress: () => void;
  /** 처음부터 골라 둔 점수 */
  start?: (number | null)[];
}

/** 알림이 떠 있는 시간 */
const TOAST = 2200;

export function Condition({ discomforts, onSend, onHome, onProgress, start }: ConditionProps) {
  const [scores, setScores] = useState(() => discomforts.map((_, i) => start?.[i] ?? null));
  const [state, setState] = useState<"open" | "sending" | "sent">("open");
  const [error, setError] = useState<string | null>(null);
  const full = scores.every((v) => v != null);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), TOAST);
    return () => clearTimeout(t);
  }, [error]);

  const send = async () => {
    if (!full || state !== "open") return;
    setState("sending");
    try {
      await onSend({ kind: "condition", scores });
      setState("sent");
    } catch (e) {
      setError(errorMessage(e));
      setState("open");
    }
  };

  if (state === "sent") return <ConditionDone discomforts={discomforts} scores={scores as number[]} onHome={onHome} onProgress={onProgress} focus />;
  return (
    <S6Frame pad="condition" title="지금 컨디션" onBack={onHome}>
      <TabHead size="small" title="지금 얼마나 불편하세요?" side="0 없음 · 10 견디기 힘듦" />
      {discomforts.map((d, i) => (
        <ConditionScore key={i} index={i} name={d.name} consult={d.consult} value={scores[i]} onChange={(v) => setScores((xs) => xs.map((x, j) => (j === i ? v : x)))} />
      ))}
      <PillButton disabled={!full || state === "sending"} onClick={send}>
        기록하기
      </PillButton>
      {error && <S6Toast>{error}</S6Toast>}
    </S6Frame>
  );
}

export interface ConditionDoneProps extends Pick<ConditionProps, "discomforts" | "onHome" | "onProgress"> {
  scores: number[];
  /** 방금 기록했을 때: 없어진 [기록하기] 대신 결과에서 키보드 · 화면 읽기가 이어진다 */
  focus?: boolean;
}

/** 기록 뒤 (:60998-61000) */
export function ConditionDone({ discomforts, scores, onHome, onProgress, focus }: ConditionDoneProps) {
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) top.current?.focus();
  }, [focus]);
  return (
    <S6Frame pad="condition" title="지금 컨디션" onBack={onHome}>
      <div ref={top} tabIndex={-1} className="s6-condition-done">
        <DoneMark kind="condition" />
        <h1 className="s6-glow">기록했어요</h1>
      </div>
      <ul>
        {discomforts.map((d, i) => (
          <li key={i} className="s6-condition-result">
            <span>
              <em>{NUM[i]}</em>
              {d.name}
            </span>
            <b>{scores[i]}</b>
            <ScoreBar kind="condition-done" value={scores[i]} />
          </li>
        ))}
      </ul>
      {/* 사용자 결정(2026-12-22) 결정 15: 원문의 "내 경과 선 끝에 '오늘'로 붙어요 · "는 뺀다 — 실제로는 붙지 않는다 */}
      <p className="s6-condition-note">한약사도 함께 봐요</p>
      <PillButton onClick={onProgress}>내 경과 보기</PillButton>
      <PillButton quiet onClick={onHome}>
        홈으로
      </PillButton>
    </S6Frame>
  );
}
