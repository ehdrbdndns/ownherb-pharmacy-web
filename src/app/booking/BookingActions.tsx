// 예약 카드 아래 [예약 바꾸기] · [예약 취소]. 바꾸기는 예약 화면(/book?change=)으로 보내고, 취소는 카드 안에서 이유(고르지 않아도 됨)를 받는다.
import { useState } from "react";
import { Link } from "react-router";
import { CANCEL_REASONS, CHANGE_LATE, canChangeBooking } from "../../api/bookingRules";
import { useApi, useNow } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { Booking } from "../../api/types";
import { Button, Chip } from "../../ui";
import { bookPath } from "./flow";

export function BookingActions({ booking, showChange = true, onChanged }: { booking: Booking; showChange?: boolean; onChanged: () => void }) {
  const api = useApi();
  const now = useNow();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const cancel = async () => {
    setBusy(true);
    setError("");
    try {
      await api.booking.cancel(booking.id, reason);
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <div className="booking-actions">
      {showChange &&
        (canChangeBooking(booking, now) ? (
          <Link to={bookPath({ change: booking.id })} className="ui-btn ui-btn--secondary ui-btn--block">
            예약 바꾸기
          </Link>
        ) : (
          <p className="booking-note">{CHANGE_LATE}</p>
        ))}
      {cancelling ? (
        <fieldset className="booking-cancel">
          <legend>취소하는 이유</legend>
          <p className="booking-desc">고르지 않아도 돼요.</p>
          <div className="booking-reasons">
            {CANCEL_REASONS.map((r) => (
              <Chip key={r} selected={reason === r} onChange={(on) => setReason(on ? r : undefined)}>
                {r}
              </Chip>
            ))}
          </div>
          <Button block disabled={busy} onClick={cancel}>
            예약 취소하기
          </Button>
          <Button variant="quiet" block disabled={busy} onClick={() => setCancelling(false)}>
            닫기
          </Button>
        </fieldset>
      ) : (
        <Button variant="quiet" block onClick={() => setCancelling(true)}>
          예약 취소
        </Button>
      )}
      {error && (
        <p className="booking-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
