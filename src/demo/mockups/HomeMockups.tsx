// ② 복약 중 홈 (휴대폰 기준) — 진행 n일째 · 오늘 복약 시간표 · 다음 점검 · 지금 컨디션 · 이어서 받기 자리.
// 근거: 새 기준 N:46855-46906 · N:52266 (오늘 복약은 시간표만) · N:1724-1725 (이어서 받기). 노트 02.
import { Button, Card } from "../../ui";
import { COURSE, DOSES, DoseList, MEDICINE, MockShell, NEXT_CHECK, ProgressBar, RenewSlot, percent } from "./common";

function CondButton() {
  return (
    <div className="mk-cond">
      <Button block>지금 컨디션 남기기</Button>
      <p className="mk-muted">점검 날이 아니어도 언제든 남길 수 있어요.</p>
    </div>
  );
}

/** ②-A 카드 쌓기 */
export function HomeCards() {
  return (
    <MockShell>
      <div className="mk-col ui-stack">
        <header>
          <p className="mk-eyebrow">복약 중</p>
          <h1>{MEDICINE}</h1>
          <ProgressBar />
        </header>
        <Card title="오늘 복약">
          <DoseList />
        </Card>
        <Card title="다음 점검">
          <p className="mk-lead">
            {NEXT_CHECK.date} · {NEXT_CHECK.day}일째 {NEXT_CHECK.stage}
          </p>
          <p className="mk-muted">{NEXT_CHECK.left}일 남았어요. 그날 저녁에 알려 드려요.</p>
        </Card>
        <CondButton />
        <RenewSlot />
        <div className="mk-pair">
          <Button variant="secondary">한약사에게 질문</Button>
          <Button variant="secondary">다음 상담 예약</Button>
        </div>
      </div>
    </MockShell>
  );
}

/** 진행 고리: 숫자 + 글이 함께 (고리만으로 전하지 않음) */
function Ring() {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="mk-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true" className="mk-ring-svg">
        <circle cx="60" cy="60" r={r} className="mk-ring-track" />
        <circle cx="60" cy="60" r={r} className="mk-ring-fill" strokeDasharray={`${(c * percent()) / 100} ${c}`} transform="rotate(-90 60 60)" />
      </svg>
      <p className="mk-ring-text">
        <span className="mk-display">{COURSE.day}일째</span>
        <span className="mk-muted">{COURSE.total}일 가운데</span>
      </p>
    </div>
  );
}

/** ②-B 진행 고리 + 목록 */
export function HomeRingList() {
  return (
    <MockShell>
      <div className="mk-col">
        <header className="mk-hero">
          <h1 className="mk-hero-title">{MEDICINE}</h1>
          <Ring />
        </header>
        <CondButton />
        <ul className="mk-list" aria-label="복약 정보">
          <li className="mk-list-row">
            <span className="mk-list-label">오늘 복약</span>
            <span className="mk-list-value">{DOSES.map((d) => `${d.when} ${d.time}`).join(" · ")}</span>
          </li>
          <li className="mk-list-row">
            <span className="mk-list-label">다음 점검</span>
            <span className="mk-list-value">
              {NEXT_CHECK.left}일 뒤 · {NEXT_CHECK.date}
            </span>
          </li>
          <li>
            <button type="button" className="mk-list-row mk-list-btn">
              <span className="mk-list-label">한약사에게 질문</span>
              <span className="mk-list-value" aria-hidden="true">
                ›
              </span>
            </button>
          </li>
          <li>
            <button type="button" className="mk-list-row mk-list-btn">
              <span className="mk-list-label">다음 상담 예약</span>
              <span className="mk-list-value" aria-hidden="true">
                ›
              </span>
            </button>
          </li>
        </ul>
        <RenewSlot />
      </div>
    </MockShell>
  );
}

/** ②-C 벤토 격자 */
export function HomeBento() {
  return (
    <MockShell>
      <div className="mk-col">
        <h1 className="mk-bento-title">{MEDICINE}</h1>
        <div className="mk-bento">
          <section className="mk-tile mk-tile--wide" aria-label="복용 진행">
            <p className="mk-tile-label">복용 진행</p>
            <p className="mk-display">
              {COURSE.day}일째 <span className="mk-muted">/ {COURSE.total}일</span>
            </p>
            <div className="mk-progress-track" aria-hidden="true">
              <div className="mk-progress-fill" style={{ width: `${percent()}%` }} />
            </div>
          </section>
          <section className="mk-tile" aria-label="오늘 복약">
            <p className="mk-tile-label">오늘 복약</p>
            <DoseList layout="columns" />
          </section>
          <section className="mk-tile" aria-label="다음 점검">
            <p className="mk-tile-label">다음 점검</p>
            <p className="mk-tile-big">{NEXT_CHECK.left}일 뒤</p>
            <p className="mk-muted">
              {NEXT_CHECK.date}
              <br />
              {NEXT_CHECK.day}일째 {NEXT_CHECK.stage}
            </p>
          </section>
          <div className="mk-tile mk-tile--wide mk-tile--plain">
            <CondButton />
          </div>
          <div className="mk-tile mk-tile--plain">
            <Button variant="secondary" block>
              한약사에게 질문
            </Button>
          </div>
          <div className="mk-tile mk-tile--plain">
            <Button variant="secondary" block>
              다음 상담 예약
            </Button>
          </div>
          <RenewSlot className="mk-tile--wide" />
        </div>
      </div>
    </MockShell>
  );
}
