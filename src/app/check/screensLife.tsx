// 상담 전 체크 화면 본문 — 하루 시계 · 생활 4화면 · 건강 · 질병 · 안전 7문항 · 부위 화면의 위험 신호 / 직접 쓰기 (티켓 #110).
// 틀(제목 · 진행 · 이전 / 다음)은 CheckPage가 그린다. 어떤 문항이 보이는지는 규칙 모듈(rules/check/life.ts)이 정한다.
// 근거(N:): 하루 시계 N:1805 · N:36028 · 생활 4화면 N:35859 · 해당 없으면 한 번에 N:59725 · 안전 N:14267 · 위험 신호 N:22182 · 직접 쓰기 N:22183.
import { useState } from "react";
import { Button, Chip, Notice, TextField } from "../../ui";
import { SUICIDE_HOTLINE, URGENT_ADVICE, isSelfHarm, setEtc, toggleUrgent, urgentIn } from "../../rules/check/body";
import {
  ANS3,
  BRUSHES,
  DX,
  HOURS,
  SAFE_NOTE,
  THY,
  cafText,
  clearClock,
  clockCounts,
  clockSource,
  clockView,
  confirmUsualClock,
  fillNone,
  lifeFold,
  lifeLeft,
  lifeOpt,
  lifeRows,
  lifeVal,
  openLife,
  paintHour,
  safetyFold,
  safetyList,
  safetyText,
  safetyVal,
  setAllNo,
  setDx,
  setLife,
  setSafety,
  setThy,
  type Brush,
  type LifeCtx,
  type LifeQ,
  type LifeScreenKey,
} from "../../rules/check/life";
import { urgentOf } from "../../rules/check/symptoms";
import type { ScreenProps } from "./screens";

const ctxOf = ({ facts, answers }: Pick<ScreenProps, "facts" | "answers">): LifeCtx => ({ answers, age: facts.age, sex: facts.sex, target: facts.target });

// ═════════ 하루 시계 ═════════
const KIND_NAME = { slp: "잠", meal: "식사", caf: "커피 · 차" } as const;
const KIND_TAG = { slp: "잠", meal: "식사", caf: "커피" } as const;
const PARTS: [string, number][] = [
  ["새벽", 0],
  ["오전", 6],
  ["오후", 12],
  ["저녁", 18],
];

/** 24시간 원 (보기용 · 읽는 프로그램에는 숨김 — 칠하는 것은 아래 시간 단추) */
function ClockRing({ v }: { v: { h: Record<string, string>; bad: number[]; ghost: boolean } }) {
  const arc = (h: number, r1: number, r2: number) => {
    const a0 = (h / 24) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((h + 1) / 24) * 2 * Math.PI - Math.PI / 2;
    const P = (r: number, a: number) => `${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`;
    return `M${P(r2, a0)} A${r2} ${r2} 0 0 1 ${P(r2, a1)} L${P(r1, a1)} A${r1} ${r1} 0 0 0 ${P(r1, a0)} Z`;
  };
  return (
    <svg className={v.ghost ? "check-ring check-ring--ghost" : "check-ring"} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      {HOURS.map((h) => (
        <path key={h} d={arc(h, 54, 84)} className={`check-ring-seg check-ring-seg--${v.h[String(h)] ?? "none"}`} />
      ))}
      {HOURS.map((h) => (
        <path key={`b${h}`} d={arc(h, 88, 96)} className={v.bad.includes(h) ? "check-ring-bad check-ring-bad--on" : "check-ring-bad"} />
      ))}
      {[0, 6, 12, 18].map((h) => {
        const a = (h / 24) * 2 * Math.PI - Math.PI / 2;
        return (
          <text key={h} className="check-ring-label" x={100 + 38 * Math.cos(a)} y={100 + 38 * Math.sin(a) + 4} textAnchor="middle">
            {h}시
          </text>
        );
      })}
    </svg>
  );
}

export function ClockScreen({ facts, answers, onChange }: ScreenProps) {
  const [brush, setBrush] = useState<Brush>("slp");
  const kid = facts.target === "kid";
  const v = clockView(answers, kid);
  const n = clockCounts(v);
  const word = BRUSHES.find((b) => b.k === brush)!;
  return (
    <div className="check-body">
      <fieldset className="check-q">
        <legend className="check-q-legend">칠할 것 고르기</legend>
        <div className="check-chips">
          {BRUSHES.map((b) => (
            <Chip key={b.k} selected={brush === b.k} onChange={() => setBrush(b.k)}>
              {b.t} {n[b.k]}
              {b.unit}
            </Chip>
          ))}
        </div>
      </fieldset>
      <ClockRing v={v} />
      <p className="check-note" aria-live="polite">
        {v.ghost
          ? "옅은 칸은 보통 하루 예시예요 · 누르면 내 하루로 바뀌고, [이대로 맞아요]를 눌러도 저장돼요"
          : `잠 ${n.slp}시간 · 식사 ${n.meal}번 · 커피 · 차 ${n.caf}번 · 불편이 심한 때 ${n.bad}칸`}
      </p>
      {PARTS.map(([name, from]) => (
        <fieldset key={name} className="check-q">
          <legend className="check-clock-part">
            {name} · {from}~{from + 5}시
          </legend>
          <div className="check-hours">
            {HOURS.slice(from, from + 6).map((h) => {
              const kind = v.h[String(h)] as keyof typeof KIND_NAME | undefined;
              const bad = v.bad.includes(h);
              return (
                <button
                  key={h}
                  type="button"
                  className={["check-hour", `check-hour--${kind ?? "none"}`, bad && "check-hour--bad", v.ghost && "check-hour--ghost"].filter(Boolean).join(" ")}
                  aria-label={`${h}시 · ${kind ? KIND_NAME[kind] : "비어 있음"}${bad ? " · 불편이 심한 때" : ""}`}
                  title={`지금 칠하는 것: ${word.t}`}
                  onClick={() => onChange(paintHour(answers, brush, h, kid))}
                >
                  <span className="check-hour-h">{h}시</span>
                  <span className="check-hour-t">
                    {kind ? KIND_TAG[kind] : "·"}
                    {bad ? " !" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="check-clock-actions">
        {v.ghost && (
          <Button variant="secondary" onClick={() => onChange(confirmUsualClock(answers, kid))}>
            이대로 맞아요
          </Button>
        )}
        <Button variant="quiet" onClick={() => onChange(clearClock(answers))}>
          모두 지우기
        </Button>
      </div>
    </div>
  );
}

// ═════════ 생활 4화면 ═════════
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
  return (
    <fieldset className="check-q">
      <legend className="check-q-legend">
        {title}
        {q.multi && <span className="check-q-multi"> · 여러 개</span>}
      </legend>
      <div className="check-chips">
        {q.o.map(([v, t]) => (
          <Chip key={v} selected={on(v)} onChange={() => onChange(setLife(c.answers, q.k, v, c))}>
            {t}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

export function LifeScreen({ screen, facts, answers, onChange, onGo }: ScreenProps & { onGo: (screenId: string) => void }) {
  const key = screen.arg as LifeScreenKey;
  const c = ctxOf({ facts, answers });
  const rows = lifeRows(c, key);
  const left = lifeLeft(c, key);
  const fromClock = [clockSource(c, "sleepH5"), clockSource(c, "caf")]
    .filter((t, i) => t && ((key === "b" && i === 0) || (key === "c" && i === 1)))
    .map((t) => t!.replace(/^하루 시계 /, ""));
  return (
    <div className="check-body">
      {fromClock.length > 0 && (
        <p className="check-clk">
          <span>하루 시계에서 가져왔어요 · {fromClock.join(" · ")}</span>
          <button type="button" className="ui-btn ui-btn--quiet" onClick={() => onGo("clock")}>
            시계 고치기
          </button>
        </p>
      )}
      {key === "c" &&
        (left.length ? (
          <Button variant="secondary" block className="check-hab" onClick={() => onChange(fillNone(c, "c"))}>
            해당 없으면 한 번에 고르기
            <span className="check-hab-sub">술 거의 안 마심 · 담배 아니요 · 커피 안 마심 · 바뀐 것 없음 (아직 안 고른 {left.length}줄만 채워요)</span>
          </Button>
        ) : (
          <p className="check-note" aria-live="polite">
            모두 답했어요 · 바꾸려면 아래 줄을 눌러 주세요
          </p>
        ))}
      {rows.map((q) => (
        <LifeRow key={q.k} q={q} c={c} onChange={onChange} />
      ))}
      {left.length > 0 && (
        <p className="check-note">
          {left.length}개 남았어요 · 비워 두고 넘어가도 돼요 · 상담 때 한약사가 여쭤봐요
        </p>
      )}
    </div>
  );
}

// ═════════ 건강 · 질병 ═════════
export function DxScreen({ answers, onChange }: ScreenProps) {
  const dx = answers.health?.dx ?? [];
  return (
    <div className="check-body">
      <fieldset className="check-q">
        <legend className="ui-visually-hidden">진단받은 질환</legend>
        <div className="check-rows">
          {DX.map((t) => (
            <Chip key={t} selected={dx.includes(t)} onChange={() => onChange(setDx(answers, t))} className="check-choice">
              {t}
            </Chip>
          ))}
        </div>
      </fieldset>
      {dx.includes(DX[0]) && (
        <fieldset className="check-q">
          <legend className="check-q-legend">갑상선 질환 종류</legend>
          <div className="check-chips">
            {THY.map((t, i) => (
              <Chip key={t} selected={answers.health?.thy === i} onChange={() => onChange(setThy(answers, i))}>
                {t}
              </Chip>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

// ═════════ 안전 7문항 ═════════
export function SafetyScreen({ facts, answers, onChange }: ScreenProps) {
  const c = ctxOf({ facts, answers });
  const list = safetyList(c);
  const left = list.filter((q) => safetyVal(c, q.k) == null).length;
  return (
    <div className="check-body">
      {left > 0 ? (
        // 원문 allBtn :36203 — 하나도 안 답했으면 '아래 n개', 답한 게 있으면 '남은 n개'
        <Button variant="secondary" block onClick={() => onChange(setAllNo(c))}>
          {left === list.length ? `아래 ${list.length}개 모두 아니요` : `남은 ${left}개 모두 아니요`}
        </Button>
      ) : (
        <p className="check-note" aria-live="polite">
          모두 답했어요 · 바꾸려면 줄을 눌러 주세요
        </p>
      )}
      {list.map((q) => {
        const val = safetyVal(c, q.k);
        const fold = safetyFold(c, q.k);
        return (
          <fieldset key={q.k} className="check-q">
            <legend className="check-q-legend check-q-legend--text">{safetyText(c, q)}</legend>
            {fold && (
              <p className="check-fold-text">
                <b>앞에서 고름</b> · {fold.src} → ‘예’로 채웠어요 · 아니면 고쳐 주세요
              </p>
            )}
            <div className="check-seg">
              {ANS3.map((t, v) => (
                <Chip key={t} selected={val === v} onChange={() => onChange(setSafety(answers, q.k, v))}>
                  {t}
                </Chip>
              ))}
            </div>
          </fieldset>
        );
      })}
      <p className="check-note">{SAFE_NOTE}</p>
    </div>
  );
}

// ═════════ 몸 그림 부위 화면 — 바로 진료가 먼저인 증상 · 그 밖에 · 직접 쓰기 ═════════
export function UrgentAndEtc({ ri, answers, onChange }: { ri: number; answers: ScreenProps["answers"]; onChange: ScreenProps["onChange"] }) {
  const picked = urgentIn(answers, ri);
  return (
    <>
      <div className="check-urgent">
        <fieldset className="check-q">
          <legend className="check-q-legend check-q-legend--small">바로 진료가 먼저인 증상</legend>
          <div className="check-chips">
            {urgentOf(ri).map((s) => (
              <Chip key={s.id} selected={answers.body.urgent?.includes(s.id) ?? false} onChange={() => onChange(toggleUrgent(answers, s.id))}>
                {s.t}
              </Chip>
            ))}
          </div>
        </fieldset>
      </div>
      {picked.length > 0 && (
        <Notice tone="danger" title="병원 진료가 먼저예요">
          <p>{URGENT_ADVICE}</p>
          {picked.some(isSelfHarm) && <p>{SUICIDE_HOTLINE}</p>}
        </Notice>
      )}
      <TextField
        label="그 밖에 · 직접 쓰기"
        hint="목록에 없는 불편함을 적어 주세요"
        maxLength={200}
        value={answers.body.etc?.[String(ri)] ?? ""}
        onChange={(e) => onChange(setEtc(answers, ri, e.target.value))}
      />
    </>
  );
}
