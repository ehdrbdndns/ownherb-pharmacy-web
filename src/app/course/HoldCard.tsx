// 조제 보류 · 진료 뒤 재방문 안내 카드 (티켓 #117) — 보류가 풀리면 카드가 사라진다.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:1643 (카드 요구) · :59861-59887 (holdInject 글). 원문 단추 '(네이버)'는 웹 예약으로 바꿈.
// 원문 보류는 조제 전(주문 없음 :55062 holdOn `!c.oid`)에만 걸린다. 이 카드는 복약 중 홈에만 뜨니 지금 드시는 약이 아니라
// 다음 상담의 약 이야기다 — 제목 · 첫 문장을 '다음 약'으로 고쳤다 (오늘 복약이 함께 보이므로).
import { Link } from "react-router";
import type { CourseHold } from "../../api/types";
import { Card } from "../../ui";
import { bookPath } from "../booking/flow";
import "./continue.css";

/** noBookButton: 예약 없는 홈처럼 바로 아래에 '상담 예약하기' 칸이 있을 때 (예약 단추를 두 번 두지 않는다) */
export function HoldCard({ hold, hasBooking, noBookButton = false }: { hold: CourseHold; hasBooking: boolean; noBookButton?: boolean }) {
  const defer = hold.kind === "defer";
  return (
    <Card title={defer ? "진료 뒤에 다시 오세요" : "다음 약을 만들기 전에 확인이 필요해요"} className="course-hold" data-testid="hold-card">
      <p>
        {defer
          ? "다음 약은 아직 만들지 않고 기록만 남겼어요. 진료를 받으신 뒤 다시 오시면, 쓰신 답은 그대로 남아 있어서 처음부터 다시 쓰지 않아도 돼요."
          : `상담 전 체크에서 몸 상태를 먼저 확인해야 하는 답이 ${hold.checkCount}건 있었어요. 진료를 먼저 받아 보시고 한약사에게 알려 주세요. 쓰신 답은 그대로 남아 있어서 다시 쓰지 않아도 돼요.`}
      </p>
      <p>다시 오실 때: 진료를 받은 곳과 날짜를 알려 주시면 돼요. 한약사가 확인한 뒤 같은 상담으로 이어 가요.</p>
      {noBookButton ? null : hasBooking ? (
        <p className="course-muted">예약을 이미 잡아 두셨어요.</p>
      ) : (
        <Link to={bookPath()} className="ui-btn ui-btn--primary ui-btn--block">
          다음 방문 예약하기
        </Link>
      )}
    </Card>
  );
}
