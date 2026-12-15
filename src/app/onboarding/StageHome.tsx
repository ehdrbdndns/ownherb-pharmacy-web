// 6단계 전 홈 (이슈 #120): 앱을 연결한 뒤, 복약 문서가 생기기 전까지. 어느 단계인지는 rules/booking.ts homeStage.
//   틀(#122): intro · ended는 탭 없는 틀, pending · approved는 탭 다섯(승인 전 '상담 전 체크' 탭 잠김) — Frame · tabs.ts
//   intro    → 1단계 소개 화면 (IntroScreen)
//   pending  → '예약 확인 중' — 신청한 날짜 · 시간(예약 카드) · 한약사가 확인 중 · 바꾸기 · 취소. 상담 전 체크 카드는 아직 없다(탭은 잠김)
//   ended    → 거절 · 4시간 안에 확정 안 됨 + '다른 시간 고르기' → 소개 화면으로 돌아간 상태
//   approved → 'OOO님 · 상담까지 n일'(당일 '오늘 상담이 있어요') → 상담 전 체크. '다른 분' 예약 · 조제 보류는 안내 카드로
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18621 (상담 전 홈 ap73-hero: OOO 님 · 상담까지 n일 · 확정 전 '확인 중' · 119 안내)
import { Link } from "react-router";
import { formatSlot } from "../../api/clock";
import type { Booking, CourseHold, NoticeCard } from "../../api/types";
import { daysUntil, homeStage, nextBookings, PENDING_EXPIRE_MIN } from "../../rules/booking";
import { kstDate, kstTime } from "../../rules/date";
import { Notice } from "../../ui";
import { BookingCards } from "../booking/BookingCards";
import { bookPath } from "../booking/flow";
import { CheckCard } from "../check/CheckCard";
import { HoldCard } from "../course/HoldCard";
import "../course/continue.css";
import { NoticeList } from "../NoticeList";
import { IntroScreen } from "./IntroScreen";
import "./onboarding.css";

/** 만료 시각 글: 오늘이면 '15:00', 다른 날이면 '12월 15일 09:00' */
function expiryText(iso: string, now: Date) {
  const [, m, d] = kstDate(iso).split("-").map(Number);
  return kstDate(iso) === kstDate(now) ? `오늘 ${kstTime(iso)}` : `${m}월 ${d}일 ${kstTime(iso)}`;
}

function PendingHero({ booking, now }: { booking: Booking; now: Date }) {
  const proposed = booking.status === "시간 제안";
  return (
    <header className="stage-hero glow" data-testid="stage-pending">
      <p className="stage-eyebrow">예약 신청</p>
      <h1>예약 확인 중</h1>
      <p className="stage-lead">
        {proposed
          ? "한약사가 다른 시간을 제안했어요. 아래에서 그 시간으로 확정하거나 다른 시간을 골라 주세요."
          : "한약사가 신청하신 날짜와 시간을 확인하고 있어요. 확정되면 알림으로 알려 드려요."}
      </p>
      {!proposed && booking.expiresAt && (
        <p className="stage-note">
          {expiryText(booking.expiresAt, now)}까지 확정되지 않으면 예약이 닫혀요 (신청 뒤 {PENDING_EXPIRE_MIN / 60}시간). 그때는 다른 시간을 골라 주세요.
        </p>
      )}
      <p className="stage-note">상담 전 체크는 예약이 확정되면 열려요.</p>
    </header>
  );
}

function ApprovedHero({ booking, now }: { booking: Booking; now: Date }) {
  const n = daysUntil(booking, now);
  return (
    <header className="stage-hero glow" data-testid="stage-approved">
      <p className="stage-eyebrow">상담 전</p>
      <p className="stage-name">{booking.name}님</p>
      <h1>{n <= 0 ? "오늘 상담이 있어요" : `상담까지 ${n}일`}</h1>
      {/* 큰 시각 — 원문 A 2단계 홈 '17:30' 금색 명조. 아래 줄에 같은 시각이 글로 있어 읽기 프로그램에는 숨긴다 */}
      <p className="stage-when" aria-hidden="true">
        {booking.time}
      </p>
      <p className="stage-lead">{formatSlot(booking)} · 약국 방문</p>
    </header>
  );
}

function EndedNotice({ booking }: { booking: Booking }) {
  const declined = booking.status === "거절";
  return (
    <Notice
      tone="warn"
      title={declined ? "예약이 어려워요" : "예약이 확정되지 않았어요"}
      className="stage-ended"
      action={
        <Link to={bookPath()} className="ui-btn ui-btn--primary">
          다른 시간 고르기
        </Link>
      }
    >
      <p data-testid="stage-ended">
        {formatSlot(booking)} 예약
        {declined
          ? `을 한약사가 받지 못했어요${booking.declineReason ? ` · ${booking.declineReason}` : ""}.`
          : `이 ${PENDING_EXPIRE_MIN / 60}시간 안에 확정되지 않아 닫혔어요.`}
      </p>
    </Notice>
  );
}

const SAFETY_NOTE = "진단이 아닌 상담 참고예요. 숨쉬기 어렵거나 가슴이 아프면 바로 119에 연락하세요.";

export function StageHome({
  bookings,
  notices,
  hold,
  now,
  onChanged,
}: {
  bookings: Booking[];
  notices: NoticeCard[];
  hold: CourseHold | null;
  now: Date;
  onChanged: () => void;
}) {
  const stage = homeStage(bookings, now);
  const holdCard = hold && <HoldCard hold={hold} hasBooking={nextBookings(bookings, now).length > 0} />;

  if (stage.kind === "intro" || stage.kind === "ended")
    return (
      <div className="stage stage--intro">
        {holdCard}
        {stage.kind === "ended" && <EndedNotice booking={stage.booking} />}
        <IntroScreen showBook={stage.kind === "intro" && !hold} />
      </div>
    );

  return (
    <div className="stage">
      {stage.kind === "approved" ? <ApprovedHero booking={stage.booking} now={now} /> : <PendingHero booking={stage.booking} now={now} />}
      <div className="home-grid">
        <div className="home-notices">
          <NoticeList notices={notices} onChanged={onChanged} />
        </div>
        <div className="home-main">
          {holdCard}
          {stage.kind === "approved" && <CheckCard />}
          {/* 상담 시각이 지난 오늘(약 받기 전)에는 바꿀 예약이 없으니 카드도 없다 */}
          {nextBookings(bookings, now).length > 0 && <BookingCards bookings={bookings} now={now} onChanged={onChanged} />}
          {stage.kind === "approved" && <p className="stage-note">{SAFETY_NOTE}</p>}
        </div>
      </div>
    </div>
  );
}
