// 상담 전 체크 화면 본문 — 한 화면 한 질문 (시안 선택 ①-A). 틀(제목 · 진행 · 이전 / 다음)은 CheckPage가 그린다.
// 몸 그림은 시안에 없어서 #104 부품(Chip)으로 만든다: 부위 7개를 큰 줄 단추로, 부위 안 증상은 칩으로. 고름은 ✓ + aria-pressed(색만으로 전하지 않음).
import { useId, type ReactNode } from "react";
import type { CheckAnswers } from "../../api/types";
import { Checkbox, Chip, TextField } from "../../ui";
import { birthMessage, birthState, birthText, sizeError } from "../../rules/check/basic";
import { answerPick, choosePri, setNone, setSex, togglePick, toggleRegion } from "../../rules/check/body";
import { APP_CONS, APP_CONS_RETRACT, APP_CONS_SENS_NOTE, APP_OPT, APP_REQ } from "../../rules/check/consent";
import { bySev, picksIn, type Facts, type Screen } from "../../rules/check/order";
import { A01O, A02O, DAYS, REGIONS, SINCE, SYM_BY_ID, groupsOf, regionOf, topOf } from "../../rules/check/symptoms";
import type { AppConsentInput } from "../../api/types";
import { UrgentAndEtc } from "./screensLife";
import { SUICIDE_HOTLINE, URGENT_ADVICE, isSelfHarm, urgentPicked } from "../../rules/check/body";
import { ANS3, THY, clockCounts, clockView, healthEff, lifeEff, safetyList, type LifeCtx } from "../../rules/check/life";

export interface ScreenProps {
  screen: Screen;
  facts: Facts;
  answers: CheckAnswers;
  onChange: (next: CheckAnswers) => void;
}

/** 큰 줄 단추 하나 (고르기). 제목 + 설명 한 줄 */
export function Choice({ selected, onPick, title, desc, className }: { selected: boolean; onPick: () => void; title: string; desc?: ReactNode; className?: string }) {
  return (
    <Chip selected={selected} onChange={onPick} className={["check-choice", className].filter(Boolean).join(" ")}>
      <span className="check-choice-text">
        <span className="check-choice-title">{title}</span>
        {desc && <span className="check-choice-desc">{desc}</span>}
      </span>
    </Chip>
  );
}

/** 보기 가운데 하나 고르는 질문 (fieldset 이름 = 질문) */
function OneOf({ legend, sub, options, value, onPick, scale }: { legend: string; sub?: string; options: [number, string][]; value?: number; onPick: (v: number) => void; scale?: boolean }) {
  const endsId = useId();
  return (
    <fieldset className="check-q" aria-describedby={scale ? endsId : undefined}>
      <legend className="check-q-legend">{legend}</legend>
      {sub && <p className="check-q-sub">{sub}</p>}
      <div className={scale ? "check-scale" : "check-rows"}>
        {options.map(([v, t]) => (
          <Chip key={v} selected={value === v} onChange={() => onPick(v)} className={scale ? undefined : "check-choice"}>
            {t}
          </Chip>
        ))}
      </div>
      {scale && (
        <p id={endsId} className="check-q-ends">
          <span>1 아주 가벼움</span>
          <span>10 견디기 힘듦</span>
        </p>
      )}
    </fieldset>
  );
}

const indexed = (xs: string[]): [number, string][] => xs.map((t, i) => [i, t]);

export function BirthScreen({ facts, answers, onChange }: ScreenProps) {
  const st = birthState(answers.birth, facts.today);
  return (
    <div className="check-body">
      <TextField
        label="생년월일 8자리"
        hint="예: 19900501"
        inputMode="numeric"
        autoComplete="bday"
        maxLength={8}
        value={answers.birth}
        error={st === "bad" ? "날짜를 다시 확인해 주세요" : undefined}
        onChange={(e) => onChange({ ...answers, birth: e.target.value.replace(/\D/g, "").slice(0, 8) })}
      />
      {st !== "bad" && (
        <p className="check-note" aria-live="polite">
          {birthMessage(answers.birth, facts.today)}
        </p>
      )}
    </div>
  );
}

export function ConsentScreen({ value, onChange }: { value: AppConsentInput; onChange: (v: AppConsentInput) => void }) {
  const allOn = [...APP_REQ.map((k) => value.req[k]), ...APP_OPT.map((k) => value.opt[k])].every(Boolean);
  const setAll = (on: boolean) =>
    onChange({
      req: Object.fromEntries(APP_REQ.map((k) => [k, on])) as AppConsentInput["req"],
      opt: Object.fromEntries(APP_OPT.map((k) => [k, on])) as AppConsentInput["opt"],
    });
  const item = (c: (typeof APP_CONS)[number]) => {
    const on = c.req ? value.req[c.k as keyof AppConsentInput["req"]] : value.opt[c.k as keyof AppConsentInput["opt"]];
    const flip = () =>
      onChange(c.req ? { ...value, req: { ...value.req, [c.k]: !on } } : { ...value, opt: { ...value.opt, [c.k]: !on } });
    return (
      <li key={c.k} className="check-consent-item">
        <Checkbox label={`[${c.req ? "필수" : "선택"}] ${c.t}`} description={c.sub} checked={on} onChange={flip} />
        <ConsentDetail item={c} />
      </li>
    );
  };
  return (
    <div className="check-body">
      <Checkbox label="전체 동의 (선택 포함)" checked={allOn} onChange={() => setAll(!allOn)} />
      <h2 className="check-sub-h">필수</h2>
      <ul className="check-consent">{APP_CONS.filter((c) => c.req).map(item)}</ul>
      <h2 className="check-sub-h">선택</h2>
      <ul className="check-consent">{APP_CONS.filter((c) => !c.req).map(item)}</ul>
      <p className="check-note">{APP_CONS_RETRACT}</p>
    </div>
  );
}

/** 동의 항목 '자세히 보기' — 법정 고지 표 */
export function ConsentDetail({ item }: { item: (typeof APP_CONS)[number] }) {
  return (
    <details className="check-detail">
      <summary>자세히 보기 · {item.t}</summary>
      <dl>
        {item.rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div>
          <dt>동의하지 않으면</dt>
          <dd>{item.no}</dd>
        </div>
        <div>
          <dt>근거</dt>
          <dd>{item.law}</dd>
        </div>
      </dl>
      {item.sens && <p className="check-note">{APP_CONS_SENS_NOTE}</p>}
    </details>
  );
}

export function SexScreen({ answers, onChange }: ScreenProps) {
  return (
    <fieldset className="check-q">
      <legend className="ui-visually-hidden">성별</legend>
      <div className="check-rows">
        {(["여", "남"] as const).map((s) => (
          <Choice key={s} title={s === "여" ? "여자" : "남자"} selected={answers.sex === s} onPick={() => onChange(setSex(answers, s))} />
        ))}
      </div>
    </fieldset>
  );
}

export function SizeScreen({ facts, answers, onChange }: ScreenProps) {
  const num = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 3);
    return d ? Number(d) : null;
  };
  const hErr = sizeError(answers.height, null, facts.age) ?? undefined;
  const wErr = sizeError(null, answers.weight, facts.age) ?? undefined;
  return (
    <div className="check-body check-size">
      <TextField label="키 (cm)" inputMode="numeric" value={answers.height ?? ""} error={hErr} onChange={(e) => onChange({ ...answers, height: num(e.target.value) })} />
      <TextField label="몸무게 (kg)" inputMode="numeric" value={answers.weight ?? ""} error={wErr} onChange={(e) => onChange({ ...answers, weight: num(e.target.value) })} />
    </div>
  );
}

export function StartScreen({ answers, onChange }: ScreenProps) {
  return (
    <fieldset className="check-q">
      <legend className="ui-visually-hidden">무엇부터 이야기할까요?</legend>
      <div className="check-rows">
        <Choice
          title="고민 분야로 시작"
          desc="이너뷰티 · 수면 · 소화처럼 분야를 먼저 고르고, 그 밖에 불편한 곳을 뒤에서 더해요"
          selected={answers.start === "goal"}
          onPick={() => onChange({ ...answers, start: "goal" })}
        />
        <Choice
          title="불편한 곳으로 시작"
          desc="몸에서 불편한 부위부터 골라요. 분야를 몰라도 괜찮아요"
          selected={answers.start === "body"}
          onPick={() => onChange({ ...answers, start: "body" })}
        />
      </div>
    </fieldset>
  );
}

export function BodyScreen({ facts, answers, onChange }: ScreenProps) {
  const noneLabel = facts.branch === "goal" ? "더 이상 불편한 곳이 없어요" : "불편한 곳 없어요";
  const noneHint = facts.branch === "goal" ? "앞에서 답한 것 말고 없다면 이것만 누르고 다음으로" : "아픈 곳이 없다면 이것만 누르고 다음으로";
  const hintId = useId();
  return (
    <div className="check-body">
      <fieldset className="check-q">
        <legend className="check-q-legend">불편한 부위 · 여러 개</legend>
        <div className="check-rows">
          {REGIONS.map((r) => {
            const n = picksIn(answers, r.ri).length;
            return (
              <Choice
                key={r.ri}
                title={r.t}
                desc={n ? `${r.sub} · 고른 증상 ${n}개` : r.sub}
                selected={answers.body.regions.includes(r.ri)}
                onPick={() => onChange(toggleRegion(answers, r.ri))}
              />
            );
          })}
        </div>
      </fieldset>
      <div className="check-none">
        <Chip selected={answers.body.none} onChange={() => onChange(setNone(answers))} className="check-choice check-none-btn" aria-describedby={hintId}>
          {noneLabel}
        </Chip>
        <p id={hintId} className="check-q-sub">
          {noneHint}
        </p>
      </div>
    </div>
  );
}

export function RegionScreen({ screen, facts, answers, onChange }: ScreenProps) {
  const ri = Number(screen.arg);
  const top = topOf(ri, facts.sex).filter(Boolean);
  const topIds = new Set(top.map((s) => s.id));
  const groups = groupsOf(ri, facts.sex)
    .map((g) => ({ ...g, items: g.items.filter((s) => !topIds.has(s.id)) }))
    .filter((g) => g.items.length);
  const chip = (id: string, t: string) => (
    <Chip key={id} selected={!!answers.body.picks[id]} onChange={() => onChange(togglePick(answers, id))}>
      {t}
    </Chip>
  );
  return (
    <div className="check-body">
      <fieldset className="check-q">
        <legend className="check-q-legend">자주 고르는 증상</legend>
        <div className="check-chips">{top.map((s) => chip(s.id, s.t))}</div>
      </fieldset>
      <div className="check-groups">
        <p className="check-q-legend">더 찾아보기</p>
        {groups.map((g) => {
          const n = g.items.filter((s) => answers.body.picks[s.id]).length;
          return (
            <details key={g.g} className="check-group">
              <summary>
                {g.g} · {g.items.length}개{n ? ` · ${n}개 고름` : ""}
              </summary>
              <div className="check-chips">{g.items.map((s) => chip(s.id, s.t))}</div>
            </details>
          );
        })}
      </div>
      <UrgentAndEtc ri={ri} answers={answers} onChange={onChange} />
      <button type="button" className="ui-btn ui-btn--quiet" onClick={() => onChange(toggleRegion(answers, ri))}>
        이 부위 빼기
      </button>
    </div>
  );
}

const QUESTIONS: Record<string, { legend: string; sub?: string; key: "since" | "days" | "sev" | "dir" | "shape"; options: [number, string][]; scale?: boolean }> = {
  since: { legend: "언제부터 그랬나요?", key: "since", options: indexed(SINCE) },
  days: { legend: "지난 7일 가운데 며칠 그랬나요?", sub: "대략이면 돼요", key: "days", options: DAYS },
  sev: {
    legend: "있었던 날, 얼마나 불편했나요?",
    key: "sev",
    options: Array.from({ length: 10 }, (_, i) => [i + 1, String(i + 1)] as [number, string]),
    scale: true,
  },
  dir: { legend: "어느 쪽인가요?", key: "dir", options: indexed(A01O) },
  shape: { legend: "대변 모양은 주로 어떤가요?", key: "shape", options: indexed(A02O) },
};

export const isSymptomStep = (step: string) => step in QUESTIONS;

export function SymptomScreen({ screen, answers, onChange }: ScreenProps) {
  const q = QUESTIONS[screen.step];
  const id = screen.arg!;
  return (
    <OneOf
      key={screen.id}
      legend={q.legend}
      sub={q.sub}
      options={q.options}
      scale={q.scale}
      value={answers.body.picks[id]?.[q.key]}
      onPick={(v) => onChange(answerPick(answers, id, { [q.key]: v }))}
    />
  );
}

export function PriScreen({ answers, onChange }: ScreenProps) {
  const ids = bySev(answers);
  return (
    <div className="check-body">
      <fieldset className="check-q">
        <legend className="ui-visually-hidden">가장 불편한 것 하나</legend>
        <div className="check-rows">
          {ids.map((id) => (
            <Choice
              key={id}
              title={SYM_BY_ID[id].t}
              desc={`강도 ${answers.body.picks[id].sev ?? "—"} · ${REGIONS[regionOf(id)].t}`}
              selected={answers.pri?.id === id}
              onPick={() => onChange(choosePri(answers, id))}
            />
          ))}
        </div>
      </fieldset>
      {answers.pri && (
        <p className="check-note" aria-live="polite">
          복용 전 기준: {SYM_BY_ID[answers.pri.id].t} {answers.pri.value} / 10
        </p>
      )}
    </div>
  );
}

/** 증상 한 줄: '잠들기 어려움 · 1년 넘게 · 매일 · 강도 9' */
export function symptomLine(a: CheckAnswers, id: string): string {
  const v = a.body.picks[id] ?? {};
  return [
    SYM_BY_ID[id].t,
    v.since != null ? SINCE[v.since] : null,
    v.days != null ? DAYS.find(([d]) => d === v.days)?.[1] : null,
    v.sev != null ? `강도 ${v.sev}` : null,
    v.dir != null ? A01O[v.dir] : null,
    v.shape != null ? `대변 ${A02O[v.shape]}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ReviewScreen({ facts, answers, onEdit }: Omit<ScreenProps, "onChange"> & { onEdit: (screenId: string) => void }) {
  const row = (label: string, value: ReactNode, edit: string) => (
    <div className="check-review-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
      <dd className="check-review-edit">
        <button type="button" className="ui-btn ui-btn--quiet" aria-label={`${label} 고치기`} onClick={() => onEdit(edit)}>
          고치기
        </button>
      </dd>
    </div>
  );
  const picks = bySev(answers);
  const urgent = urgentPicked(answers);
  const etc = Object.entries(answers.body.etc ?? {}).filter(([, t]) => t.trim());
  const lc: LifeCtx = { answers, age: facts.age, sex: facts.sex, target: facts.target };
  const health = healthEff(lc);
  const clk = answers.clock ? clockCounts(clockView(answers)) : null;
  const safeYes = safetyList(lc).filter((q) => (health.safety[q.k] ?? 0) > 0);
  return (
    <dl className="check-review">
      {row("생년월일", `${birthText(answers.birth)}${facts.age != null ? ` (만 ${facts.age}세)` : ""}`, "birth")}
      {row("성별", answers.sex === "여" ? "여자" : answers.sex === "남" ? "남자" : "—", "sex")}
      {row("키 · 몸무게", answers.height || answers.weight ? `${answers.height ?? "—"}cm · ${answers.weight ?? "—"}kg` : "모름", "size")}
      {row("무엇부터", answers.start === "goal" ? "고민 분야로 시작" : "불편한 곳으로 시작", "start")}
      {row(
        "불편한 곳",
        answers.body.none ? (
          "불편한 곳 없어요"
        ) : (
          <ul className="check-review-list">
            {picks.map((id) => (
              <li key={id}>{symptomLine(answers, id)}</li>
            ))}
            {urgent.map((id) => (
              <li key={id}>바로 진료가 먼저인 증상 · {SYM_BY_ID[id].t}</li>
            ))}
            {etc.map(([ri, t]) => (
              <li key={ri}>
                직접 씀 · {REGIONS[Number(ri)].t} · {t}
              </li>
            ))}
          </ul>
        ),
        "body",
      )}
      {urgent.length > 0 && (
        <div className="check-review-warn" role="note">
          <p>바로 진료가 먼저인 증상 {urgent.length}개를 고르셨어요 · 한약사가 상담 때 먼저 확인해요</p>
          <p>{URGENT_ADVICE}</p>
          {urgent.some(isSelfHarm) && <p>{SUICIDE_HOTLINE}</p>}
        </div>
      )}
      {answers.pri && row("가장 불편한 것", `${SYM_BY_ID[answers.pri.id].t} · ${answers.pri.value} / 10`, picks.length >= 2 ? "pri" : "body")}
      {row("하루 시계", clk ? `잠 ${clk.slp}시간 · 식사 ${clk.meal}번 · 커피 · 차 ${clk.caf}번 · 불편이 심한 때 ${clk.bad}칸` : "건너뜀", "clock")}
      {row("생활", `${Object.keys(lifeEff(lc)).length}개 문항 답함`, "life:a")}
      {row(
        "진단받은 질환",
        health.dx.length ? `${health.dx.join(" · ")}${health.thy != null ? ` (${THY[health.thy]})` : ""}` : "—",
        "dx",
      )}
      {row(
        "복용 · 안전",
        safeYes.length ? safeYes.map((q) => `${q.other} · ${ANS3[health.safety[q.k]]}`).join(" / ") : "모두 아니요",
        "safety",
      )}
    </dl>
  );
}
