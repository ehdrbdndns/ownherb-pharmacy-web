// 6단계 상담 결과 리포트 부품 (티켓 #138): 종이 · 목각인형 · 상담 전/상담 후 · 점 그래프 · 답변 줄. 모양 값은 report.css.
// 근거 (원문 v13.37R): heroHTML :60960-60978 · 그림에 싣는 불편 :60951-60957 · 그래프 :61815-61826 · 인형 높이 맞추기 :61571-61589
import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Overall, ReportDiscomfort } from "../../api/stage6";
import { FIG_PARTS, heatOf, partLabel, partsOfSym } from "../../rules/check/figure";
import { FIG_BODY as B } from "../../rules/check/figureData";
import type { MapColumnKind, ProgressMapData } from "../../rules/stage6/progress";
import { NUM, OVERALL_LABEL, OverallChip, ScoreBar } from "./parts";
import { s6figure as ink } from "./tokens";
import "./tokens.css";
import "./base.css";
import "./report.css";

/** 크림색 종이 (원문 .h37-paper). 안에 ReportHero · ProgressMap */
export const ReportPaper = ({ children }: { children: ReactNode }) => <div className="s6-paper">{children}</div>;

/** 답변 한 줄: 전반 답 꼬리표 · 날 · 한마디 (원문 .h37-an) */
export const AnswerRow = ({ overall, day, note }: { overall: Overall; day: string; note?: string }) => (
  <div className="s6-answer">
    <OverallChip overall={overall} />
    <b>{day}</b>
    {note && <span>{note}</span>}
  </div>
);

// ── 목각인형 ──

const ROD_X = B.ST.rod.split(" ")[0].slice(1);

/** 그림에 싣는 점수: 상담 전 = pre만, 상담 후 = 상담 날. 없거나 0이면 안 그린다 */
const drawn = (list: ReportDiscomfort[], when: "before" | "after") => list.map((d) => ({ id: d.bodyId, v: when === "before" ? d.pre : d.consult })).filter((x): x is { id: string | null; v: number } => x.v != null && x.v > 0);

/**
 * 목각인형 하나. 불편 자리(bodyId)의 조각을 점수 색으로 칠하고, 같은 자리에 둘이면 센 쪽.
 * 그림에 자리가 없는 불편(bodyId null · 몸 전체 증상)은 몸 전체를 옅게 칠한다. 크기는 부모가 정한다
 */
export function DiscomfortFigure({ discomforts, when }: { discomforts: ReportDiscomfort[]; when: "before" | "after" }) {
  const u = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const url = (k: string) => `url(#${u}${k})`;
  const items = drawn(discomforts, when).map((x) => ({ ...x, parts: x.id ? partsOfSym(x.id).map((p) => p.k) : [] }));
  const whole = Math.max(0, ...items.filter((x) => !x.parts.length).map((x) => x.v));
  return (
    <svg viewBox="0 0 200 490" role="group" aria-label={when === "before" ? "상담 전 몸 그림" : "상담 후 몸 그림"}>
      <defs>
        {Object.entries(B.PC).map(([k, L]) => (
          <clipPath key={k} id={`${u}p${k}`}>
            {L.map((p, i) => (
              <polygon key={i} points={p} />
            ))}
          </clipPath>
        ))}
        <clipPath id={`${u}sil`}>
          <path d={B.S} />
        </clipPath>
        <filter id={`${u}bl`} x="-20%" y="-5%" width="140%" height="110%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <mask id={`${u}mr`} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="490">
          <rect width="200" height="490" fill="#fff" />
          <path d={B.S} transform="translate(-5.5 0)" fill="#000" />
        </mask>
        <mask id={`${u}ml`} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="490">
          <rect width="200" height="490" fill="#fff" />
          <path d={B.S} transform="translate(2.6 0)" fill="#000" />
        </mask>
      </defs>
      <g aria-hidden="true">
        <ellipse cx="100" cy="481" rx="44" ry="6.2" fill={ink.baseSide} />
        <ellipse cx="100" cy="478.6" rx="44" ry="5.6" fill={ink.baseTop} />
        <path d="M58 478.4 Q100 473.6 142 478.4" fill="none" stroke={ink.baseRim} strokeWidth="0.7" strokeLinecap="round" />
        <path d={B.ST.rod} fill="none" stroke={ink.rod} strokeWidth="2.6" />
        <ellipse cx={ROD_X} cy="476.5" rx="3.4" ry="1.2" fill={ink.cap} />
      </g>
      <path d={B.S} fill={ink.body} aria-hidden="true" />
      {FIG_PARTS.map((p) => {
        const v = Math.max(0, ...items.filter((x) => x.parts.includes(p.k)).map((x) => x.v));
        if (!v)
          return (
            <g key={p.k} aria-hidden="true">
              <path d={B.S} clipPath={url(`p${p.k}`)} fill={ink.body} />
            </g>
          );
        const c = heatOf(v);
        return (
          <g key={p.k} data-hot role="img" aria-label={`${partLabel(p)} · 가장 센 ${v}`}>
            <path className="s6-fig-hot" d={B.S} clipPath={url(`p${p.k}`)} fill={c} stroke={c} strokeWidth="1.2" style={{ "--s6-heat": c } as CSSProperties} />
          </g>
        );
      })}
      {/* 윤기 */}
      <g aria-hidden="true" clipPath={url("sil")}>
        <path d={B.S} fill="none" stroke={ink.shade} strokeWidth="9" strokeOpacity="0.075" />
        <path d={B.S} fill={ink.shade} fillOpacity="0.1" mask={url("mr")} />
        <path d={B.S} fill={ink.sheen} fillOpacity="0.9" mask={url("ml")} />
        <g filter={url("bl")} fill="none" stroke={ink.sheen} strokeWidth="7" strokeOpacity="0.75" strokeLinecap="round">
          {B.G.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </g>
      {/* 몸 전체 증상 (원문 .q107w :22545) */}
      {whole > 0 && <path className="s6-fig-whole" data-tint d={B.S} fill={heatOf(whole)} opacity="0.24" role="img" aria-label={`몸 전체 · 가장 센 ${whole}`} />}
      <path d={B.S} fill="none" stroke={ink.outline} strokeWidth="0.9" aria-hidden="true" />
      <g aria-hidden="true" fill="none" stroke={ink.inner} strokeWidth="0.6" strokeLinecap="round">
        {B.D.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g aria-hidden="true" clipPath={url("sil")} fill="none" strokeLinecap="round">
        {B.SE.map((d, i) => (
          <g key={i}>
            <path d={d} transform="translate(0 .9)" stroke={ink.sheen} strokeWidth="1" strokeOpacity="0.95" />
            <path d={d} stroke={ink.joint} strokeWidth="1.25" />
          </g>
        ))}
        {B.JC.map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.85} stroke={ink.joint} strokeWidth="0.9" strokeOpacity="0.8" />
        ))}
      </g>
      <g aria-hidden="true" fill="none" stroke={ink.meridian} strokeOpacity="0.75" strokeLinecap="round">
        {B.MER.map(([d, n], i) => (n === "任脈" ? <path key={i} d={d} strokeWidth="0.8" /> : <path key={i} d={d} strokeWidth="0.75" strokeDasharray="2.2 1.6" />))}
      </g>
      <g aria-hidden="true" fill={ink.point} stroke={ink.sheen} strokeWidth="0.7">
        {B.PT.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.55" />
        ))}
      </g>
    </svg>
  );
}

// ── 상담 전 · 상담 후 ──

const FIG_MIN = 70;
const FIG_MAX = 230;
const WRAP_LINE = 24;
/** 그림 아래 '상담 전' 글 자리 (여백 8 + 줄 20.3) */
const CAPTION = 28.3;

/**
 * 인형 높이 (원문 fitFig :61587, 70~230): 화면에 남는 높이(spare :61569)만큼 늘이거나 줄이기를 세 번까지.
 * 원문은 여러 번 다시 돌며 옆 글 칸보다 커졌다가 마지막 세 번에 줄어든다 → 가장 큰 230에서 시작해 세 번이면 같은 값이 된다.
 * 내용이 몇 px만 넘치면 세 번 줄이다 멈춘다 (불편 둘 = 194 → 169 → 165 → 161). 남는 높이를 원문처럼 반올림한 내용 높이로 재야
 * 브라우저를 줄여 봐도(67%) 같은 값이 나온다 — 줄인 배율에서는 1px 테두리가 0.75px로 그려져 소수가 생긴다.
 * 틀(S6Frame) 밖에 두면 CSS의 161 그대로
 */
function useFigureHeight(fixed?: number) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const hero = ref.current;
    const pad = hero?.closest<HTMLElement>(".s6-pad");
    const body = pad?.parentElement;
    if (!hero || fixed != null || !pad || !body) return;
    const set = (h: number) => hero.style.setProperty("--s6-fig-h", `${h}px`);
    const fit = () => {
      const last = pad.lastElementChild;
      if (!body.clientHeight || !last) return;
      const px = (el: Element, k: "paddingTop" | "paddingBottom") => parseFloat(getComputedStyle(el)[k]) || 0;
      const avail = body.clientHeight - px(body, "paddingTop") - px(body, "paddingBottom") - px(pad, "paddingBottom") - 4;
      const over = () => last.getBoundingClientRect().bottom - pad.getBoundingClientRect().top - avail;
      const clamp = (h: number) => Math.max(FIG_MIN, Math.min(FIG_MAX, h));
      if (document.documentElement.dataset.textSize === "large") {
        // 글자 크게: 답의 한마디가 한 줄 더 감겨 조금 넘칠 뿐이면(사용자 결정(2026-12-22): 자르지 않고 줄바꿈) 옆 글 칸 높이까지는 채운다 — 종이는 길어지지 않는다
        set(FIG_MIN);
        const more = over();
        const side = Math.floor(hero.getBoundingClientRect().height - CAPTION);
        return set(more <= 0 ? clamp(Math.floor(side - more)) : Math.ceil(more) <= WRAP_LINE ? clamp(side) : FIG_MIN);
      }
      let h = FIG_MAX;
      set(h);
      for (let i = 0; i < 3; i++) {
        const next = clamp(h - Math.round(over()));
        if (Math.abs(next - h) <= 2) break;
        h = next;
        set(h);
      }
      // 여유 4px을 넘겨 화면이 스크롤되면 원문은 계속 다시 돌아 끝까지 줄어든다 (상담 전 점수 둘 · 불편 셋 · 넷 = 70)
      if (Math.round(over()) > 4) set(FIG_MIN);
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    // 글꼴이 늦게 오거나 글자 크기 · 화면 크기가 바뀌면 다시. 양쪽 글 칸의 크기는 그림 높이와 상관없어 되풀이되지 않는다
    const ro = new ResizeObserver(fit);
    ro.observe(body);
    hero.querySelectorAll("[data-side]").forEach((x) => ro.observe(x));
    return () => ro.disconnect();
  });
  return ref;
}

const Tag = ({ tone, children }: { tone: "pre" | "post" | "more"; children: ReactNode }) => (
  <span className="s6-tag" data-tone={tone}>
    {children}
  </span>
);
const Big = ({ value }: { value: number }) => (
  <div className="s6-hero-big">
    {value}
    <small>/10</small>
  </div>
);
const Change = ({ d }: { d: ReportDiscomfort }) =>
  d.pre == null ? null : d.pre === d.consult ? (
    <p className="s6-change">전과 같음</p>
  ) : (
    <p className="s6-change">
      <s>{d.pre}</s> → <b>{d.consult}</b>
    </p>
  );

/** 상담 전 ← 인형 둘 → 상담 후. 불편 1~4개. figureHeight를 주면 그 높이로 고정(부품 모음용), 없으면 화면에 맞춘다 */
export function ReportHero({ discomforts, figureHeight }: { discomforts: ReportDiscomfort[]; figureHeight?: number }) {
  const ref = useFigureHeight(figureHeight);
  const [top, ...more] = discomforts;
  if (!top) return null;
  return (
    <div className="s6-hero" ref={ref} style={figureHeight == null ? undefined : ({ "--s6-fig-h": `${figureHeight}px` } as CSSProperties)}>
      <div className="s6-hero-side" data-side="before" data-testid="hero-before">
        {top.pre != null && (
          <>
            <Tag tone="pre">상담 전</Tag>
            <b className="s6-hero-name">{top.name}</b>
            <Big value={top.pre} />
            <ScoreBar kind="report" value={top.pre} />
          </>
        )}
      </div>
      <div className="s6-hero-figs">
        <figure>
          <DiscomfortFigure when="before" discomforts={discomforts} />
          <figcaption>상담 전</figcaption>
        </figure>
        <figure>
          <DiscomfortFigure when="after" discomforts={discomforts} />
          <figcaption>상담 후</figcaption>
        </figure>
      </div>
      <div className="s6-hero-side" data-side="after" data-testid="hero-after">
        <Tag tone="post">상담 후</Tag>
        <b className="s6-hero-name">{top.name}</b>
        <Big value={top.consult} />
        <ScoreBar kind="report" value={top.consult} />
        <Change d={top} />
        {more.length === 1 && (
          <div className="s6-hero-extra">
            <Tag tone="more">더한 불편</Tag>
            <b className="s6-hero-name">{more[0].name}</b>
            <Big value={more[0].consult} />
            <ScoreBar kind="report" value={more[0].consult} />
            <Change d={more[0]} />
          </div>
        )}
        {more.length > 1 && (
          <>
            <Tag tone="more">더한 불편</Tag>
            {more.map((d) => (
              <div className="s6-hero-mini" key={d.name}>
                <b>{d.name}</b>
                <span>{d.consult}</span>
                <ScoreBar kind="report" value={d.consult} />
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

// ── 점 그래프 ──

const W = 240;
const H = 50;
const STATE: Record<MapColumnKind, string> = { pre: "", consult: "", answered: " 답함", next: " 다음 점검", missed: " 놓침", future: " 아직" };

/** 경과 지도: 위 = 점검 날마다 답함 · 다음 · 놓침 · 아직, 아래 = 불편마다 점과 선. data는 rules/stage6/progress의 progressMap */
export function ProgressMap({ data }: { data: ProgressMapData }) {
  const n = data.columns.length;
  const x = (k: number) => ((k + 0.5) * W) / n;
  const y = (v: number) => 18 + ((10 - v) / 10) * (H - 24);
  return (
    <div className="s6-map" style={{ gridTemplateColumns: `76px repeat(${n}, minmax(0, 1fr))` }}>
      <span />
      {data.columns.map((c) => (
        <span key={c.label} className="s6-map-col" data-kind={c.kind} data-overall={c.overall} role="img" aria-label={`${c.label}${STATE[c.kind]}${c.overall ? `, ${OVERALL_LABEL[c.overall]}` : ""}`}>
          <i />
          <b>{c.label}</b>
          {c.kind === "pre" && <small>체크</small>}
        </span>
      ))}
      {data.rows.map((r, i) => {
        const pts = r.values.flatMap((v, k) => (v == null ? [] : [{ v, k }]));
        return (
          <div className="s6-map-row" key={r.name}>
            <span className="s6-map-name" aria-hidden="true">
              <em>{NUM[i]}</em>
              {r.name}
            </span>
            <span className="s6-map-graph" style={{ gridColumn: `2 / span ${n}` }} role="img" aria-label={`${NUM[i]} ${r.name}: ${pts.map((p) => `${data.columns[p.k].label} ${p.v}`).join(", ")}`}>
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
                {pts.length > 1 && <path d={pts.map((p, q) => `${q ? "L" : "M"}${x(p.k).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ")} vectorEffect="non-scaling-stroke" />}
              </svg>
              {pts.map((p) => (
                <span key={p.k} className="s6-map-value" style={{ left: `${(x(p.k) / W) * 100}%`, top: y(p.v) }}>
                  <i className="s6-map-point" data-at={p.k === 0 ? "pre" : p.k === 1 ? "consult" : "check"} />
                  <em>{p.v}</em>
                </span>
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}
