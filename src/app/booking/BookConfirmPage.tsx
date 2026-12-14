// /book/confirm — 고른 시간 · 예약자 확인 → [예약 신청] (바꾸기면 [이 시간으로 바꾸기]) → 홈.
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { formatSlot } from "../../api/clock";
import { useApi, useApiData } from "../../api/context";
import { ApiError, errorMessage } from "../../api/errors";
import { Button, Card, SkeletonScreen } from "../../ui";
import { bookLinkPath, bookPath, chosenSlot, readBookParams } from "./flow";

export function BookConfirmPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const params = readBookParams(search);
  const slot = chosenSlot(params);
  const { data: link } = useApiData((a) => a.link.status());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; retime: boolean }>();

  if (!slot) return <Navigate to={bookPath()} replace />;
  if (!link) return <SkeletonScreen label="예약 내용을 불러오는 중" />;
  if (!link.linked) return <Navigate to={bookLinkPath(params)} replace />;

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      if (params.change) await api.booking.change(params.change, slot);
      else await api.booking.request(slot);
      navigate("/", { replace: true });
    } catch (e) {
      setError({ message: errorMessage(e), retime: e instanceof ApiError && e.code === "slot-taken" });
      setBusy(false);
    }
  };

  return (
    <section className="book book--narrow">
      <h1>{params.change ? "바꿀 시간 확인" : "예약 확인"}</h1>
      <Card className="book-summary">
        <dl className="book-dl">
          <dt>날짜 · 시간</dt>
          <dd>{formatSlot(slot)}</dd>
          <dt>예약자</dt>
          <dd>
            {link.name} · {link.phone}
          </dd>
          <dt>예약금</dt>
          <dd>없어요</dd>
        </dl>
      </Card>
      <p className="book-lead">
        {params.change ? "바꾸면 한약사가 새 시간을 다시 확인해요." : "신청하면 한약사가 확인해 확정해 드려요."} 결과는 홈 알림으로 알려 드려요.
      </p>
      {error && (
        <p className="booking-error" role="alert">
          {error.message}
        </p>
      )}
      <div className="book-actions">
        <Button block disabled={busy} onClick={submit}>
          {params.change ? "이 시간으로 바꾸기" : "예약 신청"}
        </Button>
        <Link to={bookPath(error?.retime ? { change: params.change } : params)} className="ui-btn ui-btn--quiet">
          시간 다시 고르기
        </Link>
      </div>
    </section>
  );
}
