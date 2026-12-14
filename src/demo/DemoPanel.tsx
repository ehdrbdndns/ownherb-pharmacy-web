// 시연 판 — 상담실이 하던 일을 화면 구석에서 대신 누른다 (설계서 #102 '시연 판').
// 가짜 구현(src/mock) 위에서만 동작하고, 전달 때 src/mock과 함께 이 폴더를 지운다.
// 상담실 동작 단추(예약 승인 · 수령 완료 …)는 각 티켓이 DemoControls에 함수를 더하고 여기에 단추를 단다.
import { useId, useState } from "react";
import { useNavigate } from "react-router";
import type { DemoControls } from "../mock";

export function DemoPanel({ controls }: { controls: DemoControls }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState("1");
  const dayCount = Math.min(60, Math.max(1, Math.trunc(Number(days)) || 1));
  const navigate = useNavigate();
  const bodyId = useId();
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
            <button type="button" onClick={() => controls.advanceDays(dayCount)} data-testid="demo-advance">
              날짜 넘기기
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              controls.reset();
              setDays("1");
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
