// 시연 페이지 '네이버 예약 들어옴' (ADR 0003 · #126 · #127) — 고객이 네이버로 예약하고 약국이 확인해 예약 확정 알림톡을 보낸 일을 흉내 낸다:
// 이름 · 휴대폰 번호 · 날짜 · 시간을 넣고 누르면 그 사람의 확정 예약이 생기고, 알림톡 대신 그 예약의 링크(/r/예약코드) 단추가 나온다.
// 링크는 새 탭으로 연다(고객 화면). 전달 때 src/demo와 함께 지운다.
import { useId, useState } from "react";
import type { DemoControls } from "../mock";
import { addDays } from "../rules/date";
import { formatPhoneApp } from "../rules/phone";
import { Button, usePhoneInput } from "../ui";

export function NaverBookingDemo({ controls, onResult }: { controls: DemoControls; onResult: (text: string) => void }) {
  const [name, setName] = useState("김민지");
  const [phone, setPhone] = useState("01012345678");
  const phoneInput = usePhoneInput(phone, setPhone, formatPhoneApp);
  // 비어 있으면 '내일'(시계가 가리키는 날 다음 날)을 쓴다 — 날짜를 넘겨도 늘 내일
  const [date, setDate] = useState("");
  const [time, setTime] = useState("11:00");
  const [link, setLink] = useState<string | null>(null);
  const nameId = useId();
  const phoneId = useId();
  const dateId = useId();
  const timeId = useId();
  const tomorrow = addDays(controls.today(), 1);

  const book = () => {
    const r = controls.naverBooking({ name, phone, date: date || tomorrow, time });
    onResult(r.text);
    setLink(r.link);
  };

  return (
    <div role="group" aria-label="네이버 예약" className="demo-section" data-testid="demo-naver">
      <p className="demo-title">네이버 예약</p>
      <div className="demo-row">
        <span className="demo-pair">
          <label htmlFor={nameId} className="demo-label">
            예약자 이름
          </label>
          <input id={nameId} className="demo-input" value={name} onChange={(e) => setName(e.target.value)} data-testid="demo-naver-name" />
        </span>
        <span className="demo-pair">
          <label htmlFor={phoneId} className="demo-label">
            예약자 휴대폰 번호
          </label>
          <input id={phoneId} className="demo-input" type="tel" inputMode="tel" {...phoneInput} data-testid="demo-naver-phone" />
        </span>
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
        <Button variant="secondary" className="demo-btn" onClick={book} data-testid="demo-naver-booking">
          네이버 예약 들어옴
        </Button>
        {link && (
          <a className="ui-btn ui-btn--primary demo-btn" href={link} target="_blank" rel="noopener" data-testid="demo-naver-link">
            알림톡 링크 열기
          </a>
        )}
      </div>
    </div>
  );
}
