// 6단계 고르기 부품 (티켓 #138): 0~10 점수 · 전반 답 · 아니요/예 · 모두 아니요. 모양 값은 pickers.css.
// 원문은 하나씩 누르는 단추다. 모양은 그대로 두고 키보드만 더한다: Tab 한 번에 들어가 화살표 · Home · End로 고른다 (라디오 묶음).
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import type { OnTime, Overall } from "../../api/stage6";
import { NUM, OVERALL_LABEL } from "./parts";
import "./tokens.css";
import "./base.css";
import "./pickers.css";

interface Opt<T> {
  value: T;
  label: string;
  tone?: string;
}

function Choices<T>({ options, value, onChange, label, className }: { options: Opt<T>[]; value: T | null; onChange: (v: T) => void; label: string; className: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = options.findIndex((o) => o.value === value);
  const move = (e: KeyboardEvent, i: number) => {
    const last = options.length - 1;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last }[e.key];
    if (to == null) return;
    e.preventDefault();
    const j = Math.max(0, Math.min(last, to));
    refs.current[j]?.focus();
    if (j !== at) onChange(options[j].value);
  };
  return (
    <div role="radiogroup" aria-label={label} className={className}>
      {options.map((o, i) => (
        <button
          key={o.label}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === at}
          tabIndex={i === Math.max(0, at) ? 0 : -1}
          data-tone={o.tone}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => move(e, i)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const SCORES: Opt<number>[] = Array.from({ length: 11 }, (_, v) => ({ value: v, label: String(v) }));

/** 0~10 점수. grid = 점검(여섯 칸씩 두 줄 + 아래 '0 없음 · 5 중간 · 10 견디기 힘듦') · row = 지금 컨디션(열한 칸 한 줄). label = 무엇의 점수인지 (화면 읽기용) */
export const ScorePicker = ({ kind, label, value, onChange }: { kind: "grid" | "row"; label: string; value: number | null; onChange: (v: number) => void }) => (
  <>
    <Choices options={SCORES} value={value} onChange={onChange} label={label} className={`s6-score s6-score--${kind}`} />
    {kind === "grid" && (
      <div className="s6-score-ends" aria-hidden="true">
        <span>0 없음</span>
        <span>5 중간</span>
        <span>10 견디기 힘듦</span>
      </div>
    )}
  </>
);

/** 지금 컨디션의 불편 한 줄: ① 이름 · 상담 날 점수 · 0~10 한 줄 (원문 .h31-lq). index = 0부터 */
export const ConditionScore = ({ index, name, consult, value, onChange }: { index: number; name: string; consult: number; value: number | null; onChange: (v: number) => void }) => (
  <div className="s6-cond">
    <div className="s6-cond-head">
      <em>{NUM[index]}</em>
      <b>{name}</b>
      <small>상담 날 {consult}</small>
    </div>
    <ScorePicker kind="row" label={`${NUM[index]} ${name}`} value={value} onChange={onChange} />
  </div>
);

const OVERALLS: Opt<Overall>[] = (["better", "same", "worse"] as const).map((v) => ({ value: v, label: OVERALL_LABEL[v], tone: v }));

/** 전반 답 셋 가운데 하나 (원문 .rp29o) */
export const OverallPicker = ({ label, value, onChange }: { label: string; value: Overall | null; onChange: (v: Overall) => void }) => <Choices options={OVERALLS} value={value} onChange={onChange} label={label} className="s6-overall" />;

const ON_TIMES: Opt<OnTime>[] = [
  { value: "mostly", label: "대체로 그랬어요", tone: "better" },
  { value: "sometimes-off", label: "가끔 달랐어요", tone: "same" },
  { value: "often-off", label: "자주 달랐어요", tone: "worse" },
];

/** 정한 때 답 셋 가운데 하나 — 모양은 전반 답과 같다 (원문 .f35q) */
export const OnTimePicker = ({ label, value, onChange }: { label: string; value: OnTime | null; onChange: (v: OnTime) => void }) => <Choices options={ON_TIMES} value={value} onChange={onChange} label={label} className="s6-overall" />;

const YES_NO: Opt<boolean>[] = [
  { value: false, label: "아니요", tone: "no" },
  { value: true, label: "예", tone: "yes" },
];

/** 안전 확인 한 줄: 질문 · 설명 · 아니요/예 (원문 .rp29-sr). 임신 가능성 질문도 이 모양 그대로 (설계서 #137: 대상에게 묻는다) */
export const YesNoPicker = ({ label, note, value, onChange }: { label: string; note?: ReactNode; value: boolean | null; onChange: (v: boolean) => void }) => (
  <div className="s6-yn">
    <span>
      <b>{label}</b>
      {note && <small>{note}</small>}
    </span>
    <Choices options={YES_NO} value={value} onChange={onChange} label={label} className="s6-yn-btns" />
  </div>
);

/** '모두 아니요' (원문 .rp29-all) — 누르면 화면이 안전 확인을 모두 아니요로 채운다 */
export const AllNoButton = ({ pressed, onClick }: { pressed: boolean; onClick: () => void }) => (
  <button type="button" className="s6-allno" aria-pressed={pressed} onClick={onClick}>
    모두 아니요
  </button>
);
