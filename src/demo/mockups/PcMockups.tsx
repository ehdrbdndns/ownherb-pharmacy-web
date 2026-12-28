// ③ PC 홈 (1024px 이상: 왼쪽 메뉴 + 두 칸). 휴대폰 크기에서는 한 줄로 접힌다.
// 내용은 ② 복약 중 홈과 같고, PC라서 '한약사 답변'(알림 카드)과 '경과 미리보기'를 더 보인다.
import { useState } from "react";
import { Button, Card, Notice } from "../../ui";
import { AFTER_CHECK, CHECK_DAYS, COURSE, DOSES, DoseList, MEDICINE, MockShell, NEXT_CHECK, ProgressBar, RenewSlot } from "./common";

function Answer() {
  return (
    <Notice tone="info" title="한약사 답변이 왔어요" action={<Button variant="secondary">답변 보기</Button>}>
      &lsquo;저녁 복약을 늦게 해도 되나요?&rsquo;에 답했어요.
    </Notice>
  );
}

/** 경과 미리보기: 1순위 고민 점수 막대 (값 글자와 함께) */
function Trend() {
  const rows = [
    { label: "복용 전", v: 7 },
    { label: "7일째 점검", v: 5 },
  ];
  return (
    <Card title="경과 미리보기">
      <p className="mk-muted">1순위 고민 · 속쓰림 (0 없음 ~ 10 견디기 힘듦)</p>
      <ul className="mk-bars">
        {rows.map((r, i) => (
          <li key={r.label} className="mk-bar">
            <span className="mk-bar-label">{r.label}</span>
            <span className="mk-bar-track" aria-hidden="true">
              <span className={i ? "mk-bar-fill mk-bar-fill--now" : "mk-bar-fill"} style={{ width: `${r.v * 10}%` }} />
            </span>
            <span className="mk-bar-value">{r.v}</span>
          </li>
        ))}
      </ul>
      <Button variant="quiet">내 경과 자세히</Button>
    </Card>
  );
}

function Header() {
  return (
    <header className="mk-pc-head">
      <p className="mk-eyebrow">복약 중</p>
      <h1>{MEDICINE}</h1>
    </header>
  );
}

/** ③-A 오늘 | 경과 두 칸 */
export function PcTwoColumns() {
  return (
    <MockShell>
      <Header />
      <div className="mk-two">
        <section className="ui-stack" aria-labelledby="mk-today">
          <h2 id="mk-today">오늘</h2>
          <ProgressBar />
          <Card title="오늘 복약" headingLevel={3}>
            <DoseList />
          </Card>
          <Button block>지금 컨디션 남기기</Button>
          <div className="mk-pair">
            <Button variant="secondary">한약사에게 질문</Button>
            <Button variant="secondary">다음 상담 예약</Button>
          </div>
        </section>
        <section className="ui-stack" aria-labelledby="mk-record">
          <h2 id="mk-record">점검 · 경과</h2>
          <Card title="다음 점검" headingLevel={3}>
            <p className="mk-lead">
              {NEXT_CHECK.date} · {NEXT_CHECK.day}일째 {NEXT_CHECK.stage}
            </p>
            <p className="mk-muted">{NEXT_CHECK.left}일 남았어요.</p>
          </Card>
          <Answer />
          <Trend />
          <RenewSlot />
        </section>
      </div>
    </MockShell>
  );
}

/** 30일 띠: 지난 날 · 오늘 · 점검 날 (띠는 장식, 같은 내용을 글로도 씀) */
function DayStrip() {
  return (
    <div className="mk-strip-wrap">
      <ol className="mk-strip" aria-hidden="true">
        {Array.from({ length: COURSE.total }, (_, i) => i + 1).map((d) => (
          <li key={d} className="mk-strip-day" data-past={d < COURSE.day || undefined} data-today={d === COURSE.day || undefined} data-check={CHECK_DAYS.includes(d) || undefined} />
        ))}
      </ol>
      <p className="mk-muted">
        높은 청록색 칸 = 오늘 · 테두리 칸 = 점검 날({CHECK_DAYS.map((d) => `${d}일째`).join(" · ")}) · 다 드신 뒤 점검 {AFTER_CHECK.date}
      </p>
    </div>
  );
}

/** ③-B 큰 진행판 + 옆 목록 */
export function PcHeroList() {
  const items = [
    { label: "다음 점검", value: `${NEXT_CHECK.left}일 뒤 · ${NEXT_CHECK.date}` },
    { label: "한약사 답변", value: "새 답변 1개" },
    { label: "내 경과", value: "속쓰림 7 → 5" },
    { label: "한약사에게 질문", value: "" },
    { label: "다음 상담 예약", value: "" },
  ];
  return (
    <MockShell>
      <Header />
      <div className="mk-hero-two">
        <Card className="mk-board" aria-label="복용 진행">
          <p className="mk-display">
            {COURSE.day}일째 <span className="mk-muted">/ {COURSE.total}일</span>
          </p>
          <DayStrip />
          <h2 className="mk-board-sub">오늘 복약</h2>
          <DoseList layout="columns" />
          <Button block>지금 컨디션 남기기</Button>
        </Card>
        <div className="ui-stack">
          <ul className="mk-list" aria-label="바로 가기">
            {items.map((it) => (
              <li key={it.label}>
                <button type="button" className="mk-list-row mk-list-btn">
                  <span className="mk-list-label">{it.label}</span>
                  <span className="mk-list-value">
                    {it.value} <span aria-hidden="true">›</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <RenewSlot />
        </div>
      </div>
    </MockShell>
  );
}

// 달력: 12월 6일(일) ~ 1월 9일(토) 5주. 12월 7일 = 1일째.
const DAYS = Array.from({ length: 35 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 11, 6 + i));
  const day = i; // 12월 6일 = 0일째
  return { m: date.getUTCMonth() + 1, d: date.getUTCDate(), course: day >= 1 && day <= COURSE.total ? day : null };
});
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

/** ③-C 달력 + 그날 보기 */
export function PcCalendar() {
  const [sel, setSel] = useState(COURSE.day);
  const info = DAYS.find((x) => x.course === sel)!;
  const isCheck = CHECK_DAYS.includes(sel);
  const nextCheck = CHECK_DAYS.find((d) => d > sel);
  return (
    <MockShell>
      <Header />
      <div className="mk-two">
        <Card title={`복약 달력 · ${COURSE.start} ~ ${COURSE.end}`} className="mk-cal-card">
          <table className="mk-cal">
            <caption className="ui-visually-hidden">복약 달력. 날짜를 누르면 오른쪽에 그날 복약 · 점검이 보여요.</caption>
            <thead>
              <tr>
                {WEEK.map((w) => (
                  <th key={w} scope="col" className="mk-cal-week">
                    {w}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3, 4].map((wk) => (
                <tr key={wk}>
                  {DAYS.slice(wk * 7, wk * 7 + 7).map((x) => (
                    <td key={`${x.m}-${x.d}`} className="mk-cal-cell">
                      {x.course ? (
                        <button
                          type="button"
                          className="mk-cal-day"
                          aria-pressed={x.course === sel}
                          aria-current={x.course === COURSE.day ? "date" : undefined}
                          aria-label={`${x.m}월 ${x.d}일 ${x.course}일째${CHECK_DAYS.includes(x.course) ? " 점검 날" : ""}${x.course === COURSE.day ? " 오늘" : ""}`}
                          onClick={() => setSel(x.course!)}
                        >
                          <span>{x.d === 1 ? `${x.m}/1` : x.d}</span>
                          <span className="mk-cal-mark">{x.course === COURSE.day ? "오늘" : CHECK_DAYS.includes(x.course) ? "◆점검" : ""}</span>
                        </button>
                      ) : (
                        <span className="mk-cal-off">{x.d}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mk-muted">◆ 점검 날 · 다 드신 뒤 점검은 {AFTER_CHECK.date}</p>
        </Card>
        <section className="ui-stack" aria-labelledby="mk-day">
          <h2 id="mk-day">
            {info.m}월 {info.d}일 · {sel}일째{sel === COURSE.day ? " (오늘)" : ""}
          </h2>
          <Card title="복약 시간표" headingLevel={3}>
            {sel === COURSE.day ? (
              <DoseList />
            ) : (
              <p>{DOSES.map((d) => `${d.when} ${d.time} ${d.amount}`).join(" · ")}</p>
            )}
          </Card>
          <Card title="점검" headingLevel={3}>
            <p className="mk-lead">{isCheck ? `${sel}일째 점검 날이에요` : "점검 없는 날이에요"}</p>
            {nextCheck && <p className="mk-muted">다음 점검: {nextCheck}일째{nextCheck === NEXT_CHECK.day ? ` · ${NEXT_CHECK.date}` : ""}</p>}
          </Card>
          <Button block>지금 컨디션 남기기</Button>
          <Answer />
          <div className="mk-pair">
            <Button variant="secondary">한약사에게 질문</Button>
            <Button variant="secondary">다음 상담 예약</Button>
          </div>
          <RenewSlot />
        </section>
      </div>
    </MockShell>
  );
}
