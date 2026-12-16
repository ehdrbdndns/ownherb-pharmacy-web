// /book/confirm — (연결 · 동의를 마친 뒤) 고른 시간 · 대상(본인 · 휴대폰 없는 아이 · 다른 분) · 예약자 확인 → [예약 신청] (바꾸기면 [이 시간으로 바꾸기]) → 홈.
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { formatSlot } from "../../api/clock";
import { useApi, useApiData } from "../../api/context";
import { ApiError, errorMessage } from "../../api/errors";
import type { BookingTarget, BookingTargetKind } from "../../api/types";
import { Button, Card, Chip, SkeletonScreen, TextField } from "../../ui";
import { reqDone } from "../../rules/check/consent";
import { bookConsentPath, bookLinkPath, bookPath, chosenSlot, readBookParams } from "./flow";

export function BookConfirmPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const params = readBookParams(search);
  const slot = chosenSlot(params);
  const { data: who } = useApiData(async (a) => {
    const [link, consent] = await Promise.all([a.link.status(), a.link.consent()]);
    return { link, consented: reqDone(consent) };
  });
  const { data: mine } = useApiData((a) => (params.change ? a.booking.mine() : Promise.resolve([])), [params.change]);
  const [kind, setKind] = useState<BookingTargetKind>("본인");
  const [kidName, setKidName] = useState("");
  const [otherName, setOtherName] = useState("");
  const [otherPhone, setOtherPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; retime: boolean }>();

  if (!slot) return <Navigate to={bookPath()} replace />;
  if (!who || !mine) return <SkeletonScreen label="예약 내용을 불러오는 중" />;
  const { link } = who;
  if (!link.linked) return <Navigate to={bookLinkPath(params)} replace />;
  // 앱 동의 전에는 신청하지 않는다 — 연결 · 동의 · 신청 순서 (#123). 바꾸기는 이미 예약한 사람이라 그대로
  if (!who.consented && !params.change) return <Navigate to={bookConsentPath(params)} replace />;

  const changing = params.change ? mine.find((b) => b.id === params.change) : undefined;
  // 대상을 바꾸면 앞 대상의 안내(이름 · 번호 확인, 이미 예약 있음)는 지운다
  const pickKind = (k: BookingTargetKind) => {
    setKind(k);
    setError(undefined);
  };
  /** 비어 있으면 줄표 (입력 칸 이름을 그대로 보이지 않는다) */
  const orDash = (v: string) => v.trim() || "—";
  const target: BookingTarget =
    kind === "아이" ? { kind, name: kidName } : kind === "다른 분" ? { kind, name: otherName, phone: otherPhone } : { kind: "본인" };
  /** 예약자로 올라갈 이름 · 휴대폰 (고르는 대로 미리 보여 준다) */
  const booker = changing
    ? `${changing.name} · ${changing.phone}`
    : kind === "아이"
      ? `${orDash(kidName)} · ${link.phone} (보호자 휴대폰)`
      : kind === "다른 분"
        ? otherName.trim() || otherPhone.trim()
          ? `${orDash(otherName)} · ${orDash(otherPhone)}`
          : "—"
        : `${link.name} · ${link.phone}`;

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      if (params.change) await api.booking.change(params.change, slot);
      else await api.booking.request({ ...slot, target });
      navigate("/", { replace: true });
    } catch (e) {
      setError({ message: errorMessage(e), retime: e instanceof ApiError && e.code === "slot-taken" });
      setBusy(false);
    }
  };

  return (
    <section className="book book--narrow">
      <h1>{params.change ? "바꿀 시간 확인" : "예약 확인"}</h1>
      {!changing && (
        <fieldset className="book-group book-who">
          <legend>누가 상담받으세요?</legend>
          <div className="book-who-chips">
            <Chip selected={kind === "본인"} onChange={() => pickKind("본인")}>
              본인
            </Chip>
            <Chip selected={kind === "아이"} onChange={() => pickKind("아이")}>
              휴대폰 없는 아이
            </Chip>
            <Chip selected={kind === "다른 분"} onChange={() => pickKind("다른 분")}>
              다른 분이 방문
            </Chip>
          </div>
          {kind === "아이" && (
            <TextField label="아이 이름" value={kidName} onChange={(e) => setKidName(e.target.value)} placeholder="예: 김하준" autoComplete="off" hint="휴대폰은 보호자 번호(지금 연결한 번호) 그대로 써요." />
          )}
          {kind === "다른 분" && (
            <>
              <TextField label="방문하실 분 이름" value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder="예: 이민수" autoComplete="off" />
              <TextField
                label="방문하실 분 휴대폰 번호"
                value={otherPhone}
                onChange={(e) => setOtherPhone(e.target.value)}
                placeholder="010-0000-0000"
                inputMode="numeric"
                autoComplete="off"
                hint="그분이 예약자가 돼요."
              />
            </>
          )}
        </fieldset>
      )}
      <Card className="book-summary">
        <dl className="book-dl">
          <dt>날짜 · 시간</dt>
          <dd>{formatSlot(slot)}</dd>
          <dt>예약자</dt>
          <dd>{booker}</dd>
          <dt>예약금</dt>
          <dd>없어요</dd>
        </dl>
      </Card>
      <p className="book-lead">
        {params.change ? "바꾸면 한약사가 새 시간을 다시 확인해요." : "신청하면 한약사가 확인해 확정해 드려요."} 결과는 알림으로 알려 드려요.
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
