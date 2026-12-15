// /book — 날짜 · 시간 고르기 (1단계 예약 첫 화면). 찬 시간(마감) · 지난 시간은 누를 수 없다.
// 연결했는데 진행 중인 예약이 없는 사람의 홈도 여기다 (#123 — 1단계 소개 화면 없음): 거절 · 만료면 그 까닭, 조제 보류면 보류 카드를 위에 둔다.
// 그때는 돌아갈 홈이 이 화면이라 [그만두기]가 없다. 앱 시작의 예약 단추로 온 사람(연결 전)은 [그만두기]로 앱 시작에 돌아간다.
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { formatDay, formatSlot } from "../../api/clock";
import { useApi, useApiData, useNow } from "../../api/context";
import type { Booking } from "../../api/types";
import { homeStage, PENDING_EXPIRE_MIN } from "../../rules/booking";
import { Button, Chip, Notice, SkeletonScreen } from "../../ui";
import { HoldCard } from "../course/HoldCard";
import "../course/continue.css";
import { bookConfirmPath, bookLinkPath, readBookParams } from "./flow";

/** 거절 · 4시간 안에 확정 안 됨 — 날짜 · 시간 고르기 위 한 칸 */
function EndedNotice({ booking }: { booking: Booking }) {
  const declined = booking.status === "거절";
  return (
    <Notice tone="warn" title={declined ? "예약이 어려워요" : "예약이 확정되지 않았어요"} className="book-ended">
      <p data-testid="stage-ended">
        {formatSlot(booking)} 예약
        {declined
          ? `을 한약사가 받지 못했어요${booking.declineReason ? ` · ${booking.declineReason}` : ""}.`
          : `이 ${PENDING_EXPIRE_MIN / 60}시간 안에 확정되지 않아 닫혔어요.`}{" "}
        다른 시간을 골라 주세요.
      </p>
    </Notice>
  );
}

const NOTE = { taken: "마감", past: "지남" } as const;

export function BookPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const params = readBookParams(search);
  const now = useNow();
  const { data } = useApiData(async (a) => {
    const [days, link, bookings, course, hold] = await Promise.all([a.booking.days({ changing: params.change }), a.link.status(), a.booking.mine(), a.course.current(), a.course.hold()]);
    return { days, linked: link.linked, bookings, inCourse: !!course, hold };
  }, [params.change]);
  const [date, setDate] = useState(params.date);
  const [time, setTime] = useState(params.time);

  if (!data) return <SkeletonScreen label="예약할 수 있는 시간을 불러오는 중" />;
  const { days } = data;
  const stage = homeStage(data.bookings, now);
  // 연결했고 복약 전이고 진행 중인 예약이 없으면 이 화면이 홈이다
  const isHome = !params.change && data.linked && !data.inCourse && (stage.kind === "none" || stage.kind === "ended");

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
      {isHome && stage.kind === "ended" && <EndedNotice booking={stage.booking} />}
      {isHome && data.hold && <HoldCard hold={data.hold} hasBooking={false} onBookPage />}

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
          {!isHome && (
            <Link to="/" className="ui-btn ui-btn--quiet">
              그만두기
            </Link>
          )}
          <Button disabled={!picked} onClick={next}>
            다음
          </Button>
        </div>
      </div>
    </section>
  );
}
