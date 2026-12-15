// 예약 상태 카드 (내 정보 · 6단계 홈의 다음 상담): 예약 없음 · 한약사 승인 대기 · 확정 · 시간 제안(받기 / 다른 시간 고르기) · 거절 · 만료(4시간 안에 확정 안 됨).
import { useState } from "react";
import { Link } from "react-router";
import { formatSlot } from "../../api/clock";
import { useApi } from "../../api/context";
import { errorMessage } from "../../api/errors";
import { targetLabel } from "../../rules/booking";
import type { Booking } from "../../api/types";
import { Button, Card } from "../../ui";
import { BookingActions } from "./BookingActions";
import { bookPath } from "./flow";

/** 홈에 보일 예약: 가장 나중에 신청한 것 (취소한 것은 뺀다) */
export function currentBooking(list: Booking[]): Booking | null {
  return [...list].reverse().find((b) => b.status !== "취소") ?? null;
}

/** 상담받는 분 (대상). 본인이 아니면 이름 옆에 아이 · 다른 분 */
function Who({ booking }: { booking: Booking }) {
  return (
    <p className="booking-who">
      <span className="booking-label">상담받는 분</span> {targetLabel(booking)}
    </p>
  );
}

const STEPS = ["신청", "한약사 확인", "확정"] as const;

function Steps({ done }: { done: number }) {
  return (
    <ol className="booking-steps" aria-label="예약 진행">
      {STEPS.map((s, i) => (
        <li key={s} data-done={i < done ? "" : undefined} aria-current={i === done - 1 ? "step" : undefined}>
          <span aria-hidden="true">{i < done ? "✓" : i + 1}</span> {s}
        </li>
      ))}
    </ol>
  );
}

export function BookingCard({ booking, onChanged }: { booking: Booking | null; onChanged: () => void }) {
  const api = useApi();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!booking)
    return (
      <Card title="상담 예약" className="booking-card" data-testid="booking-card">
        <p>날짜와 시간을 고르면 한약사가 확인해 확정해 드려요. 예약금은 없어요.</p>
        <Link to={bookPath()} className="ui-btn ui-btn--primary ui-btn--block">
          상담 예약하기
        </Link>
      </Card>
    );

  const slot = (
    <>
      <p className="booking-slot">{formatSlot(booking)}</p>
      <Who booking={booking} />
    </>
  );
  const code = (
    <p className="booking-code">
      예약번호 <strong>{booking.code}</strong>
    </p>
  );

  switch (booking.status) {
    case "승인 대기":
      return (
        <Card title="한약사 승인 대기" className="booking-card" data-testid="booking-card">
          {slot}
          {code}
          <p className="booking-desc">신청했어요. 한약사가 확인하면 보통 30분 안에 확정 알림을 드려요.</p>
          <Steps done={1} />
          <BookingActions booking={booking} onChanged={onChanged} />
        </Card>
      );
    case "확정":
      return (
        <Card title="예약이 확정됐어요" className="booking-card" data-testid="booking-card">
          {slot}
          {code}
          <p className="booking-desc">도착하면 매장 태블릿에서 예약번호로 방문 등록만 하면 돼요.</p>
          <Steps done={3} />
          <BookingActions booking={booking} onChanged={onChanged} />
        </Card>
      );
    case "시간 제안": {
      const proposed = booking.proposed;
      const accept = async () => {
        setBusy(true);
        setError("");
        try {
          await api.booking.acceptProposal(booking.id);
          onChanged();
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setBusy(false);
        }
      };
      return (
        <Card title="한약사가 다른 시간을 제안했어요" className="booking-card" data-testid="booking-card">
          <Who booking={booking} />
          <p className="booking-desc">원하신 {formatSlot(booking)}에는 상담이 어려워요.</p>
          {proposed && (
            <p className="booking-slot">
              <span className="booking-label">제안 시간</span> {formatSlot(proposed)}
            </p>
          )}
          <Steps done={2} />
          <div className="booking-actions">
            {proposed && (
              <Button block disabled={busy} onClick={accept}>
                {formatSlot(proposed)}로 확정
              </Button>
            )}
            <Link to={bookPath({ change: booking.id })} className="ui-btn ui-btn--secondary ui-btn--block">
              다른 시간 고르기
            </Link>
          </div>
          <BookingActions booking={booking} showChange={false} onChanged={onChanged} />
          {error && (
            <p className="booking-error" role="alert">
              {error}
            </p>
          )}
        </Card>
      );
    }
    case "거절":
    case "취소":
    case "만료":
      return (
        <Card title={booking.status === "만료" ? "예약이 확정되지 않았어요" : "예약이 어려워요"} className="booking-card" data-testid="booking-card">
          {slot}
          {booking.declineReason && <p className="booking-desc">{booking.declineReason}</p>}
          <Link to={bookPath()} className="ui-btn ui-btn--primary ui-btn--block">
            다른 시간으로 예약하기
          </Link>
        </Card>
      );
  }
}
