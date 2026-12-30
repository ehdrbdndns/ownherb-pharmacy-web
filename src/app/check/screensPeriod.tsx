// 생리 · 임신 · 수유(원문 v13.69R dxf)와 추가 안전 확인(원문 f5x) — 원문처럼 각각 한 화면 (사용자 결정(2026-12-30))
import { useCallback, useState } from "react";
import type { CheckAnswers } from "../../api/types";
import { Chip, Sheet } from "../../ui";
import { setExtra } from "../../rules/check/goalCheckLink";
import { MENS_CLOT, MENS_COLOR, MENS_OPTIONS, extraList, extraVal, pregAsked, setPreg } from "../../rules/check/goals";
import { mensLeft } from "../../rules/check/order";
import { AskDots, AskRows } from "./AskRows";
import { Choice, type ScreenProps } from "./screens";
import { SheetPicks, sheetFoot } from "./screensLife";

/** 추가 안전 확인 — 질문 아래에 보기가 한 줄. '예'도 빨간 칸이 아니라 청록 글자와 아래 선 (원문 .f5x .g6-tg) */
export function ExtraScreen({ answers, onChange }: ScreenProps) {
  return (
    <div className="check-body check-extra">
      {extraList(answers).map((x) => (
        <fieldset key={x.id} className="check-q">
          <legend className="ui-visually-hidden">{x.q}</legend>
          <div className="check-extra-row">
            <p className="check-extra-q" aria-hidden="true">
              {x.q}
            </p>
            <div className="check-extra-opts">
              {x.options.map(([t, v]) => (
                <Chip key={v} selected={extraVal(answers, x) === v} onChange={() => onChange(setExtra(answers, x.id, v))}>
                  {t}
                </Chip>
              ))}
            </div>
          </div>
        </fieldset>
      ))}
    </div>
  );
}

/** 생리 양 → '생리 자세히' 줄과 창(시작일 · 색 · 덩어리) → 임신 · 수유 줄들. 생리 '없음'이면 자세히 답은 지운다 (보내지 않을 답) */
export function MensScreen({ facts, answers, onChange }: ScreenProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const has = answers.mens != null && answers.mens > 0;
  const left = has ? mensLeft(answers, facts.today) : 0;
  const pickMens = (v: number) => {
    const { mensDetail, ...rest } = answers;
    onChange(v === 0 ? { ...rest, mens: v } : { ...answers, mens: v });
    if (v > 0 && mensLeft(answers, facts.today)) setOpen(true); // 남은 것이 있을 때만 저절로 열린다 (원문 ACT.mens162)
  };
  const asked = pregAsked(facts.age, facts.sex, answers.preg);
  const rows = asked.map((p) => ({ k: p.id, q: p.q, val: answers.preg[p.id] }));
  const answer = (k: string, v: 0 | 1 | 2) => onChange(setPreg(answers, asked.find((p) => p.id === k)!.id, v));
  const allNo = () => onChange(asked.filter((p) => answers.preg[p.id] == null).reduce((a, p) => setPreg(a, p.id, 0), answers));
  return (
    <>
      <div className="check-body check-period">
        <fieldset className="check-q">
          <legend className="check-period-h check-period-h--end">
            생리 양 <small>· 지난 생리 기준</small>
          </legend>
          <div className="check-rows check-rows--four">
            {MENS_OPTIONS.map((t, i) => (
              <Choice key={t} title={t} selected={answers.mens === i} onPick={() => pickMens(i)} />
            ))}
          </div>
        </fieldset>
        {has && (
          <button type="button" className="check-mens-more" data-left={left || undefined} onClick={() => setOpen(true)}>
            <span className="check-mens-more-title">
              생리 자세히 <small>· 시작일 · 색 · 덩어리</small>
            </span>
            <span className="check-mens-more-state">{left ? `${left}개 남음` : "입력 완료"}</span>
          </button>
        )}
        <section className="check-safe check-period-preg" aria-labelledby="check-preg-h">
          <div className="check-title-row">
            <h2 id="check-preg-h" className="check-period-h">
              임신 · 수유
            </h2>
            <AskDots name="임신 · 수유" rows={rows} />
          </div>
          <AskRows rows={rows} onAnswer={answer} onAllNo={allNo} />
        </section>
      </div>
      {open && <MensSheet answers={answers} today={facts.today} onChange={onChange} onClose={close} />}
    </>
  );
}

/** 생리 자세히 창 (원문 drawerHTML 'mens' :36666) */
function MensSheet({ answers, today, onChange, onClose }: { answers: CheckAnswers; today: string; onChange: ScreenProps["onChange"]; onClose: () => void }) {
  const d = answers.mensDetail ?? {};
  const set = (next: Partial<NonNullable<CheckAnswers["mensDetail"]>>) => onChange({ ...answers, mensDetail: { ...d, ...next } });
  const unknown = d.lmp === "unknown";
  return (
    <Sheet title="생리 자세히" onClose={onClose} foot={sheetFoot(onClose)}>
      <fieldset className="check-sub-q">
        <legend>
          마지막 생리 시작일 <small>· 모르면 ‘모름’</small>
        </legend>
        <div className="check-lmp">
          <input className="ui-field-input" type="date" aria-label="마지막 생리 시작일" max={today} value={unknown ? "" : (d.lmp ?? "")} onChange={(e) => set({ lmp: e.target.value || undefined })} />
          <button type="button" className="check-sub-opt" aria-pressed={unknown} onClick={() => set({ lmp: unknown ? undefined : "unknown" })}>
            모름
          </button>
        </div>
      </fieldset>
      <SheetPicks q="생리혈 색" options={MENS_COLOR.map((t, i) => [i, t] as const)} on={(i) => d.col === i} onPick={(col) => set({ col })} />
      <SheetPicks q="덩어리" options={MENS_CLOT.map((t, i) => [i, t] as const)} on={(i) => d.clot === i} onPick={(clot) => set({ clot })} />
    </Sheet>
  );
}
