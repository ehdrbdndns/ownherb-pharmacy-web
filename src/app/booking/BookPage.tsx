// /book — 날짜 · 시간 고르기 (1단계 예약 첫 화면). 날짜는 월 달력(DayCalendar) — 처음엔 비어 있고, 날짜를 누르면 그날의 시간이 3열 칸으로 나온다. 예약할 수 없는 날 · 찬 시간(마감) · 지난 시간은 누를 수 없다.
// 들어오는 곳: 예약 없는 홈 · 상담 탭의 '상담 예약하기' 칸(#124), 앱 시작의 예약 단추(연결 전), 6단계 다음 상담 예약 · 보류 카드 · 바꾸기(?change).
// [그만두기]는 늘 홈(/)으로 — 연결 뒤면 예약 없는 홈, 연결 전이면 앱 시작. 거절 · 만료 까닭 · 보류 카드는 홈에 있다 (onboarding/StageHome NoBookingHome).
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { formatDay } from "../../api/clock";
import { useApi, useApiData, useNow } from "../../api/context";
import { nextBookings } from "../../rules/booking";
import { kstDate } from "../../rules/date";
import { Button, Chip, SkeletonScreen } from "../../ui";
import { DayCalendar } from "./DayCalendar";
import { bookConfirmPath, bookLinkPath, bookSearch, readBookParams } from "./flow";

const NOTE = { taken: "마감", past: "지남" } as const;

export function BookPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const now = useNow();
  const params = readBookParams(search);
  // 새 예약이면 연결한 사람의 진행 중 예약도 본다 — 본인 예약이 이미 있으면 맨 위에 알린다 (대상마다 하나씩이라 아이 · 다른 분은 그대로 예약할 수 있다)
  const { data } = useApiData(
    async (a) => {
      const [days, link, mine] = await Promise.all([a.booking.days({ changing: params.change }), a.link.status(), params.change ? [] : a.booking.mine()]);
      return { days, linked: link.linked, mine };
    },
    [params.change],
  );
  // 고른 날짜 · 시간은 주소(?date=&time=)에 둔다 — 뒤로 가기 · 새로 고침에도 남는다. 기록을 쌓지 않게 바꿔 끼운다(replace)
  // 화면은 바로 바뀌게 상태에 두고, 주소는 뒤따라 바꿔 끼운다 (주소만 쓰면 라우터 전환이 한 박자 늦어 시간 칸이 늦게 뜬다)
  const [{ date, time }, setPicked] = useState<{ date?: string; time?: string }>({ date: params.date, time: params.time });
  const pick = (next: { date?: string; time?: string }) => {
    setPicked(next);
    setSearch(bookSearch({ ...next, change: params.change }), { replace: true });
  };

  if (!data) return <SkeletonScreen label="예약할 수 있는 시간을 불러오는 중" />;
  const { days } = data;
  const selfBooked = !params.change && data.linked && nextBookings(data.mine, now).some((b) => b.target === "본인");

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
      {selfBooked && (
        <p className="book-lead" data-testid="book-self-booked">
          본인 예약이 이미 있어요. 시간을 바꾸려면 <Link to="/me">내 정보</Link>에서 바꿔 주세요. 아이 · 다른 분 예약은 여기서 할 수 있어요.
        </p>
      )}

      <div className="book-pick">
        <fieldset className="book-group">
          <legend>날짜</legend>
          <DayCalendar
            days={days}
            today={kstDate(now)}
            selected={shownDate}
            onPick={(d) => pick({ date: d })}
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
                    onChange={() => pick({ date: shownDate, time: s.time })}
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
