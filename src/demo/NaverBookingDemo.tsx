// 시연 페이지 '네이버 예약 들어옴' (ADR 0003 · #126) — 고객이 네이버로 예약하고 약국이 확인한 일을 흉내 낸다:
// 날짜 · 시간을 골라 누르면 지금 연결한 사람(본인)의 확정 예약이 생기고 고객 홈이 '상담까지 n일'로 바뀐다.
// 전달 때 src/demo와 함께 지운다.
import { useId, useState } from "react";
import type { DemoControls } from "../mock";
import { addDays } from "../rules/date";
import { Button } from "../ui";

export function NaverBookingDemo({ controls, onResult }: { controls: DemoControls; onResult: (text: string) => void }) {
  // 비어 있으면 '내일'(시계가 가리키는 날 다음 날)을 쓴다 — 날짜를 넘겨도 늘 내일
  const [date, setDate] = useState("");
  const [time, setTime] = useState("11:00");
  const dateId = useId();
  const timeId = useId();
  const tomorrow = addDays(controls.today(), 1);

  return (
    <div role="group" aria-label="네이버 예약" className="demo-section" data-testid="demo-naver">
      <p className="demo-title">네이버 예약</p>
      <div className="demo-row">
        <span className="demo-pair">
          <label htmlFor={dateId} className="demo-label">
            날짜
          </label>
          <input id={dateId} className="demo-input" type="date" value={date || tomorrow} onChange={(e) => setDate(e.target.value)} data-testid="demo-naver-date" />
        </span>
        <span className="demo-pair">
          <label htmlFor={timeId} className="demo-label">
            시간
          </label>
          <input id={timeId} className="demo-input" type="time" step={1800} value={time} onChange={(e) => setTime(e.target.value)} data-testid="demo-naver-time" />
        </span>
        <Button variant="secondary" className="demo-btn" onClick={() => onResult(controls.naverBooking({ date: date || tomorrow, time }))} data-testid="demo-naver-booking">
          네이버 예약 들어옴
        </Button>
      </div>
    </div>
  );
}
