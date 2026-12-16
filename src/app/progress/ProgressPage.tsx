// /progress — 아래 탭 '내 경과' (티켓 #115): 경과 리포트(받았으면) + 내 기록 막대(복용 전 · 최근 기록, 불편 합계 0~60).
// 연락 완료 전(리포트 보류)에는 막대에도 다 드신 뒤 기록을 보이지 않는다 — 규칙은 reportGate 하나 (rules/course/report.ts recordBars).
// 판정 문구(좋아짐 · 나빠짐 · 효과 …)는 쓰지 않는다 — 답하신 값과 차이만 (GLOSSARY 경과 리포트 · 원문 :1797 · :1848 · :1974).
// 차트는 색만으로 구별하지 않는다: 줄마다 글자 이름 + 숫자 값, 복용 전 오차는 점선 칸 + 범례 글.
import { useApiData } from "../../api/context";
import type { CourseReport } from "../../api/types";
import { PRIORITY_FALLBACK, reportGate } from "../../rules/course/checkin";
import { BAR_MAX, BAR_NOISE, recordBars, type RecordBar } from "../../rules/course/report";
import { Card, SkeletonScreen } from "../../ui";
import "./progress.css";

const pct = (v: number, max: number) => `${Math.round((Math.min(max, Math.max(0, v)) / max) * 1000) / 10}%`;
const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

/** 가로 막대 한 줄: 이름(글자) · 막대 · 값(숫자) */
function BarRow({ label, value, max, kind, testid, band }: { label: string; value: number; max: number; kind: "before" | "after"; testid?: string; band?: number }) {
  return (
    <>
      <span className="pg-bar-label">{label}</span>
      <div className="pg-bar-track">
        <span className={`pg-bar pg-bar--${kind}`} style={{ width: pct(value, max) }} data-testid={testid}>
          <span className="ui-visually-hidden">{value}</span>
        </span>
        {band != null && (
          <span
            className="pg-bar-band"
            aria-hidden="true"
            style={{ left: pct(value - band, max), width: pct(Math.min(max, value + band) - Math.max(0, value - band), max) }}
          />
        )}
      </div>
      <span className="pg-bar-value" aria-hidden="true">
        {value}
      </span>
    </>
  );
}

function Report({ r }: { r: CourseReport }) {
  const from = r.from?.label;
  const up = r.changed.filter((c) => c.to > c.from);
  return (
    <Card title="경과 리포트" className="pg-report">
      <p className="pg-sub">{from ? `${from} → ${r.to.label}` : r.to.label}</p>
      {/* 복용 전 기준이 없으면 '나란히 옮겼어요' 대신 아래 '복용 전 체크 기록이 없어 …' 한 줄만 */}
      {from && <p className="pg-note">복용 전 체크와 점검에서 같은 질문에 답하신 것을 나란히 옮겼어요.</p>}

      <div className="pg-big" data-testid="report-priority">
        <h3 className="pg-big-title">
          {/* 고민 이름을 모르면 '가장 불편했던 것 · 가장 불편한 것'처럼 겹치지 않게 앞말만 */}
          {r.priority.label === PRIORITY_FALLBACK ? "가장 불편했던 것" : `가장 불편했던 것 · ${r.priority.label}`} <small>0~10</small>
        </h3>
        {r.priority.to != null && (
          <>
            <p className="pg-big-num">{r.priority.from != null ? `${r.priority.from} → ${r.priority.to}` : `${r.priority.to}`}</p>
            <div
              className="pg-bars"
              role="img"
              aria-label={`${r.priority.label} ${r.priority.from != null ? `복용 전 ${r.priority.from}, ` : ""}다 드신 뒤 ${r.priority.to} (0~10, 0 없었어요)`}
            >
              {r.priority.from != null && <BarRow label="복용 전" value={r.priority.from} max={10} kind="before" />}
              <BarRow label="다 드신 뒤" value={r.priority.to} max={10} kind="after" />
            </div>
          </>
        )}
      </div>

      {r.sum.to != null && (
        <p className="pg-line">
          <span>불편 합계 (15문항 · 0~60)</span>
          <b>{r.sum.from != null ? `${r.sum.from} → ${r.sum.to}` : r.sum.to}</b>
        </p>
      )}

      {r.from ? (
        <div className="pg-changed">
          <h3 className="pg-h3">
            바뀐 문항 <small>불편해진 것 먼저 · 0~4</small>
          </h3>
          {r.changed.length ? (
            <ol data-testid="report-changed" className="pg-list">
              {r.changed.map((c, i) => (
                <li key={c.id} className={i === up.length ? "pg-list-split" : undefined}>
                  <span>{c.name}</span> <b>{`${c.from} → ${c.to}`}</b> <span className="pg-diff">({signed(c.to - c.from)})</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="pg-note">복용 전과 값이 바뀐 문항이 없어요.</p>
          )}
          <p className="pg-note">같은 문항 {r.sameCount}개</p>
        </div>
      ) : (
        <p className="pg-note">복용 전 체크 기록이 없어 다 드신 뒤 답만 보여 드려요.</p>
      )}
    </Card>
  );
}

function RecordBars({ before, latest, held }: { before: RecordBar | null; latest: RecordBar | null; held: boolean }) {
  const label = [before && `복용 전 ${before.value}점`, latest && `${latest.label} ${latest.value}점`].filter(Boolean).join(", ");
  return (
    <Card title="내 기록" className="pg-record">
      <p className="pg-sub">불편 합계 (15문항 · 0~{BAR_MAX}) · 낮을수록 편해요</p>
      {!before && !latest ? (
        <p className="pg-note">점검이나 지금 컨디션을 남기면 이곳에 그려져요.</p>
      ) : (
        <>
          <div
            className="pg-bars pg-bars--axis"
            role="img"
            aria-label={`불편 합계 ${label} (0~${BAR_MAX}점, 낮을수록 편함)${before ? `. 점선 칸은 복용 전 점수의 측정 오차 ±${BAR_NOISE}점` : ""}`}
          >
            {before && <BarRow label={before.label} value={before.value} max={BAR_MAX} kind="before" testid="bar-before" band={BAR_NOISE} />}
            {latest && <BarRow label={latest.label} value={latest.value} max={BAR_MAX} kind="after" testid="bar-latest" />}
            <span />
            <div className="pg-axis" aria-hidden="true">
              <span>0</span>
              <span>{BAR_MAX / 2}</span>
              <span>{BAR_MAX}</span>
            </div>
          </div>
          {before && (
            <p className="pg-legend">
              <span className="pg-legend-band" aria-hidden="true" /> 점선 칸 = 복용 전 점수의 측정 오차 ±{BAR_NOISE}점
            </p>
          )}
          {!before && <p className="pg-note">복용 전 체크 기록이 없어 최근 기록만 보여 드려요.</p>}
          {held && <p className="pg-note">다 드신 뒤 기록은 약국이 연락드린 뒤 함께 보여 드려요.</p>}
          <p className="pg-note">점수가 바뀐 이유는 이 기록만으로 알 수 없어요.</p>
        </>
      )}
    </Card>
  );
}

export function ProgressPage() {
  const { data } = useApiData(async (a) => {
    const [course, records, report, alerts] = await Promise.all([a.course.current(), a.course.checkIns(), a.course.report(), a.course.alerts()]);
    return { course, records, report, alerts };
  });

  if (!data) return <SkeletonScreen label="내 경과를 불러오는 중" />;
  const { course, records, report, alerts } = data;
  const afterCheck = course?.checks.find((c) => c.stage === "다 드신 뒤");
  const gate = reportGate(records, alerts);

  return (
    <section className="pg">
      <h1>내 경과</h1>
      {!course ? (
        // 수령 전 빈 상태 — 원문 2단계 내 경과 탭 글 그대로 (N:18617)
        <Card title="아직 쌓인 경과가 없어요" data-testid="progress-empty">
          <p>
            <strong>복약을 시작하면 열려요</strong>
          </p>
          <p className="pg-note">복용 중 점검 답과 약국이 보낸 경과 리포트가 여기에 모여요.</p>
        </Card>
      ) : (
        <div className="pg-grid">
          <div className="pg-col">
            {report ? (
              <Report r={report} />
            ) : (
              <Card title="경과 리포트 받는 때" headingLevel={2}>
                <p className="pg-note">
                  {gate.state === "hold"
                    ? "남겨 주신 답을 한약사가 확인하고 있어요. 약국이 먼저 연락드린 뒤 경과 리포트를 보내 드려요."
                    : `다 드신 뒤 점검(${afterCheck?.day}일째)에 답하시면 경과 리포트를 보내 드려요.`}
                </p>
              </Card>
            )}
          </div>
          <div className="pg-col">
            <RecordBars {...recordBars(course, records, alerts)} />
          </div>
        </div>
      )}
    </section>
  );
}
