// 상담 전 체크 화면 본문 — 한 화면 한 질문 (시안 선택 ①-A). 틀(제목 · 진행 · 이전 / 다음)은 CheckPage가 그린다.
// 몸 그림은 원문 목각인형 SVG(BodyFigure, #132) + 부위 줄 7개, 부위 안 증상은 Chip 부품으로. 고름은 ✓ + aria-pressed(색만으로 전하지 않음).
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { CheckAnswers, CheckTarget } from "../../api/types";
import { Checkbox, Chip, TextField } from "../../ui";
import { BMI_SCALE, BMI_TICKS, KID_BMI_NOTE, ageBand, birthDots, birthMessage, birthMonthText, birthState, bmiOf, bmiPos, bmiZone, hwExample, parseSize, settleSize, showBmiBar, sizeBad } from "../../rules/check/basic";
import { answerPick, choosePri, regionTap, setNone, setSex, togglePick, toggleTod, undoneRegions } from "../../rules/check/body";
import { mensLeft, pickedIds } from "../../rules/check/order";
import { FIG_PARTS, doneRegions, figureParts, heatOf, mapRows, missedFor, preList } from "../../rules/check/figure";
import { FIG_HEAT } from "../../rules/check/figureData";
import { BodyFigure } from "./BodyFigure";
import { packPages } from "./pagePack";
import { AGE_BY_GUARDIAN_NOTE, APP_CONS, APP_CONS_RETRACT, APP_CONS_SENS_NOTE, APP_OPT, APP_REQ, isReqOnly, reqItems, toggleReqOnly } from "../../rules/check/consent";
import { setExtra, setGoal, setGoalMemo, setGoalQ, setParentH, toggleCell, toggleSub } from "../../rules/check/goalCheckLink";
import { CARD_EX, GOAL_BY_KEY, MENS_CLOT, MENS_COLOR, MENS_OPTIONS, cellOn, cellsOf, extraList, extraVal, goalsFor, pregAsked, setPreg } from "../../rules/check/goals";
import { goalQCellKeys, goalQOptions, goalQsFor, type GoalQ } from "../../rules/check/goalQs";
import { bySev, picksIn, type Facts, type Screen } from "../../rules/check/order";
import { GUARDIAN_AGE, guardianFirst } from "../../rules/check/guardian";
import { reviewBoard, type ReviewCell, type ReviewIcon } from "../../rules/check/review";
import { A01O, A02O, COLD_HOT, DAYS, REGIONS, TOD, SEARCH_LABEL, SINCE, SYM_BY_ID, groupsOf, regionOf, searchLine, searchPlaceholder, searchSyms, topOf, GROUP_PAGE, type PopAdds } from "../../rules/check/symptoms";
import type { AppConsentInput } from "../../api/types";
import { StepBars } from "./QuestionFrame";
import { EtcField } from "./screensLife";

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

/** onEnter: 칸에서 Enter = [다음] (버그 고침 #133 — 원문은 Enter에 아무 일도 없음). [다음]과 같은 길이라 다 넣기 전에는 넘어가지 않는다 */
export function BirthScreen({ facts, answers, onChange, onEnter }: ScreenProps & { onEnter?: () => void }) {
  const st = birthState(answers.birth, facts.today);
  // 원문 birthHTML who (:28174): 아이 · 대신 온 분이면 이름표 앞에
  const who = facts.target === "kid" ? "아이 " : facts.target === "other" ? "복용하실 분의 " : "";
  return (
    <div className="check-body check-birth">
      <TextField
        label={
          <>
            {who}생년월일 <small className="check-label-sub">8자리 · 예: 19950612</small>
          </>
        }
        placeholder="1995.06.12"
        inputMode="numeric"
        autoComplete="bday"
        maxLength={10}
        className="check-birth-field"
        value={birthDots(answers.birth)}
        error={st === "bad" ? "날짜를 다시 확인해 주세요" : undefined}
        onChange={(e) => onChange({ ...answers, birth: e.target.value.replace(/\D/g, "").slice(0, 8) })}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          onEnter?.();
        }}
      />
      {st !== "bad" && <BirthAge text={birthMessage(answers.birth, facts.today)} age={st === "ok" ? facts.age : null} guarded={facts.guardianOk} />}
      {/* 원문 tip (:28177) — 아이 길에서 이미 앞에서 보호자 동의를 받았으면 '다음 화면'이 아니니 뺀다.
          사용자 결정(2026-12-21): 보호자 휴대폰 문자 동의를 빼서 뒷문장 '보호자가 없으면 보호자 휴대폰으로 동의 요청을 보낼 수 있어요'를 바꿨다 */}
      {facts.age != null && facts.age < GUARDIAN_AGE && !guardianFirst(answers, facts.target) && !facts.guardianOk && (
        <p className="check-note">
          만 14세 미만이에요 · 다음 화면에서 <b>보호자 동의</b>를 받아요. 보호자가 곁에서 직접 동의해 주세요.
        </p>
      )}
    </div>
  );
}

/** 만 나이 칸 (원문 G-ik2 ageSync :35057-35078): 큰 숫자 · 나이대 · 본인 동의 여부 (나이 눈금은 원문 v13.69R에서 없어졌다). 나이 전에는 점선 안내 */
/** guarded = 보호자가 이미 동의함 — 만 14세 미만이어도 '보호자 동의가 먼저 필요해요'를 뺀다 (버그 고침, 원문은 동의 뒤에도 보임) */
function BirthAge({ text, age, guarded = false }: { text: string; age: number | null; guarded?: boolean }) {
  if (age == null)
    return (
      <div className="check-age is-empty" aria-live="polite">
        <p className="check-age-s">
          <i aria-hidden="true">·</i>
          {text}
        </p>
      </div>
    );
  const under = age < GUARDIAN_AGE;
  return (
    <div className={under ? "check-age is-under" : "check-age"}>
      <p className="ui-visually-hidden" aria-live="polite">
        {text}
      </p>
      <div className="check-age-n" aria-hidden="true">
        <span>만</span>
        <b>{age}</b>
        <span>세</span>
        <em>{ageBand(age)}</em>
      </div>
      {!(under && guarded) && (
        <p className="check-age-s">
          <i aria-hidden="true">{under ? "!" : "✓"}</i>
          {under ? "보호자 동의가 먼저 필요해요" : "본인이 직접 동의해요"}
        </p>
      )}
    </div>
  );
}

/** 동의 화면에 끼우는 보호자 동의 (#135 원문 ikMain :28270-28274) — 동의 방법 칸 · [필수] 보호자 동의 줄 · 동의했나 */
export interface ConsentGuard {
  block: ReactNode;
  item: ReactNode;
  on: boolean;
  /** '전체 동의'를 켜고 끌 때 보호자 동의도 (아직 저장 전일 때만 — 저장은 [다음]에서, 사용자 결정 2026-12-21) */
  onAll?: (on: boolean) => void;
}

/**
 * 앱 동의. minor = 본인 대상 만 14세 미만 — '만 14세 이상입니다' 대신 보호자 동의로 대신한다.
 * 체크 안 동의 화면(#135): app=false면 앱 동의는 이미 받아 보호자 동의만 · guard = 보호자 동의 조각 · counts = 'n / N 동의' (원문 화면 덤프 ik-consent)
 */
export function ConsentScreen({
  value,
  onChange,
  minor = false,
  app = true,
  guard,
  counts = false,
}: {
  value: AppConsentInput;
  onChange: (v: AppConsentInput) => void;
  minor?: boolean;
  app?: boolean;
  guard?: ConsentGuard;
  counts?: boolean;
}) {
  const reqKeys = reqItems(minor).map((c) => c.k as keyof AppConsentInput["req"]);
  const reqOns = app ? reqKeys.map((k) => value.req[k]) : [];
  const optOns = app ? APP_OPT.map((k) => value.opt[k]) : [];
  const allOn = [...reqOns, ...optOns, ...(guard ? [guard.on] : [])].every(Boolean);
  const reqOn = isReqOnly(value, reqKeys);
  const setAll = (on: boolean) => {
    guard?.onAll?.(on);
    if (!app) return;
    onChange({
      req: Object.fromEntries(APP_REQ.map((k) => [k, on])) as AppConsentInput["req"],
      opt: Object.fromEntries(APP_OPT.map((k) => [k, on])) as AppConsentInput["opt"],
    });
  };
  // 필수 항목만 모두 동의: 필수는 켜고 선택은 끈다. 이미 그 상태면 필수를 끈다 (rules/check/consent.ts toggleReqOnly · QA 9)
  const setReq = () => onChange(toggleReqOnly(value, reqKeys));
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
  const reqDoneN = reqOns.filter(Boolean).length + (guard?.on ? 1 : 0);
  const reqN = reqOns.length + (guard ? 1 : 0);
  // 'n / N 동의' 앞 점 줄 — 켠 만큼 채움 (원문 g2-dots :35089 · :35101, 화면 읽기는 글로 읽어 숨김)
  const count = (n: number, of: number) =>
    counts && (
      <>
        <span className="check-sub-dots" aria-hidden="true">
          {Array.from({ length: of }, (_, i) => (
            <i key={i} className={i < n ? "is-on" : undefined} />
          ))}
        </span>
        <span className="check-sub-count">{`${n} / ${of} 동의`}</span>
      </>
    );
  return (
    <div className="check-body">
      <div className="check-consent-all">
        <Checkbox label={app ? "전체 동의 (선택 포함)" : "전체 동의"} checked={allOn} disabled={!app && !guard?.onAll} onChange={() => setAll(!allOn)} />
        {app && <Checkbox label="필수 항목만 모두 동의" checked={reqOn} onChange={setReq} />}
      </div>
      <h2 className="check-sub-h">필수 {count(reqDoneN, reqN)}</h2>
      {app && minor && <p className="check-note">{AGE_BY_GUARDIAN_NOTE}</p>}
      <ul className="check-consent">
        {app && reqItems(minor).map(item)}
        {guard?.item}
      </ul>
      {/* 보호자 동의 방법은 [필수] 보호자 동의 항목 바로 아래 (원문 :28272-28274 — 그래서 안내가 '위 [필수] 보호자 동의를…') */}
      {guard?.block}
      {app && (
        <>
          <h2 className="check-sub-h">선택 {count(optOns.filter(Boolean).length, optOns.length)}</h2>
          <ul className="check-consent">{APP_CONS.filter((c) => !c.req).map(item)}</ul>
          <p className="check-note">{APP_CONS_RETRACT}</p>
        </>
      )}
    </div>
  );
}

/** 동의 항목 법정 고지 표 (항목 · 기간 · 동의하지 않으면 · 근거) — 동의 화면의 '자세히 보기'와 내 정보 앱 동의가 같이 쓴다 */
export function ConsentDetailTable({ item }: { item: (typeof APP_CONS)[number] }) {
  return (
    <>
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
    </>
  );
}

/** 동의 항목 '자세히 보기' — 법정 고지 표 */
export function ConsentDetail({ item }: { item: (typeof APP_CONS)[number] }) {
  return (
    <details className="check-detail">
      <summary>자세히 보기 · {item.t}</summary>
      <ConsentDetailTable item={item} />
    </details>
  );
}

/** 키 · 몸무게 칸 하나 — 칸 안 오른쪽에 단위 (원문 .hw54 :20000). 치는 글은 그대로 두고(55. 의 점이 사라지지 않게) 수는 소수 한 자리로 저장 */
function SizeInput({ field, label, unit, value, example, invalid, onValue }: { field: "height" | "weight"; label: string; unit: string; value: number | null; example: number; invalid: boolean; onValue: (v: number | null) => void }) {
  const id = useId();
  const [text, setText] = useState(value == null ? "" : String(value));
  // 밖에서 값이 바뀌면(대상 바꾸기 · 다시 불러오기) 칸 글도 따라간다
  useEffect(() => {
    setText((t) => (parseSize(t) === value ? t : value == null ? "" : String(value)));
  }, [value]);
  return (
    <div className="check-basic-fld">
      <label className="check-basic-label" htmlFor={id}>
        {label}
      </label>
      <div className="check-hw">
        <input
          id={id}
          className="check-hw-input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={`예: ${example}`}
          aria-invalid={invalid || undefined}
          value={text}
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d.,]/g, "");
            setText(t);
            onValue(parseSize(t));
          }}
          // 칸을 떠날 때 원문처럼 끝값 안으로 · 소수 한 자리로 (:59042-59044)
          onBlur={() => {
            const v = settleSize(field, parseSize(text));
            setText(v == null ? "" : String(v));
            if (v !== value) onValue(v);
          }}
        />
        <span className="check-hw-unit" aria-hidden="true">
          {unit}
        </span>
      </div>
    </div>
  );
}

/** 키·몸무게 지수 막대 (원문 G-ik3 bmiHTML :35392-35400): 15~35를 네 칸(18.5 · 23 · 25)으로, 내 칸만 켜고 손잡이 · 경계 글자 셋 */
function BmiBar({ height, weight }: { height: number | null; weight: number | null }) {
  // 한 칸만 적었으면 '-' — 원문과 일부러 다르다. 원문은 빈 칸에 숨은 기본값(162cm · 56kg, hwDefault :2925)을 넣어
  // 적지도 않은 값으로 지수를 그리므로, 둘 다 적었을 때만 값과 손잡이를 보인다 (#133)
  const v = bmiOf(height, weight);
  const on = bmiZone(v);
  const aria = v == null ? "키·몸무게 지수 값 없음" : `키·몸무게 지수 ${v} (구간 경계 18.5 · 23 · 25)`;
  return (
    <div className="check-bmi" role="img" aria-label={aria}>
      <div className="check-bmi-h">
        <span>키·몸무게 지수</span>
        <b>{v == null ? "-" : v.toFixed(1)}</b>
      </div>
      <div className="check-bmi-z">
        <div className="check-bmi-track">
          {[0, 1, 2, 3].map((i) => (
            <i key={i} className={i === on ? "check-bmi-seg is-on" : "check-bmi-seg"} style={{ flexGrow: BMI_SCALE[i + 1] - BMI_SCALE[i] }} />
          ))}
        </div>
        {v != null && <span className="check-bmi-knob" style={{ left: `${bmiPos(v)}%` }} />}
        <div className="check-bmi-ticks">
          {BMI_TICKS.map((x) => (
            <em key={x} style={{ left: `${bmiPos(x)}%` }}>
              {x}
            </em>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 작성 · 생년월일 · 나이 줄 (원문 G-ik3 decoBasic :35402-35411 · 작성 글 :29034) */
// other(다른 사람 대신)도 '복용하실 분 본인': 원문은 '본인 · 대신 온 분 = 본인 작성 · 휴대폰 없는 아이 = 보호자'(respOf) (:24169 · respOf :24175)
const WRITER: Record<CheckTarget, string> = { self: "복용하실 분 본인", kid: "보호자", other: "복용하실 분 본인" };

/**
 * 기본정보 한 화면 (원문 IK basic :3034 + G-ik3 :35214-35421): 작성 · 생년월일 · 나이 → 성별 → 키 · 몸무게 → 키·몸무게 지수.
 * 만 18세 이하는 막대 대신 안내 한 줄 (고-3 :54423-54432)
 */
export function BasicScreen({ facts, answers, onChange }: ScreenProps) {
  const [exH, exW] = hwExample(facts.age, answers.sex);
  const kid = facts.target === "kid";
  const bad = sizeBad(answers.height, answers.weight, facts.age);
  // 처음에는 '여자'가 골라져 있다 (사용자 결정 2026-12-30). 이 화면을 연 뒤에만 답으로 넣는다 — 앞 화면에서 '여기까지 보내기'를 하면 성별은 빈칸 그대로
  useLayoutEffect(() => {
    if (!answers.sex) onChange(setSex(answers, "여"));
  });
  return (
    <div className="check-body check-basic">
      <dl className="check-basic-who" role="list" aria-label="작성 · 생년월일 · 나이">
        {(
          [
            ["작성", WRITER[facts.target]],
            ["생년월일", birthMonthText(answers.birth)],
            ["나이", facts.age != null ? `만 ${facts.age}세` : "-"],
          ] as const
        ).map(([k, v]) => (
          <div key={k} role="listitem">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <fieldset className="check-q check-basic-fld">
        <legend className="check-basic-label">{kid ? "아이 성별" : "성별"}</legend>
        <div className="check-basic-sex">
          {(["여", "남"] as const).map((s) => (
            <Choice key={s} title={s === "여" ? "여자" : "남자"} selected={answers.sex === s} onPick={() => onChange(setSex(answers, s))} />
          ))}
        </div>
      </fieldset>
      <div className="check-basic-hw">
        <SizeInput field="height" label="키" unit="cm" value={answers.height} example={exH} invalid={bad.height} onValue={(v) => onChange({ ...answers, height: v })} />
        <SizeInput field="weight" label="몸무게" unit="kg" value={answers.weight} example={exW} invalid={bad.weight} onValue={(v) => onChange({ ...answers, weight: v })} />
      </div>
      {showBmiBar(facts.age) ? (
        <BmiBar height={answers.height} weight={answers.weight} />
      ) : (
        <p className="check-kidbmi" role="note">
          <i aria-hidden="true">i</i>
          <span>{KID_BMI_NOTE}</span>
        </p>
      )}
    </div>
  );
}

type Door = "goal" | "body";

/**
 * '무엇부터 이야기할까요?' 문 두 개 (원문 :59020 · 고-5 문 화면). 고르기 전에는 큰 문(분야 이름 · 몸 그림), 고른 뒤에는 작은 탭 두 개.
 * 문 화면(start)과 분야 카드 화면(goal)이 같이 쓴다 — 고른 문의 내용이 탭 아래에 펼쳐지는 것처럼 보인다 (사용자 결정 2026-12-18)
 */
function DoorTabs({ facts, picked, onPick }: { facts: Facts; picked: Door | null; onPick: (k: Door) => void }) {
  const fields = goalsFor(facts.age, facts.sex).map((k) => GOAL_BY_KEY[k].t.split("·")[0].trim());
  const door = (k: Door, title: string, sub: string, inner: ReactNode) => (
    <button type="button" className={picked ? "check-door-tab" : "check-door-btn"} aria-pressed={picked === k} onClick={() => onPick(k)}>
      <span className="check-door-t">{title}</span>
      {picked ? <span className="check-door-s">{sub}</span> : inner}
    </button>
  );
  return (
    <div className={picked ? "check-door-tabs" : "check-door"}>
      {!picked && <p className="check-door-tag">여기를 선택해 주세요</p>}
      {door(
        "goal",
        "상담하고 싶은 분야는?",
        "고민 분야를 하나 골라 주세요.",
        <span className="check-door-fields" aria-hidden="true">
          {fields.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </span>,
      )}
      {door(
        "body",
        "어디가 아프신가요?",
        "몸 그림에서 불편한 부위를 눌러요.",
        <span className="check-door-fig" aria-hidden="true">
          <BodyFigure parts={{}} />
        </span>,
      )}
    </div>
  );
}

/** onGoal: '상담하고 싶은 분야는?'을 누르면 탭 아래에 분야 카드가 펼쳐진다 — 분야 카드 화면(goal)으로 옮기되 같은 제목 · 같은 탭 (사용자 결정 2026-12-18) */
export function StartScreen({ facts, answers, onChange, onGoal }: ScreenProps & { onGoal?: () => void }) {
  const picked = answers.start;
  return (
    <fieldset className="check-q">
      <legend className="ui-visually-hidden">무엇부터 이야기할까요?</legend>
      <DoorTabs
        facts={facts}
        picked={picked}
        onPick={(k) => {
          onChange({ ...answers, start: k });
          if (k === "goal") onGoal?.();
        }}
      />
      {picked === "body" && (
        <div className="check-door-next">
          <span className="check-door-fig" aria-hidden="true">
            <BodyFigure parts={{}} />
          </span>
          <div>
            <p className="check-door-next-h">다음 화면에서 몸 그림부터 골라요</p>
            <ol className="check-door-steps">
              <li>불편한 부위를 눌러요</li>
              <li>증상을 골라요</li>
              <li>다른 불편한 곳이 더 있는지 확인해요</li>
            </ol>
          </div>
        </div>
      )}
    </fieldset>
  );
}

/** 고민 분야 카드 — 분야 이름 + 대표 증상 3개 (분야 하나만, N:59021) */
/** onBody: 위 탭에서 '어디가 아프신가요?'를 누르면 문 화면으로 돌아가 그 아래 몸 그림 안내를 펼친다 */
export function GoalScreen({ facts, answers, onChange, onBody }: ScreenProps & { onBody?: () => void }) {
  const list = goalsFor(facts.age, facts.sex);
  return (
    <>
      <DoorTabs
        facts={facts}
        picked="goal"
        onPick={(k) => {
          if (k !== "body") return;
          onChange({ ...answers, start: "body" });
          onBody?.();
        }}
      />
      <fieldset className="check-q">
        <legend className="ui-visually-hidden">고민 분야</legend>
        {/* 원문 분야 6칸 (gx15 :59141-59151): 첫 칸은 한 줄 가득, 나머지는 두 칸씩 */}
        <div className="check-goal-grid">
          {list.map((k) => {
            const g = GOAL_BY_KEY[k];
            return <Choice key={k} className="check-goal-card" title={g.t} desc={CARD_EX[k]} selected={answers.goal === k} onPick={() => onChange(setGoal(answers, k))} />;
          })}
        </div>
        {facts.sex && facts.age != null && (
          <p className="check-note">
            {facts.sex === "여" ? "여성" : "남성"} · 만 {facts.age}세에 맞는 분야만 보여요{list[0] === "원기" && facts.sex === "남" ? " · 남성은 원기회복을 먼저 보여드려요" : ""}
          </p>
        )}
      </fieldset>
    </>
  );
}

/** 원문 칸 수 셈 (:25621 lenOf): 한글 1 · 숫자 · 영문 0.6 · 띄어쓰기 · 가운뎃점 · 괄호 0.5 */
export const labelLen = (t: string) => [...t].reduce((n, c) => n + (/[ ·\-~()]/.test(c) ? 0.5 : /[0-9a-zA-Z]/.test(c) ? 0.6 : 1), 0);
/** 두 칸 줄에서 한 줄 가득 쓸 칸 — 휴대폰 폭에서 반 칸에 안 들어가는 긴 글 (원문 :25633 span) */
const GCHK_WIDE = 10;

/**
 * 분야 체크 — 고른 분야의 칸. 고른 칸은 몸 그림에도 이어 저장된다 (그 밖에 불편한 곳 화면에 '분야 체크에서 고른 증상'으로 보임).
 * 꼴은 원문 ik-chk (사용자 결정(2026-12-30)): '분야 질문 n / N' 막대 · '[분야]' · 네모 체크 칸 두 줄(긴 글은 한 줄 가득, 이너뷰티는 묶음 이름마다). '여기를 선택해 주세요' 꼬리표는 뺐다 (사용자 결정 2026-12-21 — 흔한 앱에 없는 장치).
 * 갈래가 있는 칸('어느 쪽이에요?')은 체크하면 칸들 아래에 갈래 고르기가 열린다 — 원문은 고른 증상 자세히 화면 위에 두지만, 우리는 증상 번호를 갈래로 고르므로 이 화면에 둔다.
 */
/** 분야 질문 화면 나누기 — sub: 보일 화면(−1이면 마지막) · onPages: 나눈 화면 수 (CheckPage가 [다음] · [이전]으로 넘긴다) */
export interface GoalCheckPaging {
  sub: number;
  onPages: (n: number) => void;
}

/** 한 화면에 덩어리를 담을 높이 (원문 pageChk cap :35490). 모두 그린 채로 잰다:
 *  아래 막대(이전 / 다음, 화면 아래에 붙어 있음)의 위 − 덩어리가 시작하는 자리(top: [분야] 제목 아래 · 상자 머리는 따로 셈)
 *  − 본문 뒤 차례(틀의 띔 · 건너뛰기 단추 줄 · 틀의 띔 — 아래 막대가 제자리보다 위로 끌려 올라오지 않게).
 *  아래 막대가 없으면(시험 환경 등) 창 높이까지 */
function pageCap(top: number): number {
  const foot = document.querySelector<HTMLElement>(".check-foot");
  const floor = foot ? foot.getBoundingClientRect().top : 0;
  const frameGap = foot?.parentElement ? parseFloat(getComputedStyle(foot.parentElement).rowGap) || 0 : 0;
  const skip = document.querySelector<HTMLElement>(".check-skip--below");
  const skipH = skip ? frameGap + (parseFloat(getComputedStyle(skip).marginTop) || 0) + skip.getBoundingClientRect().height : 0;
  return (floor > top ? floor : window.innerHeight) - top - skipH - frameGap - 8; // 8: 반올림 · 테두리 여유 (칸 상자만 든 화면에서 2px 넘침을 잰 뒤 정함)
}

export function GoalCheckScreen({ facts, answers, onChange, paging }: ScreenProps & { paging?: GoalCheckPaging }) {
  const qs = goalQsFor(facts, answers);
  // 추가 질문이 같은 내용을 물으면 그 체크 칸은 숨긴다 (원문 CHK_FROM :26757 — 답이 칸을 켠다)
  const fromQ = goalQCellKeys(facts, answers);
  const cells = cellsOf(answers.goal!, facts.sex).filter((c) => !fromQ.has(c.key));
  // 갈래 칸을 체크했지만 아직 갈래를 안 고른 것 (고르면 몸 그림 증상으로 저장되어 cellOn이 켜진다)
  const [open, setOpen] = useState<string[]>([]);
  const on = (c: (typeof cells)[number]) => cellOn(answers, c) || (!!c.sub && open.includes(c.key));
  const tap = (c: (typeof cells)[number]) => {
    if (!c.sub) return onChange(toggleCell(answers, c));
    if (on(c)) {
      setOpen(open.filter((k) => k !== c.key));
      if (cellOn(answers, c)) onChange(toggleCell(answers, c));
    } else setOpen([...open, c.key]);
  };
  const goal = GOAL_BY_KEY[answers.goal!].t;

  // 스크롤 없이 [다음]으로 (사용자 결정 2026-12-21 · 원문 pageChk :35485): 모두 그려 높이를 잰 뒤 화면 높이에 맞게 묶고, 지금 화면 것만 보인다.
  // 칸 · 질문 · 열린 갈래 · 창 크기가 바뀌면 다시 잰다
  const root = useRef<HTMLDivElement>(null);
  const [vh, setVh] = useState(() => (typeof window === "undefined" ? 0 : window.innerHeight));
  useEffect(() => {
    const on = () => setVh(window.innerHeight);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const subOpen = cells.filter((c) => c.sub && on(c)).map((c) => c.key);
  // 칸이 많으면 상자를 줄 단위로 나눈다 — 줄: 긴 칸은 혼자, 짧은 칸은 둘씩 (그리드 자리 채우기와 같은 순서)
  // 이너뷰티는 묶음(이름 + 칸들)이 한 덩어리 — 이름만 앞 화면 끝에 남지 않게 (원문은 '장·붓기' 이름만 앞 화면에 남음: 버그)
  const rows: (typeof cells)[] = [];
  for (const c of cells) {
    const last = rows[rows.length - 1];
    if (c.group) {
      if (last?.[0].group === c.group) last.push(c);
      else rows.push([c]);
    } else if (labelLen(c.label) > GCHK_WIDE) rows.push([c]);
    else if (last && last.length === 1 && labelLen(last[0].label) <= GCHK_WIDE) last.push(c);
    else rows.push([c]);
  }
  const R = rows.length;
  const S = subOpen.length;
  const key = [answers.goal, cells.map((c) => c.key).join(","), qs.map((x) => x.id).join(","), subOpen.join(","), vh].join("|");
  const [layout, setLayout] = useState<{ key: string; pages: number[][] } | null>(null);
  const measuring = layout?.key !== key;
  const onPages = paging?.onPages;
  useLayoutEffect(() => {
    if (!measuring || !root.current) return;
    const items = [...root.current.querySelectorAll<HTMLElement>("[data-page-item]")];
    // 덩어리 사이 띔(grid gap)은 덩어리마다 더하고 화면 높이에도 한 번 더한다 (화면 첫 덩어리 앞에는 띔이 없으므로)
    const gap = parseFloat(getComputedStyle(root.current).rowGap) || 0;
    const hOf = (el: Element) => el.getBoundingClientRect().height;
    // 상자 안 줄은 상자 안 띔을 더하고, 상자 머리(테두리 · 안쪽 여백 · 안내 꼬리표 · 바깥 띔)는 상자 줄이 처음 들어가는 화면마다 한 번
    const box = root.current.querySelector(".check-gchk-box");
    const boxGap = box ? parseFloat(getComputedStyle(box).rowGap) || 0 : 0;
    const hs = items.map((el, i) => hOf(el) + (parseFloat(getComputedStyle(el).marginTop) || 0) + (i < R ? boxGap : gap));
    const rowSum = hs.slice(0, R).reduce((x, y) => x + y, 0);
    const fs = box?.parentElement; // 상자 바깥 위 띔(이너뷰티 묶음 이름 앞)도 머리에 넣는다
    const head = { box: box && fs ? hOf(box) - rowSum + gap + (parseFloat(getComputedStyle(fs).marginTop) || 0) : 0 }; // 상자 안 띔은 줄마다 이미 셈 (꼬리표 ↔ 첫 줄 · 줄 사이)
    const group = items.map((_, i) => (i < R ? "box" : undefined));
    const start = root.current.querySelector(".check-gsec")!.getBoundingClientRect().bottom + gap; // '[분야]' 아래 = 첫 덩어리(상자 머리 포함) 자리
    const pages = items.length ? packPages(hs, pageCap(start) + gap, group, head) : [[]];
    setLayout({ key, pages });
    onPages?.(pages.length);
  }, [measuring, key, onPages]);
  const pages = layout?.pages ?? [[]];
  const cur = paging == null ? 0 : paging.sub < 0 ? pages.length - 1 : Math.min(paging.sub, pages.length - 1);
  const shown = (i: number) => measuring || pages[cur]?.includes(i);

  return (
    <div className="check-body check-goalq" ref={root}>
      {(measuring || pages.length > 1) && (
        <div className="check-gsteps">
          <b>
            분야 질문 {cur + 1} / {pages.length}
          </b>
          <StepBars at={cur + 1} of={pages.length} />
        </div>
      )}
      <h2 className="check-gsec">[{goal}]</h2>
      {(rows.some((_, r) => shown(r)) || subOpen.some((_, j) => shown(R + j))) && (
        <fieldset className={`check-q check-gchk${cells[0]?.group ? " check-gchk--groups" : ""}`}>
          <legend className="ui-visually-hidden">{goal} 체크</legend>
          {rows.some((_, r) => shown(r)) && (
            <div className="check-gchk-box">
              {rows.map((row, r) =>
                shown(r) ? (
                  <div key={row[0].key} className="check-gchk-grid" data-page-item {...(row[0].group ? { role: "group", "aria-label": row[0].group } : {})}>
                    {row[0].group && <p className="check-gchk-label">{row[0].group}</p>}
                    {row.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        className={`check-gchk-cell${labelLen(c.label) > GCHK_WIDE || (c.group && row.length === 1) ? " check-gchk-cell--wide" : ""}`}
                        aria-pressed={on(c)}
                        onClick={() => tap(c)}
                      >
                        <span className="check-gchk-cb" aria-hidden="true" />
                        <span>{c.label}</span>
                      </button>
                    ))}
                  </div>
                ) : null,
              )}
            </div>
          )}
          {cells
            .filter((c) => c.sub && on(c))
            .map((c, j) =>
              shown(R + j) ? (
                <div key={c.key} className="check-subcell" role="group" aria-label={`${c.label} · 어느 쪽이에요?`} data-page-item>
                  <p className="check-q-legend">{c.label}</p>
                  <p className="check-q-sub">어느 쪽이에요? 여러 개 골라도 돼요</p>
                  <div className="check-chips">
                    {c.sub!.map(([label, id]) => (
                      <Chip key={id} selected={!!answers.body.picks[id]} onChange={() => onChange(toggleSub(answers, id))}>
                        {label}
                      </Chip>
                    ))}
                  </div>
                </div>
              ) : null,
            )}
        </fieldset>
      )}
      {/* 분야 추가 질문 (원문 fs74 · 칸들 아래 번호 · 사용자 결정 2026-12-18) */}
      {qs.map((x, i) => (shown(R + S + i) ? <GoalQField key={x.id} n={i + 1} x={x} sex={facts.sex} answers={answers} onChange={onChange} /> : null))}
    </div>
  );
}

/** 보기 칸 수: 가장 긴 보기가 3.5자 이하면 4칸 · 6자 이하면 3칸 · 그보다 길면 2칸 (추위 · 더위 방향 · 대변 모양) */
const segCols = (options: string[]) => {
  const mx = Math.max(...options.map(labelLen));
  return Math.min(options.length, mx <= 3.5 ? 4 : mx <= 6 ? 3 : 2);
};

/** 분야 추가 질문 하나 — 보기 하나 고름 · 아이 키는 글 칸 + 모름 (원문 :19952 · ph72 :27422) */
function GoalQField({ n, x, sex, answers, onChange }: { n: number; x: GoalQ; sex: ScreenProps["facts"]["sex"]; answers: CheckAnswers; onChange: (a: CheckAnswers) => void }) {
  const v = answers.goalQ?.[x.id];
  const options = goalQOptions(x, sex);
  const unknown = x.options.findIndex((t) => t === "모름");
  const opt = (t: string, i: number) => (
    <button key={t} type="button" className="check-gq-opt" aria-pressed={v === i} onClick={() => onChange(setGoalQ(answers, x.id, i))}>
      <span className="check-gq-dot" aria-hidden="true" />
      <span>{t}</span>
    </button>
  );
  const cm = (t: string) => {
    const c = parseFloat(t.replace(/[^\d.]/g, ""));
    return Number.isFinite(c) && c > 0 ? c : null;
  };
  return (
    <fieldset className={`check-q check-gq${x.id === "digestWhen" ? " check-gq--time" : ""}`} data-page-item>
      <legend className="check-gq-q">
        {n}. {x.q}
      </legend>
      {x.kind === "parent" ? (
        <div className="check-gq-memo">
          <TextField label="아빠 키 (cm)" inputMode="decimal" maxLength={5} placeholder="예: 175" value={answers.parentH?.f ?? ""} onChange={(e) => onChange(setParentH(answers, "f", cm(e.target.value)))} />
          <TextField label="엄마 키 (cm)" inputMode="decimal" maxLength={5} placeholder="예: 160" value={answers.parentH?.m ?? ""} onChange={(e) => onChange(setParentH(answers, "m", cm(e.target.value)))} />
          <div className="check-gq-seg check-gq-seg--one">{opt("모름", unknown)}</div>
        </div>
      ) : x.kind === "memo" ? (
        <div className="check-gq-memo">
          <TextField label="키 변화" placeholder="예: 1년에 5cm" value={answers.goalMemo?.[x.id] ?? ""} onChange={(e) => onChange(setGoalMemo(answers, x.id, e.target.value))} />
          <div className="check-gq-seg check-gq-seg--one">{opt("모름", unknown)}</div>
        </div>
      ) : (
        // 보기는 몇 개든 한 줄 (원문 v13.69R 화면에서 잼 · 사용자 결정(2026-12-30))
        <div className={`check-gq-seg check-gq-seg--c${options.length}`}>
          {options.map(([i, t]) => opt(t, i))}
        </div>
      )}
    </fieldset>
  );
}

/** 보기 가운데 하나 — 질문은 제목에 있으니 묶음 이름만 숨김 글로 */
function Answer({ legend, options, value, onPick, row }: { row?: boolean; legend: string; options: [string, number][]; value: number | null | undefined; onPick: (v: number) => void }) {
  return (
    <fieldset className="check-q">
      <legend className="ui-visually-hidden">{legend}</legend>
      <div className={row ? "check-rows check-rows--four" : "check-rows"}>
        {options.map(([t, v]) => (
          <Choice key={v} title={t} selected={value === v} onPick={() => onPick(v)} />
        ))}
      </div>
    </fieldset>
  );
}

/** 추가 안전 확인 — 질문 하나 (먹고 토함 · 피임약 · 주의력결핍 약) */
export function ExtraScreen({ screen, answers, onChange }: ScreenProps) {
  const x = extraList(answers).find((q) => q.id === screen.arg)!;
  return <Answer legend={x.q} options={x.options} value={extraVal(answers, x)} onPick={(v) => onChange(setExtra(answers, x.id, v as 0 | 1 | 2))} />;
}

/** 생리 양 — '없음'이 아니면 아래 '생리 자세히 · 시작일 · 색 · 덩어리' 줄과 남은 수 (원문 g6-more :36223). 누르면 남은 첫 화면으로.
 * '없음'을 고르면 생리 자세히 답은 지운다 (보내지 않을 답) */
export function MensScreen({ facts, answers, onChange, onGo }: ScreenProps & { onGo: (id: string) => void }) {
  const left = answers.mens != null && answers.mens >= 1 ? mensLeft(answers, facts.today) : null;
  const d = answers.mensDetail ?? {};
  const first = d.lmp == null ? "mens:lmp" : d.col == null ? "mens:col" : d.clot == null ? "mens:clot" : "mens:lmp";
  return (
    <div className="check-body">
      <Answer
        row
        legend="생리 양 · 지난 생리 기준"
        options={MENS_OPTIONS.map((t, i) => [t, i])}
        value={answers.mens}
        onPick={(v) => {
          const { mensDetail: _d, ...rest } = answers;
          onChange(v === 0 ? { ...rest, mens: v } : { ...answers, mens: v });
        }}
      />
      {left != null && (
        <button type="button" className={`check-mens-more${left ? "" : " check-mens-more--ok"}`} onClick={() => onGo(first)}>
          <span className="check-mens-more-title">
            생리 자세히 <small>· 시작일 · 색 · 덩어리</small>
          </span>
          <span className="check-mens-more-state">{left ? `${left}개 남음` : "입력 완료"}</span>
        </button>
      )}
    </div>
  );
}

/** 생리 자세히 — 질문 하나 (원문 서랍 :36252: 시작일은 날짜 + 모름, 색 · 덩어리는 보기) */
export function MensDetailScreen({ screen, facts, answers, onChange }: ScreenProps) {
  const d = answers.mensDetail ?? {};
  const set = (next: Partial<NonNullable<CheckAnswers["mensDetail"]>>) => onChange({ ...answers, mensDetail: { ...d, ...next } });
  if (screen.arg === "lmp") {
    const date = d.lmp && d.lmp !== "unknown" ? d.lmp : "";
    return (
      <div className="check-body">
        <div className="check-lmp">
          <TextField label="마지막 생리 시작일" type="date" max={facts.today} value={date} onChange={(e) => set({ lmp: e.target.value || undefined })} />
          <Chip selected={d.lmp === "unknown"} onChange={() => set({ lmp: d.lmp === "unknown" ? undefined : "unknown" })}>
            모름
          </Chip>
        </div>
      </div>
    );
  }
  const col = screen.arg === "col";
  return <Answer legend={col ? "생리혈 색" : "덩어리"} options={(col ? MENS_COLOR : MENS_CLOT).map((t, i) => [t, i])} value={col ? d.col : d.clot} onPick={(v) => set(col ? { col: v } : { clot: v })} />;
}

/** 임신 · 수유 질문 하나 (아니요 · 예 · 모름) */
export function PregScreen({ screen, facts, answers, onChange }: ScreenProps) {
  const q = pregAsked(facts.age, facts.sex, answers.preg).find((p) => p.id === screen.arg)!;
  return (
    <Answer
      legend={q.q}
      options={[["아니요", 0], ["예", 1], ["모름", 2]]}
      value={answers.preg[q.id]}
      onPick={(v) => onChange(setPreg(answers, q.id, v as 0 | 1 | 2))}
    />
  );
}

/** 몸 그림 화면(부위 고르기 · 다른 부위)에서 CheckPage로 옮겨 달라는 것 */
export interface BodyNav {
  /** 부위 화면으로 (답한 부위 고치기 · 새로 고른 부위) */
  onOpen: (ri: number) => void;
  /** '없어요 · 몸 그림 확인' · 고른 뒤 '불편한 곳이 없어요' (원문 b81None) — 고른 부위 · 답은 그대로 두고 넘어간다 */
  onNone: () => void;
}

/** 몸 그림 확인 칸 (원문 okInline :26909-26916) — 다음을 막지 않는다 (:27385). ok1은 답한 부위가 있을 때만 */
function OkChecks({ answers, onChange, ok1 }: { answers: CheckAnswers; onChange: ScreenProps["onChange"]; ok1: boolean }) {
  const set = (k: "ok1" | "ok2") => onChange({ ...answers, body: { ...answers.body, [k]: !answers.body[k] } });
  return (
    <div className="check-ok">
      {ok1 && <Checkbox label="표시된 부위와 답이 맞아요" checked={!!answers.body.ok1} onChange={() => set("ok1")} />}
      <Checkbox label="진단이 아닌 상담 참고임을 확인했어요" checked={!!answers.body.ok2} onChange={() => set("ok2")} />
    </div>
  );
}

/** 부위 줄 7개 — 원문 pieceRows (:22174 .b100-rl): 이름 + 답했으면 'n가지 답함' (마음은 그림에 없어 줄로만 고른다) */
function RegionRows({ answers, onTap }: { answers: CheckAnswers; onTap: (ri: number) => void }) {
  const done = doneRegions(answers);
  return (
    <fieldset className="check-q check-fig-rows">
      <legend className="ui-visually-hidden">부위</legend>
      {REGIONS.map((r) => {
        const on = answers.body.regions.includes(r.ri);
        const n = picksIn(answers, r.ri).length;
        return (
          <Chip key={r.ri} selected={on} onChange={() => onTap(r.ri)} className="check-fig-row">
            <span className="check-fig-row-text">
              <b>{r.t}</b>
              {on && done.includes(r.ri) && <span className="check-fig-row-done">{n ? `${n}가지 답함` : "답함"}</span>}
            </span>
          </Chip>
        );
      })}
    </fieldset>
  );
}

/** 부위 줄 · 조각을 누름 — 답한 부위는 지우지 않고 고치러 연다 (버그 고침 #132) */
const tapper = (answers: CheckAnswers, onChange: ScreenProps["onChange"], onOpen: BodyNav["onOpen"], mode: "pick" | "more") => (ri: number) => {
  const r = regionTap(answers, ri, mode);
  if (r.kind === "open") onOpen(ri);
  else onChange(r.answers);
};

/** 고민 분야로 시작했을 때 '앞에서 답한 불편 n개' — 부위마다 가장 센 칸 한 줄 (원문 v1.5 preMap :59165-59200) */
function PreList({ answers }: { answers: CheckAnswers }) {
  const pre = preList(answers);
  if (!pre.rows.length) return null;
  return (
    <div className="check-pre">
      <b>앞에서 답한 불편 {pre.n}개</b>
      {pre.rows.map((x) => (
        <span key={x.ri} style={{ ["--pz" as string]: x.color }}>
          <i aria-hidden="true" />
          {REGIONS[x.ri].t} · {x.t}
          {x.value ? ` · ${x.value}/10` : ""}
        </span>
      ))}
      <small>이미 답한 곳이에요 · 그 밖에 불편한 곳만 더 골라 주세요</small>
    </div>
  );
}

/** 그림 상태 + 분야 체크 답 색 (고민 분야로 시작) */
function partsWithPre(answers: CheckAnswers, mode: "pick" | "more") {
  const parts = figureParts(answers, mode);
  for (const x of preList(answers).rows) for (const p of FIG_PARTS) if (p.ri === x.ri && !parts[p.k].color) parts[p.k] = { ...parts[p.k], tint: x.color };
  return parts;
}

/** 어디가 불편하세요? — 원문 b81 'body' (:22174-22178 · 최종 모양 G-ik4 :35580-35612): 왼쪽 몸 그림 · 오른쪽 부위 줄 */
export function BodyScreen({ facts, answers, onChange, onOpen, onNone }: ScreenProps & BodyNav) {
  const noneLabel = facts.branch === "goal" ? "더 이상 불편한 곳이 없어요" : "불편한 곳 없어요";
  const noneHint = "아픈 곳이 없다면 이것만 누르고 다음으로"; // 원문은 두 문 모두 같은 글 (화면 덤프 ik-k10)
  const hintId = useId();
  const tap = tapper(answers, onChange, onOpen, "pick");
  const picked = answers.body.regions.length > 0;
  return (
    <div className="check-body">
      <div className="check-fig">
        <BodyFigure parts={partsWithPre(answers, "pick")} onPick={tap} />
        <RegionRows answers={answers} onTap={tap} />
      </div>
      <PreList answers={answers} />
      {picked ? (
        <button type="button" className="ui-btn ui-btn--secondary ui-btn--block check-fig-none" onClick={onNone}>
          불편한 곳이 없어요
        </button>
      ) : (
        <>
        <div className="check-none">
          <Chip selected={answers.body.none} onChange={() => onChange(setNone(answers))} className="check-none-btn" aria-label={noneLabel} aria-describedby={hintId}>
            <span className="check-none-t">{noneLabel}</span>
            <span id={hintId} className="check-q-sub">
              {noneHint}
            </span>
          </Chip>
        </div>
        <OkChecks answers={answers} onChange={onChange} ok1={false} />
        </>
      )}
    </div>
  );
}

/** 다른 부위는 어떠세요? — 원문 b81 'more' (:22174-22178): 답한 조각은 강도 색, 자주 놓치는 것, 없어요 · 몸 그림 확인 */
export function MoreScreen({ facts, answers, onChange, onOpen, onMiss, onNone }: ScreenProps & BodyNav & { onMiss: (ri: number, q: string) => void }) {
  const tap = tapper(answers, onChange, onOpen, "more");
  const undone = undoneRegions(answers).length > 0;
  const missId = useId();
  return (
    <div className="check-body">
      <h2 className="check-more-title">다른 부위는 어떠세요?</h2>
      <div className="check-fig check-fig--more">
        <BodyFigure parts={partsWithPre(answers, "more")} onPick={tap} />
        <RegionRows answers={answers} onTap={tap} />
      </div>
      <div className="check-miss" role="group" aria-labelledby={missId}>
        <b id={missId}>자주 놓치는 것</b>
        <div className="check-miss-chips">
          {missedFor(facts.sex).map((m) => (
            <Chip key={m.t} selected={false} onChange={() => onMiss(m.ri, m.q)} className="check-miss-chip">
              {m.t}
            </Chip>
          ))}
        </div>
      </div>
      {/* 새로 고른 부위가 있으면 '없어요 · 몸 그림 확인', 없으면 확인 칸 (원문 okInline은 아래 단추가 b81None일 때만) */}
      {undone ? (
        <button type="button" className="ui-btn ui-btn--secondary ui-btn--block check-fig-none" onClick={onNone}>
          없어요 · 몸 그림 확인
        </button>
      ) : (
        <OkChecks answers={answers} onChange={onChange} ok1={doneRegions(answers).length > 0 && pickedIds(answers).length > 0} />
      )}
    </div>
  );
}

/** 강도 색 범례 (원문 legend :22145 · 최종 모양 :35690-35695 — '없음' 칸은 숨김, 10칸 막대 한 줄 + 양 끝 글) */
function HeatLegend() {
  return (
    <div className="check-legend" role="img" aria-label="강도 색 범례 · 1 가벼움 ~ 10 견디기 힘듦">
      <span className="check-legend-sw" aria-hidden="true">
        {FIG_HEAT.map((c, i) => (
          <i key={i} style={{ background: c }} />
        ))}
      </span>
      <span className="check-legend-ends" aria-hidden="true">
        <em>1 가벼움</em>
        <em>10 견디기 힘듦</em>
      </span>
    </div>
  );
}

/**
 * 몸 그림 확인 '이렇게 보낼게요' (#134, 원문 b81 'map' :22194-22200 · 최종 꾸밈 decoOk :35774-35787 · 모양 :35670-35697).
 * 강도 색 몸 그림(누르면 그 부위를 고치러) · 부위 줄(조각 이름 · 막대 · 가장 센 값) · 앞에서 답한 불편 · 범례 · 확인 칸 2개.
 * confirmed(원문 b.done): 마친 확인이면 '확인했어요 · 아래 ‘다음’을 눌러 주세요', 고치고 돌아왔으면 '다른 부위 더 고르기'(아래 단추는 '확인했어요')
 */
export function MapScreen({ answers, onChange, onOpen, onMore, confirmed }: ScreenProps & { onOpen: (ri: number) => void; onMore: () => void; confirmed: boolean }) {
  const { rows, empty } = mapRows(answers);
  return (
    <div className="check-body">
      <div className="check-map-h">
        <h2 className="check-more-title">이렇게 보낼게요</h2>
        <p className="check-map-sub">부위를 누르면 답을 고칠 수 있어요</p>
      </div>
      <div className="check-fig check-fig--map">
        <BodyFigure parts={partsWithPre(answers, "more")} onPick={onOpen} />
        <div className="check-map-sum" data-n={rows.length > 4 ? "many" : "few"}>
          {rows.map((r) => (
            <button
              key={r.ri}
              type="button"
              className="check-map-row"
              aria-label={r.value ? `${r.name} 가장 센 값 ${r.value} · 눌러서 답 고치기` : `${r.name} · 눌러서 답 고치기`}
              onClick={() => onOpen(r.ri)}
            >
              <b>
                {r.name}
                {r.region && <small>{r.region}</small>}
              </b>
              {r.value != null && (
                <span aria-hidden="true">
                  <em className="check-map-trk">
                    <i style={{ width: `${r.value * 10}%`, background: heatOf(r.value) }} />
                  </em>
                  <b className={r.value >= 7 ? "check-map-v is-hi" : "check-map-v"}>
                    {r.value}
                  </b>
                </span>
              )}
            </button>
          ))}
          {empty.length > 0 && <p className="check-map-empty">{empty.map((ri) => REGIONS[ri].t).join(" · ")} · 고른 증상 없음</p>}
        </div>
      </div>
      <PreList answers={answers} />
      <HeatLegend />
      <OkChecks answers={answers} onChange={onChange} ok1 />
      {confirmed ? (
        <p className="check-map-done">확인했어요 · 아래 ‘다음’을 눌러 주세요</p>
      ) : (
        <button type="button" className="ui-btn ui-btn--secondary ui-btn--block check-map-more" onClick={onMore}>
          다른 부위 더 고르기
        </button>
      )}
    </div>
  );
}

/**
 * 부위 화면 — 증상 찾기(원문 :22180) + 찾는 동안은 결과만, 아니면 자주 고르는 증상 · 묶음.
 * 찾는 글 · '많이 고른' 더하기는 화면 사이에 이어지는 값이라 CheckPage가 들고 있다(bodySession.ts — 이전으로 가도 남고, 부위를 끝내면 비움).
 */
export function RegionScreen(props: ScreenProps & RegionExtra) {
  return <RegionBody key={props.screen.id} {...props} />;
}

interface RegionExtra {
  q: string;
  onQ: (q: string) => void;
  popAdds: PopAdds;
}

function RegionBody({ screen, facts, answers, onChange, q, onQ, popAdds }: ScreenProps & RegionExtra) {
  const ri = Number(screen.arg);
  const picked = Object.keys(answers.body.picks);
  const hits = searchSyms(ri, facts.sex, q, picked, popAdds);
  const lineId = useId();
  const top = topOf(ri, facts.sex, picked, popAdds);
  const groups = groupsOf(ri, facts.sex, picked, popAdds);
  // 펼친 묶음 · 묶음마다 보는 쪽 (원문 gx146 :25660 · g4pg :35760 — 이 부위 화면 상태).
  // 한 번에 한 묶음만 그 자리에서 펼친다 — 원문 G-ik4(:35631)처럼 다른 칸을 숨기면 다른 화면으로 넘어간 줄 안다 (사용자 결정 2026-12-21)
  const [open, setOpen] = useState<string | null>(null);
  const [pages, setPages] = useState<Readonly<Record<string, number>>>({});
  const toggle = (g: string, on: boolean) => setOpen((cur) => (on ? g : cur === g ? null : cur));
  const chip = (id: string, t: string) => (
    <Chip key={id} className="check-sym" selected={!!answers.body.picks[id]} onChange={() => onChange(togglePick(answers, id))}>
      {t}
    </Chip>
  );
  // 순서 (사용자 결정 2026-12-21): 찾기 칸 → 자주 고르는 증상(작은 소제목) → 증상 전체 보기 줄 → 목록에 없는 증상 적기 줄.
  // 바로 진료 상자와 그 안내(부위 · 몸 그림 확인 · 마지막 확인)는 원문 v12.72(:27856)대로 손님 화면에서 숨긴다 (사용자 결정(2026-12-30))
  // '이 부위 빼기'는 아래 [증상 없음]과 뜻이 겹쳐 뺐다 — 고른 증상 없이 [증상 없음]이면 그 부위를 마친 것으로 둔다.
  // 소제목은 큰 제목과 겨루지 않게 작게, '더 찾아보기' 소제목은 지움 (줄 하나뿐이라)
  return (
    <div className="check-body check-region">
      <label className="check-search">
        <span className="check-search-icon" aria-hidden="true">
          ⌕
        </span>
        <input
          type="search"
          className="ui-field-input check-search-input"
          aria-label={SEARCH_LABEL}
          aria-describedby={lineId}
          placeholder={searchPlaceholder(ri)}
          value={q}
          onChange={(e) => onQ(e.target.value)}
        />
      </label>
      {/* 결과 줄 알림 자리는 늘 두고 글만 바꾼다 (화면 읽기 프로그램이 바뀐 글을 읽게) */}
      <p id={lineId} className={hits ? "check-q-sub check-search-line" : "ui-visually-hidden"} aria-live="polite">
        {hits ? searchLine(q, hits.length) : ""}
      </p>
      {hits ? (
        hits.length > 0 && <div className="check-chips check-chips--sym">{hits.map((s) => chip(s.id, s.t))}</div>
      ) : (
        <fieldset className="check-q check-sym-top">
          <legend className="check-q-legend check-sec">자주 고르는 증상</legend>
          <div className="check-chips check-chips--sym">{top.map((s) => chip(s.id, s.t))}</div>
        </fieldset>
      )}
      {!hits && (
        <div className="check-groups">
          {groups.map((g) => {
            const n = g.items.filter((s) => answers.body.picks[s.id]).length;
            // 14개씩 쪽 나누기 (원문 decoSym :35761-35771 — 이전 쪽 · n / m · 다음 쪽, 끝에서는 단추를 막음)
            const tot = Math.ceil(g.items.length / GROUP_PAGE);
            const pg = Math.min(tot - 1, pages[g.g] ?? 0);
            const turn = (d: number) => setPages((cur) => ({ ...cur, [g.g]: Math.max(0, Math.min(tot - 1, pg + d)) }));
            return (
              <details key={g.g} className="check-group" open={open === g.g} onToggle={(e) => toggle(g.g, e.currentTarget.open)}>
                <summary>
                  {/* 묶음이 하나면 부위 이름을 되풀이하지 않고 '증상 전체 보기' (사용자 결정 2026-12-21) */}
                  <span className="ui-visually-hidden">
                    {groups.length === 1 ? "증상 전체 보기" : g.g} · {g.items.length}개{n ? ` · ${n}개 고름` : ""}
                  </span>
                  {/* 보이는 꼴은 원문 .b81-gh: 이름 ─ 개수(고르면 ✓ n개) · 펼치면 '접기 ▴' (사용자 결정(2026-12-30)) */}
                  <b aria-hidden="true">{groups.length === 1 ? "증상 전체 보기" : g.g}</b>
                  <span className={n ? "check-group-n is-on" : "check-group-n"} aria-hidden="true">
                    {n ? `✓ ${n}개` : g.items.length}
                  </span>
                  {open === g.g && (
                    <i className="check-group-fold" aria-hidden="true">
                      접기 ▴
                    </i>
                  )}
                </summary>
                <div className="check-chips check-chips--sym">{g.items.slice(pg * GROUP_PAGE, (pg + 1) * GROUP_PAGE).map((s) => chip(s.id, s.t))}</div>
                {tot > 1 && (
                  <div className="check-pager">
                    <button type="button" className="ui-btn ui-btn--secondary" disabled={pg === 0} onClick={() => turn(-1)}>
                      이전 쪽
                    </button>
                    <span>
                      {pg + 1} / {tot}
                    </span>
                    <button type="button" className="ui-btn ui-btn--secondary" disabled={pg === tot - 1} onClick={() => turn(1)}>
                      다음 쪽
                    </button>
                  </div>
                )}
              </details>
            );
          })}
        </div>
      )}
      <EtcField ri={ri} answers={answers} onChange={onChange} />
    </div>
  );
}

const QUESTIONS: Record<string, { legend: string; sub?: string; key: "since" | "days" | "intensity" | "direction" | "shape"; options: [number, string][]; scale?: boolean }> = {
  // 원문 b81 ask 질문 (:22186-22193, 화면 덤프 ik-k10-ask)
  since: { legend: "언제부터", key: "since", options: indexed(SINCE) },
  days: { legend: "지난 7일 중 며칠 있었나요? (대략이면 돼요)", key: "days", options: DAYS },
  sev: {
    legend: "얼마나 불편했나요 · 있었던 날 기준",
    key: "intensity",
    options: Array.from({ length: 10 }, (_, i) => [i + 1, String(i + 1)] as [number, string]),
    scale: true,
  },
  dir: { legend: "어느 쪽인가요?", key: "direction", options: indexed(A01O) },
  shape: { legend: "대변 모양은 주로 어떤가요?", key: "shape", options: indexed(A02O) },
};

export const isSymptomStep = (step: string) => step in QUESTIONS || step === "tod";

/** 하루 중 언제 · 여러 개 (원문 :22189 · '때 없음'은 혼자 :22217) */
function TodQuestion({ id, answers, onChange }: { id: string; answers: CheckAnswers; onChange: ScreenProps["onChange"] }) {
  const cur = answers.body.picks[id]?.tod ?? [];
  return (
    <fieldset className="check-q">
      <legend className="check-q-legend">하루 중 언제 · 여러 개</legend>
      <div className="check-chips">
        {TOD.map((t, i) => (
          <Chip key={i} selected={cur.includes(i)} onChange={() => onChange(toggleTod(answers, id, i))}>
            {t}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

export function SymptomScreen({ screen, answers, onChange }: ScreenProps) {
  const id = screen.arg!;
  if (screen.step === "tod") return <TodQuestion key={screen.id} id={id} answers={answers} onChange={onChange} />;
  const q = QUESTIONS[screen.step];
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

/** 분야 체크로 고른 증상 하나의 질문을 한 화면에 (원문 L1 pdeep :32807 — 언제부터 · 며칠 · 얼마나 · 사용자 결정 2026-12-21).
 *  보기는 질문마다 한 줄: 언제부터 5칸 · 며칠 4칸 · 얼마나 1~10은 10칸 (원문 .l1p-o · 사용자 결정(2026-12-30)).
 *  질문 번호는 붙이지 않는다 — 화면마다 1부터 다시 세면 같은 설문이 되풀이되는 것처럼 보임. 막지 않는 '언제부터'는 '선택'으로 보인다.
 *  추위 · 더위 방향 · 대변 모양(넷째 질문)은 같은 증상의 다음 화면(id ':more'). 증상 이름은 화면 제목(h1) */
const DEEP_COLS: Record<string, number> = { since: 5, days: 4, sev: 10 };
/** 몸 그림에서 고른 증상은 원문 b81 ask 꼴: 얼마나는 5칸 두 줄 */
const BODY_COLS: Record<string, number> = { ...DEEP_COLS, sev: 5 };
/** 분야로 고른 증상은 질문 옆에 작은 글 (원문 .l1p-qt) */
const DEEP_Q: Record<string, [string, string]> = {
  days: ["지난 7일 중 며칠 있었나요?", "대략이면 돼요"],
  sev: ["얼마나 불편했나요?", "있었던 날 기준"],
};
export function DeepScreen({ screen, answers, onChange }: ScreenProps) {
  const id = screen.arg!;
  const steps = screen.id.endsWith(":more") ? (id === COLD_HOT ? ["dir"] : ["shape"]) : ["since", "days", "sev"];
  const endsId = useId();
  return (
    <div className={screen.region == null ? "check-body check-deep check-deep--goal" : "check-body check-deep check-deep--body"}>
      {steps.map((st) => {
        const q = QUESTIONS[st];
        const v = answers.body.picks[id]?.[q.key];
        const small = screen.region == null ? DEEP_Q[st] : undefined;
        const cols = (screen.region == null ? DEEP_COLS : BODY_COLS)[st] ?? segCols(q.options.map(([, t]) => t));
        return (
          <fieldset key={`${screen.id}:${st}`} className="check-q check-gq" aria-describedby={q.scale ? endsId : undefined}>
            <legend className="check-gq-q">
              {small ? small[0] : q.legend}
              {small && (
                <>
                  {" "}
                  <small>{small[1]}</small>
                </>
              )}
              {st === "since" && <span className="check-gq-optional"> (선택)</span>}
            </legend>
            <div className={`check-gq-seg check-gq-seg--c${cols}`}>
              {q.options.map(([val, t]) => (
                <button key={val} type="button" className={`check-gq-opt${q.scale ? " check-gq-opt--num" : ""}`} aria-pressed={v === val} onClick={() => onChange(answerPick(answers, id, { [q.key]: val }))}>
                  {!q.scale && <span className="check-gq-dot" aria-hidden="true" />}
                  {t}
                </button>
              ))}
            </div>
            {q.scale && (
              <p id={endsId} className="check-q-ends">
                <span>1 아주 가벼움</span>
                <span>10 견디기 힘듦</span>
              </p>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}

export function PriScreen({ answers, onChange }: ScreenProps) {
  const ids = bySev(answers);
  // 원문 화면 ik-pri: 센 순서 막대 줄 (몸 그림 확인과 같은 줄 — 이름 · 부위 · 막대 · 값)
  return (
    <div className="check-body">
      <fieldset className="check-q">
        <legend className="ui-visually-hidden">가장 불편한 것 하나</legend>
        <p className="check-q-sub">막대가 길수록 더 불편해요 · 센 순서</p>
        <div className="check-map-sum check-pri">
          {ids.map((id) => {
            const v = answers.body.picks[id].intensity;
            const on = answers.priority?.id === id;
            return (
              <button
                key={id}
                type="button"
                className="check-map-row"
                aria-pressed={on}
                aria-label={`${SYM_BY_ID[id].t} · ${REGIONS[regionOf(id)].t} · 강도 ${v ?? "—"}`}
                onClick={() => onChange(choosePri(answers, id))}
              >
                <b>
                  {on && <span aria-hidden="true">✓</span>}
                  {SYM_BY_ID[id].t}
                  <small>{REGIONS[regionOf(id)].t}</small>
                </b>
                {v != null && (
                  <span aria-hidden="true">
                    <em className="check-map-trk">
                      <i style={{ width: `${v * 10}%`, background: heatOf(v) }} />
                    </em>
                    <b className={v >= 7 ? "check-map-v is-hi" : "check-map-v"}>{v}</b>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>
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
    v.intensity != null ? `강도 ${v.intensity}` : null,
    v.direction != null ? A01O[v.direction] : null,
    v.shape != null ? `대변 ${A02O[v.shape]}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

const REVIEW_ICON: Record<ReviewIcon, string> = {
  // 원문 아이콘 경로 (IC :2669 · 'pill' · 'search'는 화면에서 그려진 경로)
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 4.5-6 8-6s6.5 2 8 6",
  doc: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7",
  pin: "M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  check: "M5 12l5 5 9-10",
  leaf: "M4 20C4 10 12 4 20 4c0 8-6 16-16 16zM6 18c4-4 7-8 11-12",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  pill: "M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 10l7 7",
  hand: "M7 12V6a1.5 1.5 0 0 1 3 0v5V4a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v8c0 5-3 8-6 8s-5-2-6-4l-2-4a1.5 1.5 0 0 1 2.6-1.5z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  flask: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3",
  chart: "M4 20V10M10 20V4M16 20v-8M22 20H2",
  redo: "M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4",
  search: "M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4.2-4.2",
};
const Ico = ({ d, size }: { d: string; size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** 채움 고리 — 칸마다 한 조각 (원문 ringSVG :36440 · 빈 칸 조각 :54382-54395: 필수는 경고색, 아니면 회색) */
function ReviewRing({ cells, filled }: { cells: ReviewCell[]; filled: number }) {
  const size = 96, c = size / 2, sw = 11, r = c - sw / 2 - 1, n = cells.length, gap = n > 1 ? 6 : 0;
  const pt = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  };
  return (
    <span className="check-rv-ring" role="img" aria-label={`${n}칸 중 ${filled}칸 채움`}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        {cells.map((it, i) => {
          const a0 = (i * 360) / n + gap / 2, a1 = ((i + 1) * 360) / n - gap / 2;
          const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
          const d = `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
          return it.empty ? (
            <g key={i} className={it.must ? "is-must" : "is-empty"}>
              <path d={d} strokeWidth={sw} fill="none" />
              <path d={d} strokeWidth={sw - 4} fill="none" className="check-rv-ring-in" />
            </g>
          ) : (
            <path key={i} d={d} strokeWidth={sw} fill="none" className="is-on" />
          );
        })}
      </svg>
      <span className="check-rv-ring-count" aria-hidden="true">
        <b>{filled}</b>
        <small>/{n}</small>
      </span>
    </span>
  );
}

/**
 * 마지막으로 확인해 주세요 — 원문 점검판 (사용자 결정 2026-12-18, G-ik7 postReview :36453-36495 + 덮어쓰기 :53548-53573 · :54330-54405).
 * 위: 채움 고리 · '모두 채웠어요' | '빈 칸 n개' · 예약 줄 · 안내 / 아래: 3열 칸(아이콘 · 표시 · 이름 · 값), 누르면 그 화면으로.
 */
export function ReviewScreen({ facts, onEdit, booking }: Omit<ScreenProps, "answers" | "onChange" | "screen"> & { onEdit: (screenId: string) => void; booking?: string }) {
  const b = reviewBoard(facts);
  return (
    <div className="check-body check-rv">
      <section className="check-rv-hd">
        <ReviewRing cells={b.cells} filled={b.filled} />
        <div className="check-rv-head">
          <b className={b.filled === b.cells.length ? "check-rv-big is-ok" : "check-rv-big"}>
            <i aria-hidden="true">{b.filled === b.cells.length ? <Ico d={REVIEW_ICON.check} size={16} /> : "!"}</i>
            {b.title}
          </b>
          {booking && <span className="check-rv-bk">{booking}</span>}
          {b.note && <span className="check-rv-note">{b.note}</span>}
        </div>
      </section>
      {b.mustNote && <p className="check-rv-must">{b.mustNote}</p>}
      <div className="check-rv-board" role="group" aria-label="마지막 확인 점검판">
        {b.board.map((c) => (
          <button
            key={c.label}
            type="button"
            className={["check-rv-c", c.empty ? "is-empty" : c.warn ? "is-warn" : "is-on", c.must ? "is-must" : "", c.wide ? "is-wide" : ""].filter(Boolean).join(" ")}
            aria-label={`${c.label} · ${c.text.replace(/\n/g, " ")} · 눌러서 고치기`}
            onClick={() => onEdit(c.edit)}
          >
            <span className="check-rv-ci" aria-hidden="true">
              <Ico d={REVIEW_ICON[c.icon]} size={18} />
            </span>
            <i className="check-rv-mark" aria-hidden="true">
              {c.empty ? (c.must ? "!" : "") : c.warn ? "!" : <Ico d={REVIEW_ICON.check} size={14} />}
            </i>
            <span className="check-rv-label" aria-hidden="true">
              {c.label}
            </span>
            <span className="check-rv-value" aria-hidden="true">
              {c.text.split("\n").map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
