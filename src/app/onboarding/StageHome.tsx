// 2단계 홈 (이슈 #120 → #123 → #124): 앱 연결 뒤, 복약 문서가 생기기 전까지. 어느 단계인지는 rules/booking.ts homeStage. 틀은 탭 넷(Frame · tabs.ts).
//   예약 없음(처음 · 취소 뒤) · 거절 · 만료 → NoBookingHome: 같은 틀에 '아직 예약이 없어요' + '상담 예약하기' 칸 (#124 — 날짜 · 시간으로 바로 보내지 않는다).
//   원문 A 2단계 홈 모양 그대로, 가운데 정렬: 작은 OWNHERB(로고 링크) → OOO 님 → 큰 명조 제목 → 아주 큰 시각
//   → '첫 상담 · 현대백화점 판교점' → 밑줄 링크 '바꾸기 · 취소' → '상담 전 체크하기' 칸 → 맨 아래 작은 안내(119)
//   approved → '오늘 상담이 있어요' · '상담까지 n일'
//   pending  → '예약 확인 중' · 신청한 시각 · 잠긴 체크 칸 · 4시간 마감 안내 한 줄 (시간 제안이면 그 안내 한 줄)
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18621~18625 (ap73 홈) · B-8 모양 :58061~58087 · 문구 :58319~58321
// 원문과 다른 점: '네이버 예약에서 바꾸기 · 취소' → '바꾸기 · 취소'(내 정보의 예약 카드로). '상담 전' 꼬리표 · 날짜 줄 · 알림 카드 · 머리 로고 줄은 원문 A처럼 뺐다.
//   우리 앱에만 있는 일시 상태(조제 보류 · 방문 전 확인 4시간 ~ 1시간 전)는 그때만 체크 칸 위에 카드로 보인다.
import { Link } from "react-router";
import { formatDay, formatSlot } from "../../api/clock";
import type { Booking, CourseHold } from "../../api/types";
import { daysUntil, homeStage, inVisitCheckWindow, nextBookings, PENDING_EXPIRE_MIN } from "../../rules/booking";
import { kstDate, kstTime } from "../../rules/date";
import { BookSlot } from "../booking/BookSlot";
import { VisitCheckCard } from "../booking/VisitCheckCard";
import { CheckSlot } from "../check/CheckSlot";
import { HoldCard } from "../course/HoldCard";
import "../course/continue.css";
import { Logo } from "../Logo";
import "./onboarding.css";

export const STAGE_PLACE = "첫 상담 · 현대백화점 판교점";
export const SAFETY_NOTE = "진단이 아닌 상담 참고용이에요. 숨쉬기 어렵거나 가슴이 아프면 바로 119에 연락하세요.";
/** 바꾸기 · 취소는 내 정보의 '다음 예약' 카드에서 (예약 바꾸기 · 취소 · 제안 받기) */
export const CHANGE_PATH = "/me";

/** 만료 시각 글: 오늘이면 '오늘 15:00', 다른 날이면 '12월 15일 09:00' */
function expiryText(iso: string, now: Date) {
  const [, m, d] = kstDate(iso).split("-").map(Number);
  return kstDate(iso) === kstDate(now) ? `오늘 ${kstTime(iso)}` : `${m}월 ${d}일 ${kstTime(iso)}`;
}

function title(booking: Booking, now: Date) {
  if (booking.status !== "확정") return "예약 확인 중";
  const n = daysUntil(booking, now);
  return n <= 0 ? "오늘 상담이 있어요" : `상담까지 ${n}일`;
}

/** 승인 전 작은 안내 한 줄: 4시간 마감 · 시간 제안 */
function pendingNote(booking: Booking, now: Date) {
  if (booking.status === "시간 제안") return "한약사가 다른 시간을 제안했어요. ‘바꾸기 · 취소’에서 그 시간으로 확정하거나 다른 시간을 골라 주세요.";
  if (!booking.expiresAt) return null;
  return `${expiryText(booking.expiresAt, now)}까지 확정되지 않으면 예약이 닫혀요 (신청 뒤 ${PENDING_EXPIRE_MIN / 60}시간).`;
}

export function StageHome({ bookings, hold, now, onChanged }: { bookings: Booking[]; hold: CourseHold | null; now: Date; onChanged: () => void }) {
  const stage = homeStage(bookings, now);
  if (stage.kind !== "pending" && stage.kind !== "approved") return null;
  const { booking } = stage;
  const approved = stage.kind === "approved";
  const canChange = nextBookings(bookings, now).length > 0; // 상담 시각이 지난 오늘(약 받기 전)에는 바꿀 예약이 없다
  const note = approved ? null : pendingNote(booking, now);

  return (
    <div className="stage" data-testid="stage-home">
      <header className="stage-hero glow-host" data-testid={approved ? "stage-approved" : "stage-pending"}>
        <Logo short className="stage-wm" />
        <p className="stage-name">{booking.name} 님</p>
        <h1 className="glow">{title(booking, now)}</h1>
        <p className="stage-when">{booking.time}</p>
        {/* 확정이면 '상담까지 n일'이 날짜를 말한다. 확인 중에는 날짜를 같은 줄 앞에 둔다 */}
        <p className="stage-place">{approved ? STAGE_PLACE : `${formatDay(booking.date)} · ${STAGE_PLACE}`}</p>
        {canChange && (
          <Link to={CHANGE_PATH} className="stage-change">
            바꾸기 · 취소
          </Link>
        )}
        {note && <p className="stage-note">{note}</p>}
      </header>
      {hold && <HoldCard hold={hold} hasBooking={canChange} />}
      {approved && inVisitCheckWindow(booking, now) && <VisitCheckCard booking={booking} onChanged={onChanged} />}
      <CheckSlot where={approved ? "approved" : "pending"} />
      <p className="stage-note stage-safety">{SAFETY_NOTE}</p>
    </div>
  );
}

/** 거절 · 만료 까닭 한 줄 (예약 없는 홈의 큰 글씨 아래) */
export function endedText(booking: Booking) {
  return booking.status === "거절"
    ? `${formatSlot(booking)} 예약은 상담이 어려워요${booking.declineReason ? ` · ${booking.declineReason}` : ""}.`
    : `${formatSlot(booking)} 예약이 ${PENDING_EXPIRE_MIN / 60}시간 안에 확정되지 않아 닫혔어요.`;
}

/**
 * 예약 없는 홈 (#124): 연결 · 동의 뒤 예약이 없을 때 · 예약을 취소한 뒤 · 거절 · 만료 뒤.
 * 2단계 홈과 같은 틀: 작은 OWNHERB → OOO 님 → 큰 명조 '아직 예약이 없어요' → (거절 · 만료 까닭 한 줄) → '상담 예약하기' 칸 → 119 안내.
 * 조제 보류 중이면 보류 카드를 칸 위에 둔다(카드 안 예약 단추는 칸과 겹쳐 뺀다).
 */
export function NoBookingHome({ name, ended, hold }: { name: string; ended: Booking | null; hold: CourseHold | null }) {
  return (
    <div className="stage" data-testid="stage-home">
      <header className="stage-hero glow-host" data-testid="stage-none">
        <Logo short className="stage-wm" />
        <p className="stage-name">{name} 님</p>
        <h1 className="glow">아직 예약이 없어요</h1>
        {ended && (
          <p className="stage-note" data-testid="stage-ended">
            {endedText(ended)}
          </p>
        )}
      </header>
      {hold && <HoldCard hold={hold} hasBooking={false} noBookButton />}
      <BookSlot />
      <p className="stage-note stage-safety">{SAFETY_NOTE}</p>
    </div>
  );
}
