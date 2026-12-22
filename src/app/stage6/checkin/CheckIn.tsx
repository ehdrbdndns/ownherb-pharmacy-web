// 점검 (티켓 #143): 리포트 불편 0~10 → (놓친 앞 점검도) → 전반 답 → 안전 확인 → 보낸 뒤.
// 원문 v13.37R: 문항 :60669-60680 · 안전 :60681-60687 · 다 답했나 :60691 · 단계 틀(이전/다음) :47520-47556 · 저절로 넘김 :47676-47692
import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { CheckInStage } from "../../../api/checkin";
import { errorMessage } from "../../../api/errors";
import type { Overall, ReportDiscomfort, SafetyKey } from "../../../api/stage6";
import type { CheckInAnswer, CheckInContext } from "../../../rules/stage6/checkin";
import { AllNoButton, NUM, OverallPicker, S6Frame, S6Toast, ScorePicker, StepFoot, StepProgress, StepQuestion, YesNoPicker } from "..";
import { CheckInDone, checkInTitle } from "./CheckInDone";
import "./checkin.css";

/** 안전 확인 질문 (원문 SAFE :60681). pg는 대상에게만 (결정 4) */
const SAFETY: [key: SafetyKey, label: string, note?: string][] = [
  ["new", "새로 생긴 이상이 있었나요?", "두근거림 · 발진 · 심한 속 불편 · 어지러움 등"],
  ["dia", "하루 3번 이상 묽은 변을 본 날이 있었나요?"],
  ["med", "새로 먹기 시작한 약 · 건강기능식품이 있나요?", "감기약 · 진통제 포함"],
  ["pg", "생리 예정일이 지났거나 임신 가능성이 생겼나요?", "예이면 바로 복용을 멈추고 한약사에게 연락이 가요"],
];

/** 답하는 중인 값. 아직 안 고른 칸은 비어 있다 */
export interface CheckInDraft {
  scores: (number | null)[];
  missed: (number | null)[];
  overall: Overall | null;
  safety: Partial<Record<SafetyKey, boolean>>;
}

export interface CheckInProps extends CheckInContext {
  /** 며칠째 점검인가 */
  day: number;
  stage: CheckInStage;
  discomforts: ReportDiscomfort[];
  /** 임신 가능성을 묻는 손님인가 */
  askPregnancy: boolean;
  /** 답 보내기. 연락 필요는 서버가 정해 돌려준다. 실패하면 던진다 — 답은 그대로 남고 글이 뜬다 */
  onSend: (answer: CheckInAnswer) => Promise<{ contact: boolean }>;
  /** ‹ · 첫 화면의 이전 · 처음으로 */
  onHome: () => void;
  /** 처음부터가 아니라 답하던 데서 열 때 */
  start?: { step: number; draft: Partial<CheckInDraft> };
}

const full = (xs: (number | null)[], n: number): xs is number[] => Array.from({ length: n }, (_, i) => xs[i]).every((x) => x != null);
const put = (xs: (number | null)[], i: number, v: number) => Object.assign([...xs], { [i]: v });

/** 고르고 저절로 넘어가기까지 (:47690) */
const AUTO_NEXT = 420;
/** 알림이 떠 있는 시간 */
const TOAST = 2200;

export function CheckIn({ day, stage, discomforts, last, missed, askPregnancy, onSend, onHome, start }: CheckInProps) {
  const n = discomforts.length;
  const empty = discomforts.map(() => null);
  const [step, setStep] = useState(start?.step ?? 0);
  const [draft, setDraft] = useState<CheckInDraft>({ scores: empty, missed: empty, overall: null, safety: {}, ...start?.draft });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ contact: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const overallAt = missed == null ? n : 2 * n;
  const safetyAt = overallAt + 1;
  const safety = SAFETY.filter(([k]) => k !== "pg" || askPregnancy);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const body = useRef<HTMLDivElement>(null);
  const go = (to: number) => {
    clearTimeout(timer.current);
    if (to < 0) return onHome();
    setStep(to);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // 화면이 바뀌면 맨 위에서 시작하고, 키보드 · 화면 읽기도 새 질문에서 이어진다
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    body.current?.focus({ preventScroll: true });
    const scroller = body.current?.closest(".s6-body");
    if (scroller) scroller.scrollTop = 0;
  }, [step]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), TOAST);
    return () => clearTimeout(t);
  }, [error]);

  const answered =
    step < n ? draft.scores[step] != null
    : step < overallAt ? draft.missed[step - n] != null
    : step === overallAt ? draft.overall != null
    : safety.every(([k]) => draft.safety[k] != null);

  /** 처음 고르면 0.42초 뒤 저절로 다음. 고친 답과 안전 확인은 넘어가지 않는다. 화살표로 고르는 중에는 click이 없어 넘어가지 않는다 */
  const autoNext = (e: MouseEvent) => {
    if (answered || step >= safetyAt || !(e.target as Element).closest('[role="radio"]')) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStep(step + 1), AUTO_NEXT);
  };

  const send = async () => {
    const { scores, missed: past, overall, safety: s } = draft;
    if (sending || !full(scores, n) || overall == null || !safety.every(([k]) => s[k] != null)) return;
    const answer: CheckInAnswer = { kind: "check-in", day, scores, overall, safety: Object.fromEntries(safety.map(([k]) => [k, s[k]])) };
    if (missed != null) {
      if (!full(past, n)) return;
      answer.missed = { day: missed, scores: past };
    }
    setSending(true);
    try {
      setSent(await onSend(answer));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  if (sent) return <CheckInDone day={day} stage={stage} discomforts={discomforts} scores={draft.scores as number[]} overall={draft.overall!} contact={sent.contact} onHome={onHome} focus />;

  const atSafety = step === safetyAt;
  const i = step < n ? step : step - n;
  const name = `${NUM[i]} ${discomforts[i]?.name}`;
  return (
    <S6Frame
      pad="step"
      title={checkInTitle(day, stage)}
      onBack={onHome}
      foot={<StepFoot onPrev={() => go(step - 1)} nextLabel={atSafety ? "보내기" : "다음"} glow={!atSafety} ready={answered && !sending} onNext={atSafety ? send : () => go(step + 1)} />}
    >
      <StepProgress step={step + 1} total={safetyAt + 1} section={step < overallAt ? "리포트의 불편" : atSafety ? undefined : "전체 느낌"} />
      <div key={step} ref={body} tabIndex={-1} className="s6-checkin-step" onClick={autoNext}>
        {step < n && (
          <>
            <StepQuestion note="상담 때 한약사와 정한 불편이에요 · 오늘 얼마나 불편했는지 0~10으로 눌러 주세요">
              {`${name} · 오늘 얼마나 불편했나요? (${last ? `지난 ${last.day}일째 ${last.scores[i] ?? "—"}` : `상담 날 ${discomforts[i].consult}`} / 10)`}
            </StepQuestion>
            <ScorePicker kind="grid" label={name} value={draft.scores[i] ?? null} onChange={(v) => setDraft((d) => ({ ...d, scores: put(d.scores, i, v) }))} />
          </>
        )}
        {step >= n && step < overallAt && (
          <>
            <StepQuestion note={`${missed}일째 점검에 답하지 않으셨어요 · 그때 기억나는 만큼 눌러 주시면 그 칸이 채워져요`}>{`${name} · ${missed}일째 무렵에는 얼마나 불편했나요?`}</StepQuestion>
            <ScorePicker kind="grid" label={`${name} · ${missed}일째`} value={draft.missed[i] ?? null} onChange={(v) => setDraft((d) => ({ ...d, missed: put(d.missed, i, v) }))} />
          </>
        )}
        {step === overallAt && (
          <>
            <StepQuestion note="고르신 답에 따라 한약사가 경과를 살펴봐요">지난 점검 뒤 전반적으로 어떠세요?</StepQuestion>
            <OverallPicker label="지난 점검 뒤 전반적으로 어떠세요?" value={draft.overall} onChange={(overall) => setDraft((d) => ({ ...d, overall }))} />
          </>
        )}
        {atSafety && (
          <>
            <StepQuestion tone="safety" note="지난 점검 뒤로 해당되는 게 있으면 '예'를 눌러 주세요">
              안전 확인
            </StepQuestion>
            <AllNoButton pressed={safety.every(([k]) => draft.safety[k] === false)} onClick={() => setDraft((d) => ({ ...d, safety: Object.fromEntries(safety.map(([k]) => [k, false])) }))} />
            {safety.map(([k, label, note]) => (
              <YesNoPicker key={k} label={label} note={note} value={draft.safety[k] ?? null} onChange={(v) => setDraft((d) => ({ ...d, safety: { ...d.safety, [k]: v } }))} />
            ))}
          </>
        )}
      </div>
      {error && <S6Toast>{error}</S6Toast>}
    </S6Frame>
  );
}
