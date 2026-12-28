// 시연 페이지 '수령 완료' (티켓 #113) — 상담실에서 약을 건네는 일을 흉내 낸다: 예시 드릴 것 · 복용 일수 · 수령일을 골라 누르면 복약 문서가 생기고 고객 홈이 복약 중으로 바뀐다.
// 전달 때 src/demo와 함께 지운다.
import { useId, useState } from "react";
import { DEMO_PICKUP_PRESETS, type DemoControls } from "../mock";
import { Button } from "../ui";

export function PickupDemo({ controls, onResult }: { controls: DemoControls; onResult: (text: string) => void }) {
  const [preset, setPreset] = useState(DEMO_PICKUP_PRESETS[0].id);
  const [days, setDays] = useState("14");
  // 비어 있으면 '오늘'(시계가 가리키는 날)을 쓴다
  const [receivedOn, setReceivedOn] = useState("");
  // 아이 계정의 약이면 아이 이름 (복약 문서가 아이 것이 되고 홈 인사에 아이 이름이 보인다)
  const [child, setChild] = useState("");
  const [noDosing, setNoDosing] = useState(false);
  const dosingId = useId();
  const childId = useId();
  const presetId = useId();
  const daysId = useId();
  const dateId = useId();
  const today = controls.today();

  return (
    <div role="group" aria-label="수령 완료" className="demo-section" data-testid="demo-pickup">
      <p className="demo-title">수령 완료</p>
      <div className="demo-row">
        <label htmlFor={presetId} className="demo-label">
          예시 드릴 것
        </label>
        <select id={presetId} className="demo-input" value={preset} onChange={(e) => setPreset(e.target.value)} data-testid="demo-pickup-preset">
          {DEMO_PICKUP_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>
      <div className="demo-row">
        <span className="demo-pair">
          <label htmlFor={daysId} className="demo-label">
            복용 일수
          </label>
          <input id={daysId} className="demo-input" type="number" min={1} max={120} value={days} onChange={(e) => setDays(e.target.value)} data-testid="demo-pickup-days" />
        </span>
        <span className="demo-pair">
          <label htmlFor={dateId} className="demo-label">
            수령일
          </label>
          <input id={dateId} className="demo-input" type="date" max={today} value={receivedOn || today} onChange={(e) => setReceivedOn(e.target.value)} data-testid="demo-pickup-date" />
        </span>
      </div>
      <div className="demo-row">
        <label htmlFor={childId} className="demo-label">
          아이 이름 (아이 약이면)
        </label>
        <input id={childId} className="demo-input" type="text" value={child} onChange={(e) => setChild(e.target.value)} data-testid="demo-pickup-child" />
      </div>
      <div className="demo-row">
        <label htmlFor={dosingId} className="demo-label">
          복용법
        </label>
        <select id={dosingId} className="demo-input" value={noDosing ? "none" : "set"} onChange={(e) => setNoDosing(e.target.value === "none")} data-testid="demo-pickup-dosing">
          <option value="set">한약사가 정함</option>
          <option value="none">아직 정하지 않음</option>
        </select>
      </div>
      <div className="demo-row">
        <Button
          variant="secondary"
          className="demo-btn"
          onClick={() => onResult(controls.completePickup({ preset, days: Math.trunc(Number(days)), receivedOn: receivedOn || today, forChild: child.trim() || undefined, noDosing }))}
          data-testid="demo-pickup-done"
        >
          수령 완료
        </Button>
      </div>
    </div>
  );
}
