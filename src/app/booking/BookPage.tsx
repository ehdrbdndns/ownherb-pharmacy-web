// /book — 날짜 · 시간 고르기 (1단계 예약 첫 화면). 날짜는 월 달력(DayCalendar) — 처음엔 비어 있고, 날짜를 누르면 그날의 시간이 3열 칸으로 나온다. 예약할 수 없는 날 · 찬 시간(마감) · 지난 시간은 누를 수 없다.
// 들어오는 곳: 예약 없는 홈 · 상담 탭의 '상담 예약하기' 칸(#124), 앱 시작의 예약 단추(연결 전), 6단계 다음 상담 예약 · 보류 카드 · 바꾸기(?change).
// [그만두기]는 늘 홈(/)으로 — 연결 뒤면 예약 없는 홈, 연결 전이면 앱 시작. 거절 · 만료 까닭 · 보류 카드는 홈에 있다 (onboarding/StageHome NoBookingHome).
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { formatDay } from "../../api/clock";
import { useApi, useApiData, useNow } from "../../api/context";
import { kstDate } from "../../rules/date";
import { Button, Chip, SkeletonScreen } from "../../ui";
import { DayCalendar } from "./DayCalendar";
import { bookConfirmPath, bookLinkPath, readBookParams } from "./flow";

const NOTE = { taken: "마감", past: "지남" } as const;

export function BookPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const now = useNow();
  const params = readBookParams(search);
  const { data } = useApiData(async (a) => ({ days: await a.booking.days({ changing: params.change }) }), [params.change]);
  const [date, setDate] = useState(params.date);
  const [time, setTime] = useState(params.time);

  if (!data) return <SkeletonScreen label="예약할 수 있는 시간을 불러오는 중" />;
  const { days } = data;

  // 처음에는 아무 날도 고르지 않는다 — 날짜를 누르면 그날 시간이 나온다 (2026-12-16 사용자). 바꾸기 · 돌아오기로 날짜를 받아 오면 그날을 보인다
  const shownDate = date;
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

      <div className="book-pick">
        <fieldset className="book-group">
          <legend>날짜</legend>
          <DayCalendar
            days={days}
            today={kstDate(now)}
            selected={shownDate}
            onPick={(d) => {
              setDate(d);
              setTime(undefined);
            }}
          />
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
            {day.slots.every((s) => s.state !== "free") && <p className="book-empty">이날은 빈 시간이 없어요. 다른 날을 골라 주세요.</p>}
          </fieldset>
        )}
      </div>

      <div className="book-bar">
        <p className="book-picked" aria-live="polite">
          {picked && shownDate ? `${formatDay(shownDate)} ${picked}` : shownDate ? "시간을 골라 주세요" : "날짜를 골라 주세요"}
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
