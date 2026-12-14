// /book/link — 예약 전에 앱 연결 (이름 · 휴대폰 · 인증번호). 연결하면 /book/confirm으로.
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { formatSlot } from "../../api/clock";
import { LinkForm } from "./LinkForm";
import { bookConfirmPath, bookPath, chosenSlot, readBookParams } from "./flow";

export function BookLinkPage() {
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
      <LinkForm onLinked={() => navigate(bookConfirmPath(params), { replace: true })} />
      <p>
        <Link to={bookPath(params)} className="ui-btn ui-btn--quiet">
          시간 다시 고르기
        </Link>
      </p>
    </section>
  );
}
