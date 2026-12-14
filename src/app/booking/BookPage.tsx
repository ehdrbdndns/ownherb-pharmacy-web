// /book — 날짜 · 시간 고르기 (1단계 예약 첫 화면). 찬 시간(마감) · 지난 시간은 누를 수 없다.
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { formatDay } from "../../api/clock";
import { useApi, useApiData } from "../../api/context";
import { Button, Chip, SkeletonScreen } from "../../ui";
import { bookConfirmPath, bookLinkPath, readBookParams } from "./flow";

const NOTE = { taken: "마감", past: "지남" } as const;

export function BookPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const params = readBookParams(search);
  const { data: days } = useApiData((a) => a.booking.days({ changing: params.change }), [params.change]);
  const [date, setDate] = useState(params.date);
  const [time, setTime] = useState(params.time);

  if (!days) return <SkeletonScreen label="예약할 수 있는 시간을 불러오는 중" />;

  const shownDate = date ?? days.find((d) => d.slots.some((s) => s.state === "free"))?.date ?? days[0]?.date;
  const day = days.find((d) => d.date === shownDate);
  const picked = day?.slots.find((s) => s.time === time && s.state === "free") ? time : undefined;

  const next = async () => {
    if (!shownDate || !picked) return;
    const p = { date: shownDate, time: picked, change: params.change };
    const linked = params.change ? true : (await api.link.status()).linked;
    navigate(linked ? bookConfirmPath(p) : bookLinkPath(p));
  };

  return (
    <section className="book">
      <h1>{params.change ? "예약 시간 바꾸기" : "상담 예약"}</h1>
      <p className="book-lead">날짜와 시간을 고르면 한약사가 확인해 확정해 드려요. 예약금은 없어요.</p>

      <fieldset className="book-group">
        <legend>날짜</legend>
        <div className="book-days">
          {days.map((d, i) => (
            <Chip
              key={d.date}
              selected={d.date === shownDate}
              onChange={() => {
                setDate(d.date);
                setTime(undefined);
              }}
            >
              {i === 0 ? `오늘 ${formatDay(d.date)}` : formatDay(d.date)}
            </Chip>
          ))}
        </div>
      </fieldset>

      {day && (
        <fieldset className="book-group">
          <legend>시간</legend>
          <div className="book-slots">
            {day.slots.map((s) => {
              const note = s.state === "free" ? "" : NOTE[s.state];
              return (
                <Chip
                  key={s.time}
                  className="book-slot"
                  selected={s.time === picked}
                  disabled={s.state !== "free"}
                  aria-label={note ? `${s.time} ${note}` : s.time}
                  onChange={() => setTime(s.time)}
                >
                  <span>{s.time}</span>
                  {note && <span className="book-slot-note">{note}</span>}
                </Chip>
              );
            })}
          </div>
          {day.slots.every((s) => s.state !== "free") && <p className="book-empty">이 날은 빈 시간이 없어요. 다른 날을 골라 주세요.</p>}
        </fieldset>
      )}

      <div className="book-bar">
        <p className="book-picked" aria-live="polite">
          {picked && shownDate ? `${formatDay(shownDate)} ${picked}` : "시간을 골라 주세요"}
        </p>
        <div className="ui-row">
          <Link to="/" className="ui-btn ui-btn--quiet">
            그만두기
          </Link>
          <Button disabled={!picked} onClick={next}>
            다음
          </Button>
        </div>
      </div>
    </section>
  );
}
