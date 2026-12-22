// /consult — 약을 받기 전의 아래 탭 '상담'. 약을 받은 뒤는 app/stage6/CourseTabs.tsx.
// 확정 예약이 있으면(탭 넷, #123) '첫 상담 예약' 카드: 예약 시각 · D-n · [네이버 예약에서 바꾸기 · 취소] (원문 2단계 상담 탭 N:18611~18614).
// 예약이 없으면(#124) 같은 카드에 '아직 예약이 없어요' + 홈과 같은 '상담 예약하기' 칸(네이버 예약).
import { formatSlot } from "../../api/clock";
import { useApiData, useNow } from "../../api/context";
import type { Booking } from "../../api/types";
import { daysUntil, homeStage } from "../../rules/booking";
import { BookSlot } from "../booking/BookSlot";
import { NAVER_CHANGE_TEXT, NaverLink } from "../NaverLink";
import { Card, SkeletonScreen } from "../../ui";
import "./ask.css";

/** 첫 상담 예약 (수령 전): 머리 오른쪽 표시 = D-n · 오늘 (원문 N:18613). 바꾸기 · 취소는 네이버 예약에서 */
function FirstBooking({ booking, now }: { booking: Booking; now: Date }) {
  const n = daysUntil(booking, now);
  return (
    <>
      <Card title="첫 상담 예약" className="ask-first" data-testid="first-booking">
        <p className="ask-first-row">
          <span>예약 시각</span>
          <em data-testid="first-booking-state">{n <= 0 ? "오늘" : `D-${n}`}</em>
        </p>
        <p className="ask-first-when">{formatSlot(booking)}</p>
        <p className="ask-first-where">약국 방문 · 현대백화점 판교점 지하 1층 토탈 헬스케어</p>
        <NaverLink className="stage-change">{NAVER_CHANGE_TEXT}</NaverLink>
      </Card>
      <p className="ask-first-note">상담 전 체크는 홈에서 할 수 있어요. 바꾸기와 취소는 네이버 예약에서 받아요.</p>
    </>
  );
}

export function ConsultPage() {
  const now = useNow();
  const { data: bookings } = useApiData((a) => a.booking.mine());
  const stage = bookings && homeStage(bookings, now);

  return (
    <section className="ask">
      <h1>상담</h1>
      {!stage ? (
        <SkeletonScreen label="상담을 불러오는 중" />
      ) : stage.kind === "confirmed" ? (
        <FirstBooking booking={stage.booking} now={now} />
      ) : (
        <>
          <Card title="첫 상담 예약" className="ask-first" data-testid="first-booking-none">
            <p className="ask-first-when">아직 예약이 없어요</p>
          </Card>
          <BookSlot />
        </>
      )}
    </section>
  );
}
