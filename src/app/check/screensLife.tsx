// 상담 전 체크 화면 본문 — 하루 시계 · 생활 4화면 · 건강 · 질병 · 안전 7문항 · 부위 화면의 위험 신호 / 직접 쓰기 (티켓 #110).
// 틀(제목 · 진행 · 이전 / 다음)은 CheckPage가 그린다. 어떤 문항이 보이는지는 규칙 모듈(rules/check/life.ts)이 정한다.
// 근거(N:): 하루 시계 N:1805 · N:36028 · 생활 4화면 N:35859 · 해당 없으면 한 번에 N:59725 · 안전 N:14267 · 위험 신호 N:22182 · 직접 쓰기 N:22183.
import { useCallback, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Button, Chip, Sheet, TextField } from "../../ui";
import { setEtc } from "../../rules/check/body";
import {
  ANS3,
  DIET_USE,
  DX,
  HOURS,
  SAFETY,
  SAFE_DETAIL,
  THY,
  cafText,
  clearBrush,
  clockCounts,
  clockSource,
  clockView,
  fillNone,
  isDetailKey,
  lifeFold,
  lifeLeft,
  lifeOpt,
  lifeRows,
  lifeVal,
  openLife,
  paintHour,
  setHour,
  setSleep,
  sleepRange,
  safetyFold,
  safetyList,
  safetyText,
  safetyVal,
  setAllNo,
  setDietLast,
  setDietUse,
  setDx,
  setLife,
  setSafety,
  setThy,
  toggleDetail,
  type Brush,
  type DetailKey,
  type LifeCtx,
  type LifeQ,
  type LifeScreenKey,
  SLEEP_HOURS,
  setSleepHour,
  sleepHour,
} from "../../rules/check/life";
import { labelLen, type ScreenProps } from "./screens";

const ctxOf = ({ facts, answers }: Pick<ScreenProps, "facts" | "answers">): LifeCtx => ({ answers, age: facts.age, sex: facts.sex, target: facts.target });

// ═════════ 하루 시계 ═════════
// 질문 4개로 나눔 — 화면마다 하나만 칠한다 (붓 고르기 없음 · 사용자 결정 2026-12-21). 원은 앞에서 답한 것까지 쌓아 보여 주고, 지금 묻는 것만 진하게.
const KIND_NAME = { slp: "잠", meal: "식사", caf: "커피 · 차" } as const;
const RING_LABELS = [0, 3, 6, 9, 12, 15, 18, 21];
const R_IN = 50;
const R_OUT = 92;

const arcPath = (h: number, r1: number, r2: number) => {
  const a0 = (h / 24) * 2 * Math.PI - Math.PI / 2;
  const a1 = ((h + 1) / 24) * 2 * Math.PI - Math.PI / 2;
  const P = (r: number, a: number) => `${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`;
  return `M${P(r2, a0)} A${r2} ${r2} 0 0 1 ${P(r2, a1)} L${P(r1, a1)} A${r1} ${r1} 0 0 0 ${P(r1, a0)} Z`;
};

/** 원 위 한 점 → 몇 시 칸 (가운데에서 본 각도, 12시 방향이 0시) */
function hourAt(svg: SVGSVGElement, x: number, y: number): number | null {
  const r = svg.getBoundingClientRect();
  if (!r.width) return null;
  // viewBox -18 -18 236 236 · 가운데 (100, 100)
  const cx = r.left + (r.width * 118) / 236;
  const cy = r.top + (r.height * 118) / 236;
  const a = (Math.atan2(y - cy, x - cx) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
  return Math.floor((a / (2 * Math.PI)) * 24) % 24;
}

/** 원을 끄는 손길: 누른 칸 → 지나간 칸들 → 뗌. 움직이지 않고 떼면 누르기 (원문 끌기 :36027 · 누르기 data-ck :36034) */
export interface RingStroke {
  down: (h: number) => void;
  move: (h: number) => void;
  /** moved = 끌었음. false면 그냥 누른 것 */
  up: (moved: boolean, h: number) => void;
}

/** 24시간 원 — 칸마다 누르는 단추이자 끌어서 칠하는 판 (키보드는 칸마다 Enter · Space) */
function ClockRing({ v, brush, center, onTap, stroke }: { v: { h: Record<string, string>; bad: number[] }; brush: Brush; center: [string, string?]; onTap: (h: number) => void; stroke: RingStroke }) {
  const drag = useRef<{ h0: number; last: number; moved: boolean } | null>(null);
  const swallow = useRef(false); // 손길로 이미 처리한 뒤 따라오는 click은 무시
  const seg = (e: ReactPointerEvent) => {
    const d = (e.target as Element).getAttribute?.("data-h");
    return d == null ? null : Number(d);
  };
  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const h = seg(e);
    if (h == null) return;
    drag.current = { h0: h, last: h, moved: false };
    swallow.current = true;
    stroke.down(h);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const h = hourAt(e.currentTarget, e.clientX, e.clientY);
    if (h == null || h === d.last) return;
    if (!d.moved) e.currentTarget.setPointerCapture?.(e.pointerId);
    d.last = h;
    d.moved = true;
    stroke.move(h);
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d) stroke.up(d.moved, d.h0);
  };
  return (
    <svg className="check-ring" viewBox="-18 -18 236 236" role="group" aria-label="하루 시계" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      {HOURS.map((h) => {
        const kind = v.h[String(h)] as keyof typeof KIND_NAME | undefined;
        const bad = v.bad.includes(h);
        // 지금 묻는 것만 진하게 (불편한 때 화면은 바깥 띠가 주인공이라 안쪽은 옅게)
        const dim = kind && (brush === "bad" || kind !== brush);
        const label = `${h}시 · ${kind ? KIND_NAME[kind] : "비어 있음"}${bad ? " · 불편이 심한 때" : ""}`;
        return (
          <path
            key={h}
            d={arcPath(h, R_IN, R_OUT)}
            data-h={h}
            className={["check-ring-seg", `check-ring-seg--${kind ?? "none"}`, dim && "is-dim"].filter(Boolean).join(" ")}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={brush === "bad" ? bad : kind === brush}
            onClick={() => {
              if (swallow.current) {
                swallow.current = false;
                return;
              }
              onTap(h);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onTap(h);
              }
            }}
          />
        );
      })}
      {HOURS.map((h) => (
        <path key={`b${h}`} d={arcPath(h, R_OUT + 3, R_OUT + 9)} data-h={h} className={v.bad.includes(h) ? "check-ring-bad check-ring-bad--on" : "check-ring-bad"} aria-hidden="true" />
      ))}
      {RING_LABELS.map((h) => {
        const a = (h / 24) * 2 * Math.PI - Math.PI / 2;
        return (
          <text key={h} className="check-ring-label" x={100 + 110 * Math.cos(a)} y={100 + 110 * Math.sin(a) + 5} textAnchor="middle" aria-hidden="true">
            {h}
          </text>
        );
      })}
      <text className="check-ring-mid" x="100" y={center[1] ? 98 : 106} textAnchor="middle" aria-hidden="true">
        {center[0]}
      </text>
      {center[1] && (
        <text className="check-ring-mid-sub" x="100" y="120" textAnchor="middle" aria-hidden="true">
          {center[1]}
        </text>
      )}
    </svg>
  );
}

const hourList = (hs: number[]) => hs.map((h) => `${h}시`).join(" · ");

export function ClockScreen({ screen, answers, onChange }: ScreenProps) {
  const brush = (screen.arg ?? "slp") as Brush;
  const v = clockView(answers);
  const n = clockCounts(v);
  const hoursOf = (b: Brush) => (b === "bad" ? v.bad : HOURS.filter((h) => v.h[String(h)] === b));
  if (brush === "slp") return <SleepClock answers={answers} onChange={onChange} />;
  const name = brush === "bad" ? "불편이 심한 때" : KIND_NAME[brush];
  const hs = hoursOf(brush);
  const count = brush === "bad" ? `${n.bad}칸` : `${n[brush]}번`;
  const none = brush === "caf" ? "안 마셔요" : brush === "bad" ? "없어요" : null;
  const stroke = useBrushStroke(answers, onChange, brush);
  return (
    <div className="check-body check-clock">
      <ClockRing v={v} brush={brush} center={[`${brush === "caf" ? "커피 · 차" : brush === "bad" ? "불편한 때" : name} ${count}`]} onTap={(h) => onChange(paintHour(answers, brush, h))} stroke={stroke} />
      <p className="check-note" aria-live="polite">
        {hs.length ? `${name}: ${hourList(hs)}` : `아직 고른 시각이 없어요`}
      </p>
      {none && (
        <div className="check-clock-actions">
          <Chip selected={!!answers.clock && hs.length === 0} onChange={() => onChange(clearBrush(answers, brush))}>
            {none}
          </Chip>
        </div>
      )}
    </div>
  );
}

/** 원 칸 누르기 · 끌기로 한 종류를 켜고 끈다 — 끌 때는 누른 첫 칸이 켜져 있었으면 지나가는 칸을 끄고, 아니면 켠다.
 *  빠르게 끌어도 답이 밀리지 않게 마지막 답을 들고 간다 */
function useBrushStroke(answers: ScreenProps["answers"], onChange: ScreenProps["onChange"], brush: Brush): RingStroke {
  const cur = useRef(answers);
  cur.current = answers;
  const paint = useRef(true);
  const put = (h: number) => {
    cur.current = setHour(cur.current, brush, h, paint.current);
    onChange(cur.current);
  };
  return {
    down: (h) => {
      const v = clockView(cur.current);
      paint.current = !(brush === "bad" ? v.bad.includes(h) : v.h[String(h)] === brush);
      put(h);
    },
    move: put,
    up: () => {},
  };
}

/** 잠 — 원을 누르거나 끌어 칠하고(중간에 깬 시각은 눌러 비움), 아래 두 칸으로 잠드는 · 일어나는 시각을 한 번에 정한다 (같은 값 · 미리 칠한 값 없음, 사용자 결정 2026-12-21) */
function SleepClock({ answers, onChange }: Pick<ScreenProps, "answers" | "onChange">) {
  const v = clockView(answers);
  const r = sleepRange(v.h, v.under);
  // 두 칸 가운데 하나만 고른 동안은 이 화면에만 들고 있는다
  const [half, setHalf] = useState<{ from: number | null; to: number | null }>({ from: null, to: null });
  const from = r?.from ?? half.from;
  const to = r?.to ?? half.to;
  const pick = (f: number | null, t: number | null) => {
    if (f != null && t != null) {
      setHalf({ from: null, to: null });
      onChange(setSleep(answers, f, t));
    } else setHalf({ from: f, to: t });
  };
  const stroke = useBrushStroke(answers, onChange, "slp");
  const line = !r
    ? "잠든 때부터 일어난 때까지 원을 끌거나, 아래에서 골라 주세요"
    : `${r.from}시에 자서 ${r.to}시에 일어나요 · 잠 ${r.n}시간${r.wakes ? ` · 중간에 깸 ${r.wakes}번` : ""}`;
  const field = (label: string, val: number | null, set: (h: number) => void) => (
    <label className="ui-field">
      <span className="ui-field-label">{label}</span>
      <select className="ui-field-input" value={val ?? ""} onChange={(e) => set(Number(e.target.value))}>
        <option value="" disabled>
          고르기
        </option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}시
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="check-body check-clock">
      <ClockRing
        v={v}
        brush="slp"
        center={r ? [`잠 ${r.n}시간`, r.wakes ? `중간에 깸 ${r.wakes}번` : `${r.from}시 ~ ${r.to}시`] : ["잠"]}
        onTap={(h) => onChange(paintHour(answers, "slp", h))}
        stroke={stroke}
      />
      {/* 원 가운데 · 아래 두 칸과 같은 말이라 화면에는 안 보이고 읽는 프로그램에만 (사용자 결정 2026-12-21) */}
      <p className="ui-visually-hidden" aria-live="polite">
        {line}
      </p>
      <div className="check-clock-sleep">
        {field("잠드는 시각", from, (h) => pick(h, to))}
        {field("일어나는 시각", to, (h) => pick(from, h))}
      </div>
    </div>
  );
}

// ═════════ 생활 4화면 ═════════
// 보기 그림 — 원문 그림 부품 그대로 (BOWL · CUP · LV :35910-35921). 그림은 보조라 읽는 프로그램에는 숨기고 글자와 같이 둔다 (사용자 결정 2026-12-21)
const FigSvg = ({ w, children }: { w: number; children: React.ReactNode }) => (
  <svg className="check-opt-fig" width={w} height={36} viewBox={`0 0 ${w} 36`} aria-hidden="true" focusable="false">
    {children}
  </svg>
);
const BOWL_LID = ["M12 17c6-3 26-3 32 0z", "M10 17c2-9 34-9 36 0z", "M8 17c0-15 40-15 40 0z"];
const bowl = (i: number) => (
  <FigSvg w={56}>
    <path className="check-opt-fig-fill" d={BOWL_LID[i]} />
    <path className="check-opt-fig-line" d="M6 17h44c0 10-8 17-22 17S6 27 6 17z" />
  </FigSvg>
);
const cup = (i: number) => (
  <FigSvg w={40}>
    <path className="check-opt-fig-water" d="M9 14h22l-2.4 20H11.4z" fillOpacity={[0.15, 0.45, 0.8][i]} />
    <path className="check-opt-fig-line check-opt-fig-nofill" d="M7 4h26l-3 30H10z" />
  </FigSvg>
);
/** 세 칸 막대 — n칸을 채움 (운동 · 스트레스) */
const level = (n: number) => (
  <svg className="check-lv" width={24} height={18} viewBox="0 0 24 18" aria-hidden="true" focusable="false">
    {[[1, 10, 6], [9, 6, 10], [17, 2, 14]].map(([x, y, h], i) => (
      <rect key={i} x={x} y={y} width={6} height={h} rx={1.5} className={i < n ? "is-on" : undefined} />
    ))}
  </svg>
);
const OPT_FIG: Record<string, { kind: "fig" | "lv"; draw: (i: number) => React.ReactNode }> = {
  mealAmt: { kind: "fig", draw: bowl },
  con3: { kind: "fig", draw: cup },
  ex: { kind: "lv", draw: (i) => level(i + 1) },
  stress5: { kind: "lv", draw: (i) => level(i + 1) },
  alc: { kind: "lv", draw: (i) => level(i + 1) },
  caf: { kind: "lv", draw: (i) => level(i + 1) },
};
const labelsOf = (q: LifeQ, v: number | number[]) => (Array.isArray(v) ? v : [v]).map((x) => lifeOpt(q.k, x)).join(" · ");

function LifeRow({ q, c, onChange }: { q: LifeQ; c: LifeCtx; onChange: (a: ScreenProps["answers"]) => void }) {
  const title = q.k === "caf" ? cafText(c.age) : q.t;
  const fold = lifeFold(c, q.k);
  if (fold)
    return (
      <div className="check-q check-fold">
        <p className="check-q-legend">{title}</p>
        <p className="check-fold-text">
          <b>앞에서 답함</b> · {fold.src} → <b>{labelsOf(q, fold.v)}</b>
        </p>
        <button type="button" className="ui-btn ui-btn--quiet" aria-label={`${title} 고치기`} onClick={() => onChange(openLife(c.answers, q.k))}>
          고치기
        </button>
      </div>
    );
  const val = lifeVal(c, q.k);
  const on = (v: number) => (Array.isArray(val) ? val.includes(v) : val === v);
  const fig = OPT_FIG[q.k];
  return (
    <fieldset className="check-q">
      <legend className="check-q-legend">
        {title}
        {q.multi && <span className="check-q-multi"> · 여러 개</span>}
        {clockSource(c, q.k) && <span className="check-sl-src">하루 시계에서 가져왔어요</span>}
      </legend>
      <div className={`check-chips check-chips--${fig ? "fig" : q.o.some(([, t]) => labelLen(t) > 6) ? "c2" : "c3"}`}>
        {q.o.map(([v, t], i) => (
          <Chip key={v} selected={on(v)} className={fig ? `check-chip-${fig.kind}` : undefined} onChange={() => onChange(setLife(c.answers, q.k, v, c))}>
            {fig?.draw(i)}
            {t}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

/** 수면 시간 막대 — 4~10시간 눈금을 누르거나 끈다. 시계에 칠한 잠이 있으면 그 시간에 미리 놓는다 (원문 sleepBar :36346 · 끌기 :36420) */
function SleepBar({ c, onChange }: { c: LifeCtx; onChange: (a: ScreenProps["answers"]) => void }) {
  const drag = useRef<number | null>(null); // 끄는 중에 마지막으로 놓은 시간
  const moved = useRef(false); // 끌고 난 뒤 따라오는 click은 무시
  const h = sleepHour(c.answers);
  const at = h == null ? null : Math.max(SLEEP_HOURS[0], Math.min(SLEEP_HOURS[6], h));
  const pos = at == null ? undefined : `${((at - 4 + 0.5) / 7) * 100}%`;
  const set = (n: number) => onChange(setSleepHour(c.answers, n));
  const hourOf = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return r.width ? 4 + Math.floor(Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width)) * 7) : null;
  };
  const end = () => {
    drag.current = null;
  };
  return (
    <div className="check-q check-sl" role="group" aria-labelledby="check-sl-name">
      <p className="check-q-legend check-sl-head">
        <span id="check-sl-name">수면 시간</span>
        {clockSource(c, "sleepH5") && <span className="check-sl-src">하루 시계에서 가져왔어요</span>}
        <b className={h == null ? "check-sl-v is-empty" : "check-sl-v"} aria-live="polite">
          {h == null ? (
            "고르기"
          ) : (
            <>
              {h}
              <small>시간</small>
            </>
          )}
        </b>
      </p>
      <div
        className="check-sl-track"
        onPointerDown={(e) => {
          drag.current = hourOf(e);
          moved.current = false;
        }}
        onPointerMove={(e) => {
          const n = drag.current == null ? null : hourOf(e);
          if (n == null || n === drag.current) return;
          if (!moved.current)
            try {
              e.currentTarget.setPointerCapture?.(e.pointerId);
            } catch {
              // 손가락이 이미 떨어졌으면 잡을 것이 없다
            }
          drag.current = n;
          moved.current = true;
          set(n);
        }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <span className="check-sl-rail" />
        {pos && <span className="check-sl-fill" style={{ width: pos }} />}
        {pos && <span className="check-sl-knob" style={{ left: pos }} />}
        {SLEEP_HOURS.map((n) => (
          <button
            key={n}
            type="button"
            className="check-sl-btn"
            aria-pressed={at === n}
            aria-label={`${n}시간`}
            onClick={(e) => {
              if (moved.current && e.detail > 0) {
                moved.current = false;
                return;
              }
              set(n);
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export function LifeScreen({ screen, facts, answers, onChange }: ScreenProps) {
  const key = screen.arg as LifeScreenKey;
  const c = ctxOf({ facts, answers });
  const rows = lifeRows(c, key);
  const left = lifeLeft(c, key);
  return (
    <div className="check-body">
      {key === "c" &&
        (left.length ? (
          <Button variant="secondary" block className="check-hab" onClick={() => onChange(fillNone(c, "c"))}>
            해당 없으면 한 번에 고르기
            <span className="check-hab-sub">술 거의 안 마심 · 담배 아니요 · 커피 안 마심 · 바뀐 것 없음 (아직 안 고른 {left.length}줄만 채워요)</span>
          </Button>
        ) : (
          <p className="check-note check-note--done" aria-live="polite">
            모두 답했어요 · 바꾸려면 아래 줄을 눌러 주세요
          </p>
        ))}
      {rows.map((q) => (q.k === "sleepH5" ? <SleepBar key={q.k} c={c} onChange={onChange} /> : <LifeRow key={q.k} q={q} c={c} onChange={onChange} />))}
    </div>
  );
}

// ═════════ 건강 · 질병 ═════════
/** 창 안의 보기 묶음 하나 (원문 .g6-dr .ksub): 굵은 물음 · 글자 폭만큼의 단추, 고르면 청록 글자와 아래 선 */
function SheetPicks<T extends string | number>({ q, options, on, onPick, tight }: { q: string; options: readonly (readonly [T, string])[]; on: (v: T) => boolean; onPick: (v: T) => void; tight?: boolean }) {
  return (
    <fieldset className={tight ? "check-sub-q check-sub-q--tight" : "check-sub-q"}>
      <legend>{q}</legend>
      <div className="check-sub-opts">
        {options.map(([v, t]) => (
          <button key={v} type="button" className="check-sub-opt" aria-pressed={on(v)} onClick={() => onPick(v)}>
            {t}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const sheetFoot = (close: () => void) => (
  <Button block autoFocus onClick={close}>
    확인
  </Button>
);

export function DxScreen({ answers, onChange }: ScreenProps) {
  const dx = answers.health?.dx ?? [];
  const thy = answers.health?.thy ?? null;
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const pick = (t: string) => {
    onChange(setDx(answers, t));
    if (t === DX[0] && !dx.includes(t)) setOpen(true); // 갑상선 질환을 고르면 종류 창 (원문 ACT.ikDx)
  };
  return (
    <>
      <div className="check-body">
        <fieldset className="check-q">
          <legend className="ui-visually-hidden">진단받은 질환</legend>
          <div className="check-dx-grid">
            {DX.map((t) => {
              const kind = t === DX[0] && dx.includes(t) ? (thy != null ? THY[thy] : "종류 고르기") : null;
              return (
                <Chip key={t} selected={dx.includes(t)} onChange={() => pick(t)} className="check-choice" aria-label={kind ? `${t} · ${kind}` : undefined}>
                  {t}
                  {kind && <span className="check-dx-kind">{kind}</span>}
                </Chip>
              );
            })}
          </div>
        </fieldset>
      </div>
      {open && (
        <Sheet title="갑상선 질환" onClose={close} foot={sheetFoot(close)}>
          <SheetPicks q="갑상선 질환 종류" options={THY.map((t, i) => [i, t] as const)} on={(i) => thy === i} onPick={(i) => onChange(setThy(answers, i))} />
        </Sheet>
      )}
    </>
  );
}

// ═════════ 안전 7문항 ═════════
/** 제목 줄 오른쪽의 동그라미 — 문항마다 하나, 답에 따라 색이 다르다 (원문 .g6-dots) */
export function SafetyDots({ facts, answers }: Pick<ScreenProps, "facts" | "answers">) {
  const c = ctxOf({ facts, answers });
  const vals = safetyList(c).map((q) => ({ k: q.k, v: safetyVal(c, q.k) }));
  return (
    <span className="check-dots" role="img" aria-label={`복용 · 안전 ${vals.length}개 중 ${vals.filter((x) => x.v != null).length}개 답함`}>
      {vals.map((x) => (
        <i key={x.k} className={x.v == null ? undefined : `is-${SEG[x.v]}`} />
      ))}
    </span>
  );
}

/** 아니요 · 예 · 모름의 모양 이름 (ANS3 순서) */
const SEG = ["no", "yes", "unk"];
/** 답한 줄의 안내 (원문 .g6-nt) */
const SEG_NOTE = [null, "상담 때 한약사가 꼭 여쭤봐요", "상담 때 한약사가 확인해요"];

export function SafetyScreen({ facts, answers, onChange }: ScreenProps) {
  const c = ctxOf({ facts, answers });
  const list = safetyList(c);
  const left = list.filter((q) => safetyVal(c, q.k) == null);
  const detail = answers.health?.detail;
  const [open, setOpen] = useState<DetailKey | null>(null);
  const close = useCallback(() => setOpen(null), []);
  // [모두 아니요]로 방금 채운 줄 — 위에서부터 하나씩 나타난다 (원문 g6pop, 줄마다 70ms)
  const [filled, setFilled] = useState<string[]>([]);
  const answer = (k: string, v: number) => {
    setFilled([]);
    onChange(setSafety(answers, k, v));
    if (v === 1 && isDetailKey(k)) setOpen(k); // '예'는 다시 눌러도 창이 열린다 (원문 ACT.ikS3)
  };
  return (
    <>
      <div className="check-body check-safe">
        {left.length > 0 ? (
          // 원문 allBtn :36203 — 하나도 안 답했으면 '아래 n개', 답한 게 있으면 '남은 n개'
          <Button
            variant="secondary"
            block
            className="check-all-no"
            onClick={() => {
              setFilled(left.map((q) => q.k));
              onChange(setAllNo(c));
            }}
          >
            {left.length === list.length ? `아래 ${list.length}개 모두 아니요` : `남은 ${left.length}개 모두 아니요`}
          </Button>
        ) : (
          <p className="check-note check-note--done" aria-live="polite">
            모두 답했어요 · 바꾸려면 줄을 눌러 주세요
          </p>
        )}
        <div className="check-safe-rows">
          {list.map((q) => {
            const val = safetyVal(c, q.k);
            const fold = safetyFold(c, q.k);
            const more = val === 1 && isDetailKey(q.k) ? (detail?.[q.k]?.length ?? 0) : null;
            const note = val == null ? null : SEG_NOTE[val];
            const at = filled.indexOf(q.k);
            return (
              <fieldset key={q.k} className="check-q">
                <legend className="ui-visually-hidden">{safetyText(c, q)}</legend>
                <div className={`check-safe-row${val === 1 ? " is-yes" : ""}${at >= 0 ? " is-filled" : ""}`} style={at >= 0 ? ({ "--safe-at": at } as CSSProperties) : undefined}>
                  <div className="check-safe-q">
                    <span aria-hidden="true">{safetyText(c, q)}</span>
                    {note && <span className={`check-safe-note is-${SEG[val!]}`}>{note}</span>}
                  </div>
                  <div className="check-seg">
                    {ANS3.map((t, v) => (
                      <Chip
                        key={t}
                        selected={val === v}
                        className={`check-seg-${SEG[v]}`}
                        onChange={() => answer(q.k, v)}
                        aria-label={v === 1 && more != null ? `예 · ${more ? `자세히 ${more}개 고름` : "자세히 고르기"}` : undefined}
                      >
                        {t}
                        {v === 1 && more != null && <i className="check-seg-n">{more || "+"}</i>}
                      </Chip>
                    ))}
                  </div>
                  {fold && (
                    <p className="check-fold-text">
                      <b>앞에서 고름</b> · {fold.src} → ‘예’로 채웠어요 · 아니면 고쳐 주세요
                    </p>
                  )}
                </div>
              </fieldset>
            );
          })}
        </div>
      </div>
      {open && (
        <Sheet title={SAFETY.find((q) => q.k === open)!.other} onClose={close} foot={sheetFoot(close)}>
          <SheetPicks q={SAFE_DETAIL[open].q} options={SAFE_DETAIL[open].o.map((t) => [t, t] as const)} on={(t) => !!detail?.[open]?.includes(t)} onPick={(t) => onChange(toggleDetail(answers, open, t))} />
          {open === "diet" && <SheetPicks q="지금도 쓰고 계세요?" options={DIET_USE} on={(v) => detail?.dietUse === v} onPick={(v) => onChange(setDietUse(answers, v))} />}
          {open === "diet" && detail?.dietUse === "stopped" && (
            <SheetPicks tight q="마지막 사용" options={MONTHS} on={(m) => detail.dietLast === m} onPick={(m) => onChange(setDietLast(answers, m))} />
          )}
        </Sheet>
      )}
    </>
  );
}
const MONTHS = Array.from({ length: 12 }, (_, i) => [i + 1, `${i + 1}월`] as const);

// ═════════ 몸 그림 부위 화면 — 그 밖에 · 직접 쓰기 ═════════
export function EtcField({ ri, answers, onChange }: { ri: number; answers: ScreenProps["answers"]; onChange: ScreenProps["onChange"] }) {
  const etc = answers.body.etc?.[String(ri)] ?? "";
  // 직접 쓰기는 접어 둔다 — 눌러야 칸이 열린다 (적은 글이 있으면 열린 채) (사용자 결정 2026-12-21)
  const [etcOpen, setEtcOpen] = useState(etc !== "");
  if (!etcOpen)
    return (
      <button type="button" className="check-row-btn" onClick={() => setEtcOpen(true)}>
        + 목록에 없는 증상 적기
      </button>
    );
  return (
    <TextField
      label="목록에 없는 증상"
      hint="목록에 없는 불편함을 적어 주세요"
      maxLength={200}
      autoFocus={etc === ""}
      value={etc}
      onChange={(e) => onChange(setEtc(answers, ri, e.target.value))}
    />
  );
}
