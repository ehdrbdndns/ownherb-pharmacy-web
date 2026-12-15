// 예약 날짜 고르기: 월 달력(일~토 7열). 위에 'YYYY년 M월' + 이전 · 다음 달 단추 — 예약할 수 있는 날이 있는 달로만 간다.
// 누를 수 있는 날 = 예약 날짜 범위(api.booking.days) 안에서 빈 시간이 있는 날. 지난 날 · 범위 밖 · 쉬는(빈 시간 없는) 날은 흐리게 + disabled + aria-label '예약 불가'.
// 오늘은 숫자 밑줄 + '오늘', 고른 날은 금색 채움 + ✓ + 굵게 (색만으로 알리지 않는다). 칸 44 × 44 이상 · 사이 8 (글자 크게면 칸 높이만 늘어난다).
// 키보드: Tab · Enter로 고르고, 방향키로 누를 수 있는 이웃 날로 옮긴다.
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { formatDay } from "../../api/clock";
import type { BookingDay } from "../../api/types";
import { formatMonth, monthCells, monthOf, monthsOf, WEEKDAYS } from "../../rules/calendar";
import { addDays } from "../../rules/date";

const ARROW: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

export function DayCalendar({ days, today, selected, onPick }: { days: BookingDay[]; today: string; selected?: string; onPick: (date: string) => void }) {
  const monthId = useId();
  const grid = useRef<HTMLDivElement>(null);
  const months = monthsOf(days.map((d) => d.date));
  const [view, setView] = useState(monthOf(selected ?? days[0]?.date ?? today));
  const prev = [...months].reverse().find((m) => m < view);
  const next = months.find((m) => m > view);
  const free = new Set(days.filter((d) => d.slots.some((s) => s.state === "free")).map((d) => d.date));

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = ARROW[e.key];
    const from = (e.target as HTMLElement).closest<HTMLElement>("[data-date]")?.dataset.date;
    if (!step || !from) return;
    for (let n = 1; n <= 31; n++) {
      const to = grid.current?.querySelector<HTMLButtonElement>(`[data-date="${addDays(from, step * n)}"]:not(:disabled)`);
      if (to) {
        e.preventDefault();
        to.focus();
        return;
      }
    }
  };

  return (
    <div className="book-cal">
      <div className="book-cal-head">
        <button type="button" className="book-cal-nav" aria-label="이전 달" disabled={!prev} onClick={() => prev && setView(prev)}>
          <span aria-hidden="true">‹</span>
        </button>
        <p id={monthId} className="book-cal-month" aria-live="polite">
          {formatMonth(view)}
        </p>
        <button type="button" className="book-cal-nav" aria-label="다음 달" disabled={!next} onClick={() => next && setView(next)}>
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <div className="book-cal-week" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div ref={grid} className="book-days" role="group" aria-labelledby={monthId} onKeyDown={onKeyDown}>
        {monthCells(view).map((date, i) => {
          if (!date) return <span key={`blank-${i}`} className="book-day-blank" aria-hidden="true" />;
          const isToday = date === today;
          const ok = free.has(date);
          const on = date === selected;
          return (
            <button
              key={date}
              type="button"
              className="book-day"
              data-date={date}
              data-today={isToday ? "" : undefined}
              aria-pressed={on}
              aria-label={`${isToday ? "오늘 " : ""}${formatDay(date)}${ok ? "" : " 예약 불가"}`}
              disabled={!ok}
              onClick={() => onPick(date)}
            >
              <span className="book-day-num">{Number(date.slice(8, 10))}</span>
              <span className="book-day-mark" aria-hidden="true">
                {on ? "✓" : isToday ? "오늘" : " "}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
