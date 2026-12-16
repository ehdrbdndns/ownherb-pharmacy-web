// 점검 · 지금 컨디션 화면 본문 — 한 화면 한 문항. 틀(제목 · 진행 · 이전 / 다음)은 CheckInFlow가 그린다.
// 고름은 ✓ + aria-pressed (#104 Chip — 색만으로 전하지 않음). 상담 전 체크 화면과 같은 칸(check.css)을 쓴다.
import { useId } from "react";
import type { CheckInAnswers, CoreAnswer } from "../../api/types";
import {
  EASE_OPTIONS,
  OVERALL_OPTIONS,
  PRI_SCALE,
  TAKE_OPTIONS,
  TASTE_OPTIONS,
  W01_DAYS_OPTIONS,
  daysChoices,
  daysQuestion,
  type CheckInFacts,
  type CheckInScreen,
} from "../../rules/course/checkin";
import { SAFETY, SAFETY_ORDER, safetyOf } from "../../rules/course/safety";
import { CORE_BY_ID } from "../../rules/check/core";
import { Chip } from "../../ui";
import { SafetySignal } from "./signals";

export interface ScreenProps {
  screen: CheckInScreen;
  facts: CheckInFacts;
  answers: CheckInAnswers;
  onChange: (next: CheckInAnswers) => void;
}

/** 보기 가운데 하나 (줄 단추) */
function Rows({ legend, options, value, onPick, hidden = true }: { legend: string; options: [number, string][]; value?: number; onPick: (v: number) => void; hidden?: boolean }) {
  return (
    <fieldset className="check-q">
      <legend className={hidden ? "ui-visually-hidden" : "check-q-legend"}>{legend}</legend>
      <div className="check-rows">
        {options.map(([option, text]) => (
          <Chip key={option} selected={value === option} onChange={() => onPick(option)} className="check-choice">
            {text}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

/** 숫자 눈금 (1~10 또는 0~10). 끝 글은 눈금 아래 */
function Scale({ legend, from, value, onPick, ends }: { legend: string; from: 0 | 1; value?: number; onPick: (v: number) => void; ends: string[] }) {
  const id = useId();
  const nums = Array.from({ length: 11 - from }, (_, i) => i + from);
  return (
    <fieldset className="check-q" aria-describedby={id}>
      <legend className="check-q-legend">{legend}</legend>
      <div className={from === 0 ? "check-scale checkin-scale11" : "check-scale"}>
        {nums.map((n) => (
          <Chip key={n} selected={value === n} onChange={() => onPick(n)}>
            {n}
          </Chip>
        ))}
      </div>
      <p id={id} className="check-q-ends">
        {ends.map((e) => (
          <span key={e}>{e}</span>
        ))}
      </p>
    </fieldset>
  );
}

const indexed = (labels: string[]): [number, string][] => labels.map((label, i) => [i, label]);
const YES_NO: [number, string][] = [
  [0, "아니요"],
  [1, "예"],
];

function CoreScreen({ screen, facts, answers, onChange }: ScreenProps) {
  const c = CORE_BY_ID[screen.arg!];
  const v = answers.core[c.id] ?? {};
  const set = (next: CoreAnswer) => onChange({ ...answers, core: { ...answers.core, [c.id]: next } });
  if (c.dirOptions) return <Rows legend={c.name} options={indexed(c.dirOptions)} value={v.direction} onPick={(direction) => set({ direction })} />;
  return (
    <div className="check-body">
      <Rows
        legend={c.fem ? "지난 생리 기간 중 며칠이었나요?" : daysQuestion(facts)}
        hidden={false}
        options={c.fem ? indexed(W01_DAYS_OPTIONS) : daysChoices(facts)}
        value={v.days}
        onPick={(days) => set(days === 0 ? { days } : { days, intensity: v.intensity })}
      />
      {v.days != null && v.days > 0 && <Scale legend="있었던 날, 얼마나 불편했나요?" from={1} value={v.intensity} onPick={(intensity) => set({ days: v.days, intensity })} ends={["1 가벼움", "10 견디기 힘듦"]} />}
    </div>
  );
}

/** 새 증상 고르기 — 단계별 묶음(아이콘 + 단계 글). 고르는 즉시 가장 급한 단계 안내가 뜬다 */
function SidePick({ answers, onChange }: ScreenProps) {
  const level = safetyOf({ side: answers.side });
  const flip = (s: string) => onChange({ ...answers, side: answers.side.includes(s) ? answers.side.filter((x) => x !== s) : [...answers.side, s] });
  return (
    <div className="check-body">
      {level && <SafetySignal level={level} />}
      {SAFETY_ORDER.map((l) => (
        <fieldset key={l} className="check-q checkin-tier" data-level={l}>
          <legend className="check-q-legend">
            <span className="checkin-tier-mark" aria-hidden="true">
              {l === "119" ? "!!" : l === "today" ? "!" : "i"}
            </span>
            {SAFETY[l].title}
          </legend>
          <div className="check-chips">
            {SAFETY[l].symptoms.map((s) => (
              <Chip key={s} selected={answers.side.includes(s)} onChange={() => flip(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

const yn = (b: boolean | undefined) => (b == null ? undefined : b ? 1 : 0);

export function ScreenBody(props: ScreenProps) {
  const { screen, answers, onChange } = props;
  switch (screen.step) {
    case "take":
      return <Rows legend={screen.title} options={indexed(TAKE_OPTIONS)} value={answers.take} onPick={(take) => onChange({ ...answers, take })} />;
    case "side":
      return (
        <Rows
          legend={screen.title}
          options={[
            [0, "없어요"],
            [1, "있어요"],
          ]}
          value={yn(answers.sideAny)}
          onPick={(v) => onChange({ ...answers, sideAny: v === 1, side: v === 1 ? answers.side : [] })}
        />
      );
    case "side-pick":
      return <SidePick {...props} />;
    case "core":
      return <CoreScreen key={screen.id} {...props} />;
    case "priority":
      return (
        <div className="check-body">
          <p className="checkin-scale-key" data-testid="priority-scale-key">
            {PRI_SCALE.min} · {PRI_SCALE.low} ~ {PRI_SCALE.max}
          </p>
          <Scale legend="0~10 가운데 골라 주세요" from={0} value={answers.priority} onPick={(priority) => onChange({ ...answers, priority })} ends={[PRI_SCALE.min, PRI_SCALE.max]} />
        </div>
      );
    case "overall":
      return <Rows legend={screen.title} options={indexed(OVERALL_OPTIONS)} value={answers.overall} onPick={(overall) => onChange({ ...answers, overall })} />;
    case "star":
      return (
        <Rows
          legend={screen.title}
          options={[1, 2, 3, 4, 5].map((n) => [n, `${"★".repeat(n)} 별 ${n}개`] as [number, string])}
          value={answers.star}
          onPick={(star) => onChange({ ...answers, star })}
        />
      );
    case "loose":
    case "newMed":
    case "pregnant":
    case "surgery": {
      const key = screen.step;
      const warn = (key === "loose" || key === "pregnant") && answers[key];
      return (
        <div className="check-body">
          <Rows legend={screen.title} options={YES_NO} value={yn(answers[key])} onPick={(v) => onChange({ ...answers, [key]: v === 1 })} />
          {warn && <SafetySignal level="today" />}
        </div>
      );
    }
    case "taste":
      return <Rows legend={screen.title} options={indexed(TASTE_OPTIONS)} value={answers.taste} onPick={(taste) => onChange({ ...answers, taste })} />;
    case "ease":
      return <Rows legend={screen.title} options={indexed(EASE_OPTIONS)} value={answers.ease} onPick={(ease) => onChange({ ...answers, ease })} />;
  }
}
