// 점검 (티켓 #143): 리포트 불편 0~10 → (놓친 앞 점검도) → 전반 답 → 정한 때에 드셨나 → 안전 확인 → 보낸 뒤.
// 원문 v13.37R: 문항 :60669-60680 · 안전 :60681-60687 · 다 답했나 :60691 · 단계 틀(이전/다음) :47520-47556 · 저절로 넘김 :47676-47692
import { useState, type MouseEvent } from "react";
import { errorMessage } from "../../../api/errors";
import type { CheckInStage, Dosing, OnTime, Overall, ReportDiscomfort, SafetyKey } from "../../../api/stage6";
import type { CheckInAnswer, CheckInContext } from "../../../rules/stage6/checkin";
import { dosingSummary } from "../../../rules/stage6/dosing";
import { AllNoButton, NUM, OnTimePicker, OverallPicker, S6Frame, S6Toast, ScorePicker, StepFoot, StepProgress, StepQuestion, useSteps, useToast, YesNoPicker } from "..";
import { CheckInDone, checkInTitle } from "./CheckInDone";
import "./checkin.css";

/** 이 화면의 글은 원문을 다듬은 것 — 사용자 결정(2026-12-23). 첫 점검(앞서 답한 점검이 없음)은 '지난 점검' 대신 '약을 드신 뒤로'라고 묻는다.
 *  안전 확인 질문 (원문 SAFE :60681). pg는 대상에게만 (설계서 #137) */
const SAFETY: [key: SafetyKey, label: string, note?: string][] = [
  ["new", "새로 생긴 이상 증상이 있었나요?", "두근거림 · 발진 · 심한 속 불편 · 어지러움 등"],
  ["dia", "하루 3번 이상 묽은 변을 본 날이 있었나요?"],
  ["med", "새로 먹기 시작한 약 · 건강기능식품이 있나요?", "감기약 · 진통제 포함"],
  ["pg", "생리 예정일이 지났거나 임신 가능성이 생겼나요?", "'예'라면 바로 복용을 멈춰 주세요. 한약사에게 연락이 가요"],
];

const ON_TIME = "정해진 때에 챙겨 드셨나요?";

/** 답하는 중인 값. 아직 안 고른 칸은 비어 있다 */
export interface CheckInDraft {
  scores: (number | null)[];
  missed: (number | null)[];
  overall: Overall | null;
  onTime: OnTime | null;
  safety: Partial<Record<SafetyKey, boolean>>;
}

export interface CheckInProps extends CheckInContext {
  /** 며칠째 점검인가 */
  day: number;
  stage: CheckInStage;
  discomforts: ReportDiscomfort[];
  /** 한약사가 정한 복용법. 없으면 '정한 때' 줄 없이 묻는다 */
  dosing: Dosing | null;
  /** 임신 가능성을 묻는 손님인가 */
  askPregnancy: boolean;
  /** 답 보내기. 연락 필요는 서버가 정해 돌려준다. 실패하면 던진다 — 답은 그대로 남고 글이 뜬다 */
  onSend: (answer: CheckInAnswer) => Promise<{ contact: boolean }>;
  /** ‹ · 첫 화면의 이전 · 홈으로 */
  onHome: () => void;
  /** 처음부터가 아니라 답하던 데서 열 때 */
  start?: { step: number; draft: Partial<CheckInDraft> };
}

const full = (xs: (number | null)[], n: number): xs is number[] => Array.from({ length: n }, (_, i) => xs[i]).every((x) => x != null);
const put = (xs: (number | null)[], i: number, v: number) => Object.assign([...xs], { [i]: v });

export function CheckIn({ day, stage, discomforts, last, missed, dosing, askPregnancy, onSend, onHome, start }: CheckInProps) {
  const n = discomforts.length;
  const empty = discomforts.map(() => null);
  const { step, go, goSoon, head } = useSteps<HTMLDivElement>(start?.step ?? 0);
  const [draft, setDraft] = useState<CheckInDraft>({ scores: empty, missed: empty, overall: null, onTime: null, safety: {}, ...start?.draft });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ contact: boolean } | null>(null);
  const [error, setError] = useToast();

  const overallAt = missed == null ? n : 2 * n;
  const onTimeAt = overallAt + 1;
  const safetyAt = onTimeAt + 1;
  const safety = SAFETY.filter(([k]) => k !== "pg" || askPregnancy);

  const answered =
    step < n ? draft.scores[step] != null
    : step < overallAt ? draft.missed[step - n] != null
    : step === overallAt ? draft.overall != null
    : step === onTimeAt ? draft.onTime != null
    : safety.every(([k]) => draft.safety[k] != null);

  /** 처음 고르면 0.42초 뒤 저절로 다음. 고친 답과 안전 확인은 넘어가지 않는다. 화살표로 고르는 중에는 click이 없어 넘어가지 않는다 */
  const autoNext = (e: MouseEvent) => {
    if (answered || step >= safetyAt || !(e.target as Element).closest('[role="radio"]')) return;
    goSoon(step + 1);
  };

  const send = async () => {
    const { scores, missed: past, overall, onTime, safety: s } = draft;
    if (sending || !full(scores, n) || overall == null || onTime == null || !safety.every(([k]) => s[k] != null)) return;
    const answer: CheckInAnswer = { kind: "check-in", day, scores, overall, onTime, safety: Object.fromEntries(safety.map(([k]) => [k, s[k]])) };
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
  const since = last ? "지난 점검 뒤로" : "약을 드신 뒤로";
  const i = step < n ? step : step - n;
  const name = `${NUM[i]} ${discomforts[i]?.name}`;
  return (
    <S6Frame
      pad="step"
      title={checkInTitle(day, stage)}
      onBack={onHome}
      foot={<StepFoot onPrev={() => (step === 0 ? onHome() : go(step - 1))} nextLabel={atSafety ? "보내기" : "다음"} ready={answered && !sending} glow={!atSafety && !answered} onNext={atSafety ? send : () => go(step + 1)} />}
    >
      <StepProgress step={step + 1} total={safetyAt + 1} section={step < overallAt ? "상담 때 정한 불편" : step === overallAt ? "전체 느낌" : atSafety ? undefined : "복용"} />
      <div key={step} ref={head} tabIndex={-1} className="s6-checkin-step" onClick={autoNext}>
        {step < n && (
          <>
            <StepQuestion note={`${last?.scores[i] != null ? `${last.day}일째` : "상담 날"}에는 10점 중 ${last?.scores[i] ?? discomforts[i].consult}점이었어요`}>{`${name}, 오늘은 얼마나 불편했나요?`}</StepQuestion>
            <ScorePicker kind="grid" label={name} value={draft.scores[i] ?? null} onChange={(v) => setDraft((d) => ({ ...d, scores: put(d.scores, i, v) }))} />
          </>
        )}
        {step >= n && step < overallAt && (
          <>
            <StepQuestion note={`${missed}일째 점검에 답하지 않으셨어요. 기억나는 만큼만 눌러 주세요`}>{`${name}, ${missed}일째 무렵에는 얼마나 불편했나요?`}</StepQuestion>
            <ScorePicker kind="grid" label={`${name} · ${missed}일째`} value={draft.missed[i] ?? null} onChange={(v) => setDraft((d) => ({ ...d, missed: put(d.missed, i, v) }))} />
          </>
        )}
        {step === overallAt && (
          <>
            <StepQuestion note="한약사가 이 답을 보고 경과를 살펴봐요">{`${since} 전체적으로 어떠세요?`}</StepQuestion>
            <OverallPicker label={`${since} 전체적으로 어떠세요?`} value={draft.overall} onChange={(overall) => setDraft((d) => ({ ...d, overall }))} />
          </>
        )}
        {step === onTimeAt && (
          <>
            <StepQuestion note={dosing && `정한 때 · ${dosingSummary(dosing)}`}>{ON_TIME}</StepQuestion>
            <OnTimePicker label={ON_TIME} value={draft.onTime} onChange={(onTime) => setDraft((d) => ({ ...d, onTime }))} />
          </>
        )}
        {atSafety && (
          <>
            <StepQuestion tone="safety" note={`${since} 해당하는 일이 있으면 '예'를 눌러 주세요`}>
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
