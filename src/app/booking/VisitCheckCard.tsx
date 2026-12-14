// 방문 전 확인 카드: 확정 예약이 시작 4시간 전 ~ 1시간 전일 때 홈에 뜬다 (원문 '예약 확인 4시간 전', N:46000 · consult-app domain/booking.ts showCheck).
// 이 때부터는 시간 · 날짜를 바꿀 수 없다(4시간 전까지만). 못 오면 취소.
import { useState } from "react";
import { useApi } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { Booking } from "../../api/types";
import { Button, Card } from "../../ui";

export function VisitCheckCard({ booking, onChanged }: { booking: Booking; onChanged: () => void }) {
  const api = useApi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await api.booking.confirmVisit(booking.id);
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Card title="방문 전 확인" className="booking-card" data-testid="visit-check">
      <p className="booking-slot">오늘 {booking.time} 예약이에요</p>
      {booking.visitConfirmed ? (
        <p className="booking-desc">확인했어요</p>
      ) : (
        <>
          <p className="booking-desc">도착하면 매장 태블릿에서 예약번호 {booking.code}로 방문 등록만 하면 돼요.</p>
          <p className="booking-note">예약 4시간 안이라 시간 · 날짜는 바꿀 수 없어요. 못 오시면 아래 예약 카드에서 취소해 주세요.</p>
          <Button block disabled={busy} onClick={confirm}>
            그대로 갈게요
          </Button>
        </>
      )}
      {error && (
        <p className="booking-error" role="alert">
          {error}
        </p>
      )}
    </Card>
  );
}
