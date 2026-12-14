// 시연 판 — 상담실이 하던 일을 화면 구석에서 대신 누른다 (설계서 #102 '시연 판').
// 가짜 구현(src/mock) 위에서만 동작하고, 전달 때 src/mock과 함께 이 폴더를 지운다.
// 상담실 동작 단추(예약 승인 · 수령 완료 …)는 각 티켓이 DemoControls에 함수를 더하고 아래 SECTIONS에 한 묶음을 더한다.
// 동작은 결과 글을 돌려주고, 판이 그 글을 한 줄로 보인다(role=status).
import { useEffect, useId, useReducer, useState } from "react";
import { useNavigate } from "react-router";
import { DEMO_CODE, type DemoControls } from "../mock";
import { PickupDemo } from "./PickupDemo";

/** 상담실 흉내 단추 묶음. 다음 티켓은 여기에 { title, testid, actions } 하나를 더한다 */
const SECTIONS: { title: string; testid: string; actions: { label: string; testid: string; run: (c: DemoControls) => string }[] }[] = [
  {
    title: "예약 승인",
    testid: "demo-booking",
    actions: [
      { label: "예약 확정", testid: "demo-approve", run: (c) => c.approveBooking() },
      { label: "시간 제안", testid: "demo-propose", run: (c) => c.proposeBookingTime() },
      { label: "거절", testid: "demo-decline", run: (c) => c.declineBooking() },
      { label: "방문 3시간 전으로", testid: "demo-visit-soon", run: (c) => c.skipToVisitSoon() },
    ],
  },
  {
    title: "보호자 동의",
    testid: "demo-guardian",
    actions: [{ label: "보호자 동의함", testid: "demo-guardian-agree", run: (c) => c.agreeGuardian() }],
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

export function DemoPanel({ controls }: { controls: DemoControls }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState("1");
  const [result, setResult] = useState("");
  const [, refresh] = useReducer((n: number) => n + 1, 0); // 날짜를 넘기면 수령일 기본값(오늘)을 다시 읽는다
  const dayCount = Math.min(60, Math.max(1, Math.trunc(Number(days)) || 1));
  const navigate = useNavigate();
  const bodyId = useId();
  // 시연 판 단추가 화면 끝 내용을 가리지 않게 틀에 여백을 더한다 (app.css html[data-demo])
  useEffect(() => {
    document.documentElement.setAttribute("data-demo", "");
    return () => document.documentElement.removeAttribute("data-demo");
  }, []);
  const daysId = useId();

  return (
    <aside className="demo-panel" aria-label="시연 판" data-testid="demo-panel">
      <button
        type="button"
        className="demo-toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
        data-testid="demo-toggle"
      >
        시연 판
      </button>
      {open && (
        <div id={bodyId} className="demo-body">
          {SECTIONS.map((sec) => (
            <div key={sec.title} role="group" aria-label={sec.title} className="demo-section" data-testid={sec.testid}>
              <p className="demo-title">{sec.title}</p>
              <div className="demo-row">
                {sec.actions.map((a) => (
                  <button key={a.label} type="button" onClick={() => setResult(a.run(controls))} data-testid={a.testid}>
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <PickupDemo controls={controls} onResult={setResult} />
          <p className="demo-note">인증번호 {DEMO_CODE}</p>
          <p className="demo-result" role="status" data-testid="demo-result">
            {result}
          </p>
          <div className="demo-row">
            <label htmlFor={daysId}>넘길 날수</label>
            <input
              id={daysId}
              type="number"
              min={1}
              max={60}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              data-testid="demo-days"
            />
            <button type="button" onClick={() => {
                controls.advanceDays(dayCount);
                refresh();
              }} data-testid="demo-advance">
              날짜 넘기기
            </button>
            <button type="button" onClick={() => {
                setResult(controls.toNextCheckIn());
                refresh();
              }} data-testid="demo-next-check-in">
              다음 점검 날로
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              controls.reset();
              setDays("1");
              setResult("");
              navigate("/");
            }}
            data-testid="demo-reset"
          >
            처음으로
          </button>
        </div>
      )}
    </aside>
  );
}
