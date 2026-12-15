// /book/link — 예약 신청 전에 앱 연결 (이름 · 휴대폰 · 인증번호). 연결하면 동의를 안 했을 때만 /book/consent, 했으면 /book/confirm.
// /book/consent — 앱 동의 (앱 시작 길과 같은 화면 · ConsentStep). 저장하면 /book/confirm. 고른 날짜 · 시간은 주소(?date&time)에 남는다 (#123).
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { formatSlot } from "../../api/clock";
import { useApi } from "../../api/context";
import { reqDone } from "../../rules/check/consent";
import { ConsentStep } from "../onboarding/StartPages";
import { LinkForm } from "./LinkForm";
import { bookConfirmPath, bookConsentPath, bookLinkPath, bookPath, chosenSlot, readBookParams } from "./flow";

export function BookLinkPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const params = readBookParams(search);
  const slot = chosenSlot(params);
  if (!slot) return <Navigate to={bookPath()} replace />;

  return (
    <section className="book book--narrow">
      <h1>앱 연결</h1>
      <p className="book-lead">
        {formatSlot(slot)} 예약을 이어 갈게요. 예약하는 분의 이름과 휴대폰 번호를 넣고, 문자로 받은 인증번호로 연결해 주세요.
      </p>
      <LinkForm
        onLinked={async () => {
          const consent = await api.link.consent();
          navigate(reqDone(consent) ? bookConfirmPath(params) : bookConsentPath(params), { replace: true });
        }}
      />
      <p>
        <Link to={bookPath(params)} className="ui-btn ui-btn--quiet">
          시간 다시 고르기
        </Link>
      </p>
    </section>
  );
}

export function BookConsentPage() {
  const [search] = useSearchParams();
  const params = readBookParams(search);
  if (!chosenSlot(params)) return <Navigate to={bookPath()} replace />;
  return <ConsentStep next={bookConfirmPath(params)} linkPath={bookLinkPath(params)} />;
}
