// ① 상담 전 체크 한 장 — '고른 증상 자세히' (언제부터 5칸 · 지난 7일 중 며칠 · 1~10, 답해야 다음).
// 근거: 새 기준 N:32807-32811 · N:55908 (노트 01). 체크는 모든 크기에서 가운데 한 칸.
import { useId, useState } from "react";
import { Button, Card, Chip } from "../../ui";

const SYMPTOMS = ["두통", "속쓰림", "잠들기 어려움"] as const;
type Kind = "since" | "days" | "sev";
const KINDS: Kind[] = ["since", "days", "sev"];
const Q: Record<Kind, { label: string; options: string[] }> = {
  since: { label: "언제부터 그랬나요?", options: ["1주 안", "1달 안", "3달 안", "1년 안", "1년 넘게"] },
  days: { label: "지난 7일 가운데 며칠 그랬나요?", options: ["1~2일", "3~4일", "5~6일", "매일"] },
  sev: { label: "있었던 날, 얼마나 불편했나요?", options: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] },
};
type Answers = Record<string, number | undefined>;
const key = (s: string, k: Kind) => `${s}:${k}`;
/** 두통은 다 답함 · 속쓰림은 하나 · 잠들기 어려움은 아직 */
const START: Answers = { [key("두통", "since")]: 2, [key("두통", "days")]: 1, [key("두통", "sev")]: 5, [key("속쓰림", "since")]: 1 };
const missing = (a: Answers, s?: string) =>
  SYMPTOMS.filter((x) => !s || x === s).flatMap((x) => KINDS.filter((k) => a[key(x, k)] == null)).length;

function useAnswers() {
  const [a, setA] = useState<Answers>(START);
  return [a, (s: string, k: Kind, v: number) => setA((p) => ({ ...p, [key(s, k)]: v }))] as const;
}

/** 질문 하나: 고르는 칩 묶음. rows = 줄마다 하나(크게) */
function Question({ kind, value, onPick, layout = "chips", heading }: { kind: Kind; value?: number; onPick: (v: number) => void; layout?: "chips" | "rows"; heading?: boolean }) {
  const q = Q[kind];
  const id = useId();
  return (
    <fieldset className="mk-q" aria-describedby={kind === "sev" ? id : undefined}>
      <legend className={heading ? "mk-q-legend mk-q-legend--big" : "mk-q-legend"}>{q.label}</legend>
      <div className={kind === "sev" ? "mk-q-scale" : layout === "rows" ? "mk-q-rows" : "ui-row"}>
        {q.options.map((o, i) => (
          <Chip key={o} selected={value === i} onChange={() => onPick(i)} className={layout === "rows" && kind !== "sev" ? "mk-choice" : undefined}>
            {o}
          </Chip>
        ))}
      </div>
      {kind === "sev" && (
        <p id={id} className="mk-q-ends">
          <span>1 아주 가벼움</span>
          <span>10 견디기 힘듦</span>
        </p>
      )}
    </fieldset>
  );
}

function CheckHead({ step, title, lead }: { step: string; title: string; lead: string }) {
  return (
    <header className="mk-check-head">
      <div className="mk-check-bar">
        <Button variant="quiet">‹ 이전</Button>
        <span className="mk-muted">{step}</span>
      </div>
      <h1>{title}</h1>
      <p className="mk-muted">{lead}</p>
    </header>
  );
}

function NextBar({ left, label = "다음" }: { left: number; label?: string }) {
  return (
    <footer className="mk-check-foot">
      {left > 0 && <p className="mk-muted">남은 질문 {left}개에 답하면 넘어갈 수 있어요.</p>}
      <Button block disabled={left > 0} aria-label={left > 0 ? `${label} (남은 질문 ${left}개)` : label}>
        {label}
      </Button>
    </footer>
  );
}

/** ①-A 한 문항씩: 한 화면에 질문 하나만, 크게 */
export function CheckOneByOne() {
  const [a, pick] = useAnswers();
  const all = SYMPTOMS.flatMap((s) => KINDS.map((k) => ({ s, k })));
  const [i, setI] = useState(4); // 속쓰림 · 며칠
  const cur = all[i];
  const answered = a[key(cur.s, cur.k)] != null;
  return (
    <div className="mk-check">
      <header className="mk-check-head">
        <div className="mk-check-bar">
          <Button variant="quiet" onClick={() => setI((n) => Math.max(0, n - 1))}>
            ‹ 이전
          </Button>
          <span className="mk-muted">
            질문 {i + 1} / {all.length}
          </span>
        </div>
        <div className="mk-progress-track" aria-hidden="true">
          <div className="mk-progress-fill" style={{ width: `${Math.round(((i + 1) / all.length) * 100)}%` }} />
        </div>
        <p className="mk-eyebrow">
          고른 증상 {SYMPTOMS.indexOf(cur.s) + 1} / {SYMPTOMS.length}
        </p>
        <h1 className="mk-display-title">{cur.s}</h1>
      </header>
      <Question kind={cur.k} value={a[key(cur.s, cur.k)]} onPick={(v) => pick(cur.s, cur.k, v)} layout="rows" heading />
      <footer className="mk-check-foot">
        {!answered && <p className="mk-muted">하나를 고르면 다음 질문으로 가요.</p>}
        <Button block disabled={!answered} onClick={() => setI((n) => Math.min(all.length - 1, n + 1))} aria-label={answered ? "다음" : "다음 (먼저 하나를 골라 주세요)"}>
          다음
        </Button>
      </footer>
    </div>
  );
}

/** ①-B 증상 카드 쌓기: 고른 증상마다 카드 하나, 한 화면에서 내려가며 답함 */
export function CheckCardStack() {
  const [a, pick] = useAnswers();
  return (
    <div className="mk-check">
      <CheckHead step="5 / 12단계" title="고른 증상 자세히" lead="고르신 증상 3가지를 하나씩 알려 주세요." />
      <div className="ui-stack">
        {SYMPTOMS.map((s) => {
          const left = missing(a, s);
          return (
            <Card key={s} title={s} className="mk-sym-card">
              <p className={left ? "mk-sym-status" : "mk-sym-status mk-sym-status--done"}>{left ? `남은 질문 ${left}개` : "✓ 다 답했어요"}</p>
              <div className="ui-stack">
                {KINDS.map((k) => (
                  <Question key={k} kind={k} value={a[key(s, k)]} onPick={(v) => pick(s, k, v)} />
                ))}
              </div>
            </Card>
          );
        })}
      </div>
      <NextBar left={missing(a)} />
    </div>
  );
}

/** ①-C 증상별 탭: 위 탭에서 증상을 고르고, 그 증상의 세 질문만 봄 */
export function CheckTabs() {
  const [a, pick] = useAnswers();
  const [cur, setCur] = useState<(typeof SYMPTOMS)[number]>("속쓰림");
  const panelId = useId();
  const idx = SYMPTOMS.indexOf(cur);
  const last = idx === SYMPTOMS.length - 1;
  return (
    <div className="mk-check">
      <CheckHead step="5 / 12단계" title="고른 증상 자세히" lead="증상마다 세 가지를 알려 주세요. 끝난 증상에는 ✓가 붙어요." />
      <div role="tablist" aria-label="고른 증상" className="mk-tabs">
        {SYMPTOMS.map((s) => {
          const left = missing(a, s);
          return (
            <button key={s} type="button" role="tab" aria-selected={s === cur} aria-controls={panelId} className="mk-tab" onClick={() => setCur(s)}>
              <span>{s}</span>
              <span className="mk-tab-sub">{left ? `${3 - left} / 3` : "✓ 끝"}</span>
            </button>
          );
        })}
      </div>
      <section id={panelId} role="tabpanel" aria-label={cur} className="mk-tabpanel ui-stack">
        {KINDS.map((k) => (
          <Question key={`${cur}-${k}`} kind={k} value={a[key(cur, k)]} onPick={(v) => pick(cur, k, v)} />
        ))}
      </section>
      {last ? (
        <NextBar left={missing(a)} />
      ) : (
        <footer className="mk-check-foot">
          <Button variant="secondary" block onClick={() => setCur(SYMPTOMS[idx + 1])}>
            다음 증상: {SYMPTOMS[idx + 1]}
          </Button>
        </footer>
      )}
    </div>
  );
}
