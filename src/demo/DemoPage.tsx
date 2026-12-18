// 시연 조정 페이지 (/demo) — 약국이 하던 일(네이버 예약 들어옴 · 수령 완료 · 답 넣기 …)을 고객 화면 밖 별도 탭에서 누른다 (설계서 #102 '시연 판', 2026-12-15 고객 화면 위 판에서 옮김).
// 가짜 구현(src/mock) 위에서만 동작하고, src/boot.tsx가 routes로 끼운다. 전달 때 src/mock과 함께 이 폴더를 지운다.
// 고객 화면 어디에도 이리 오는 단추가 없다 — 주소로만 들어온다. 같은 브라우저의 고객 탭은 storage 이벤트로 새로 고침 없이 바뀐다.
// 상담실 동작 단추는 각 티켓이 DemoControls에 함수를 더하고 아래 SECTIONS에 한 묶음을 더한다. 동작은 결과 글을 돌려주고, 페이지가 그 글을 한 줄로 보인다(role=status).
import { useId, useState } from "react";
import { formatKstDate, formatSlot } from "../api/clock";
import { useApiData, useNow } from "../api/context";
import type { ExtraRoute } from "../app/App";
import { openAlerts } from "../rules/course/checkin";
import { dayNumber } from "../rules/course/schedule";
import { kstDate } from "../rules/date";
import { Button } from "../ui";
import type { DemoControls } from "../mock";
import { NaverBookingDemo } from "./NaverBookingDemo";
import { PickupDemo } from "./PickupDemo";
import { announceReset } from "./sync";
import "./demo.css";

/** 상담실 흉내 단추 묶음. 다음 티켓은 여기에 { title, testid, actions } 하나를 더한다 */
const SECTIONS: { title: string; testid: string; actions: { label: string; testid: string; run: (c: DemoControls) => string }[] }[] = [
  {
    title: "보호자 동의",
    testid: "demo-guardian",
    actions: [
      { label: "보호자 동의함", testid: "demo-guardian-agree", run: (c) => c.agreeGuardian() },
      { label: "보호자 동의 안 함", testid: "demo-guardian-refuse", run: (c) => c.refuseGuardian() },
    ],
  },
  {
    title: "질문 답",
    testid: "demo-ask",
    actions: [{ label: "답 넣기", testid: "demo-answer", run: (c) => c.answerQuestion() }],
  },
  {
    title: "경보 연락",
    testid: "demo-alert",
    actions: [{ label: "연락 완료", testid: "demo-contact", run: (c) => c.contactAlerts() }],
  },
  {
    title: "조제 보류 · 진료 뒤 재방문",
    testid: "demo-hold",
    actions: [
      { label: "조제 보류", testid: "demo-hold-on", run: (c) => c.setHold("hold", 3) },
      { label: "진료 뒤 재방문", testid: "demo-hold-defer", run: (c) => c.setHold("defer") },
      { label: "보류 풀기", testid: "demo-hold-clear", run: (c) => c.clearHold() },
    ],
  },
];

/**
 * 조작 묶음 전부 (네이버 예약 들어옴 · 수령 완료 · 날짜 넘기기 · 처음으로 …). 시연 페이지 본문이고,
 * 화면 시험(src/test/renderApp.tsx)은 이것을 고객 화면 옆에 두고 '다른 탭'처럼 누른다.
 */
export function DemoActions({ controls }: { controls: DemoControls }) {
  useNow(); // 날짜를 넘기면 수령일 기본값(오늘)을 다시 읽는다
  const [days, setDays] = useState("1");
  const [result, setResult] = useState("");
  // '처음으로' 뒤에는 고른 날짜 · 시간도 처음 값(내일 11:00)으로 — 칸을 새로 그린다
  const [resets, setResets] = useState(0);
  const dayCount = Math.min(60, Math.max(1, Math.trunc(Number(days)) || 1));
  const daysId = useId();

  return (
    <div className="demo-actions" data-testid="demo-actions">
      <p className="demo-result" role="status" data-testid="demo-result">
        {result}
      </p>
      <NaverBookingDemo key={resets} controls={controls} onResult={setResult} />
      {SECTIONS.map((sec) => (
        <div key={sec.title} role="group" aria-label={sec.title} className="demo-section" data-testid={sec.testid}>
          <p className="demo-title">{sec.title}</p>
          <div className="demo-row">
            {sec.actions.map((a) => (
              <Button key={a.label} variant="secondary" className="demo-btn" onClick={() => setResult(a.run(controls))} data-testid={a.testid}>
                {a.label}
              </Button>
            ))}
          </div>
        </div>
      ))}
      <PickupDemo controls={controls} onResult={setResult} />
      <div role="group" aria-label="시계" className="demo-section" data-testid="demo-clock">
        <p className="demo-title">시계</p>
        <div className="demo-row">
          <span className="demo-pair">
            <label htmlFor={daysId} className="demo-label">
              넘길 날수
            </label>
            <input id={daysId} className="demo-input" type="number" min={1} max={60} value={days} onChange={(e) => setDays(e.target.value)} data-testid="demo-days" />
          </span>
          <Button variant="secondary" className="demo-btn" onClick={() => controls.advanceDays(dayCount)} data-testid="demo-advance">
            날짜 넘기기
          </Button>
          <Button variant="secondary" className="demo-btn" onClick={() => setResult(controls.toNextCheckIn())} data-testid="demo-next-check-in">
            다음 점검 날로
          </Button>
        </div>
      </div>
      <div role="group" aria-label="처음으로" className="demo-section" data-testid="demo-start-over">
        <p className="demo-title">처음으로</p>
        <p className="demo-note">저장된 데이터를 모두 지우고 시계도 처음으로. 열린 고객 탭은 처음 화면으로 간다.</p>
        <div className="demo-row">
          <Button
            variant="secondary"
            className="demo-btn demo-btn--danger"
            onClick={() => {
              controls.reset();
              announceReset();
              setDays("1");
              setResets((n) => n + 1);
              setResult("처음으로 돌렸어요");
            }}
            data-testid="demo-reset"
          >
            처음으로
          </Button>
        </div>
      </div>
    </div>
  );
}

/** 지금 상태 한눈에: 오늘 날짜 · 단계 · 예약 상태 (고객 탭에서 바꿔도 storage 이벤트로 다시 읽는다) */
function DemoState({ controls }: { controls: DemoControls }) {
  const now = useNow();
  const { data } = useApiData(async (api) => {
    // 예약은 연결 전에도 보이게 약국에 들어온 것 전부 (api.booking.mine은 연결한 사람 것만)
    const [link, bookings, course, check, alerts] = await Promise.all([
      api.link.status(),
      controls.allBookings(),
      api.course.current(),
      api.check.status(),
      api.course.alerts(),
    ]);
    return { link, bookings, course, check, alerts };
  });
  const today = kstDate(now);
  const stage = !data
    ? "불러오는 중"
    : data.course
      ? `6단계 복약 중 · ${dayNumber(data.course.startDate, today)}일째 / ${data.course.days}일치`
      : data.link.linked
        ? "2단계 (앱 연결됨 · 수령 전)"
        : "앱 연결 전";
  const recent = data ? [...data.bookings].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)).slice(0, 3) : [];
  const checkLabel = !data ? "" : { "no-booking": "확정 예약 없음", elsewhere: "다른 분 휴대폰에서", ready: "시작 전", "in-progress": "하는 중", sent: "보냄" }[data.check.state];
  const waiting = data ? openAlerts(data.alerts).length : 0;

  return (
    <section className="demo-state" aria-label="지금 상태" data-testid="demo-state">
      <dl>
        <div>
          <dt>오늘</dt>
          <dd data-testid="demo-state-today">{formatKstDate(now)}</dd>
        </div>
        <div>
          <dt>단계</dt>
          <dd data-testid="demo-state-stage">{stage}</dd>
        </div>
        <div>
          <dt>예약</dt>
          <dd data-testid="demo-state-booking">
            {recent.length === 0
              ? "예약 없음"
              : recent.map((b) => (
                  <span key={b.id} className="demo-state-line">
                    {b.status} · {formatSlot(b)} · {b.target === "본인" ? b.name : `${b.target} ${b.name}`}
                  </span>
                ))}
          </dd>
        </div>
        <div>
          <dt>상담 전 체크</dt>
          <dd data-testid="demo-state-check">{checkLabel}</dd>
        </div>
        {data?.course && (
          <div>
            <dt>경보</dt>
            <dd data-testid="demo-state-alerts">{waiting ? `연락 필요 ${waiting}건` : "없음"}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

/** /demo 화면: 위에 지금 상태 · 고객 화면 링크, 아래 조작 묶음 */
export function DemoPage({ controls }: { controls: DemoControls }) {
  return (
    <main className="demo-page" id="main" data-testid="demo-page">
      <header className="demo-head">
        <p className="demo-kicker">OWNHERB PHARMACY · 내부용</p>
        <h1>시연 조정</h1>
        <p className="demo-note">상담실이 할 일을 여기서 누른다. 같은 브라우저에 열린 고객 화면 탭이 새로 고침 없이 바뀐다.</p>
        <a className="ui-btn ui-btn--primary demo-open" href="/" target="_blank" rel="noopener" data-testid="demo-open-customer">
          고객 화면 새 탭으로 열기
        </a>
      </header>
      <DemoState controls={controls} />
      <DemoActions controls={controls} />
    </main>
  );
}

/** src/boot.tsx가 끼우는 경로 (주 메뉴 틀 밖) */
export const demoRoute = (controls: DemoControls): ExtraRoute => ({ path: "/demo", element: <DemoPage controls={controls} /> });
