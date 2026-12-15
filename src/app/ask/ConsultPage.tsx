// /consult — 아래 탭 '상담': 한약사에게 질문 남기기 + 보낸 질문과 답 목록 (답은 읽음으로 표시).
// 수령 전(예약 신청 뒤 · 탭 넷, #123)에는 '첫 상담 예약' 카드: 예약 시각 · 확정 전 '확인 중' (원문 2단계 상담 탭 N:18611~18614).
// 수령 전 예약이 없으면(#124) 같은 카드에 '아직 예약이 없어요' + 홈과 같은 '상담 예약하기' 칸.
// 근거: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html:6463 (한약사에게 묻기 칸 · 질문 · 답 목록), :46940-47537 (질문 화면).
import { Link } from "react-router";
import { formatSlot } from "../../api/clock";
import { useApi, useApiData, useNow } from "../../api/context";
import type { Booking, Question } from "../../api/types";
import { daysUntil, homeStage } from "../../rules/booking";
import { categoryLabel } from "../../rules/course/ask";
import { BookSlot } from "../booking/BookSlot";
import { Button, Card, SkeletonScreen } from "../../ui";
import { CONSULT_ASK_PATH } from "./flow";
import "./ask.css";

function QuestionItem({ q, onRead }: { q: Question; onRead: () => void }) {
  const unread = !!q.answer && !q.readAt;
  return (
    <li className="ask-item" data-unread={unread ? "" : undefined}>
      <p className="ask-item-head">
        <span className="ask-state" data-done={q.answer ? "" : undefined}>
          {q.answer ? "답변 완료" : "답변 대기"}
        </span>
        <span className="ask-cat">{categoryLabel(q.cat)}</span>
        {unread && <span className="ask-new">새 답</span>}
      </p>
      <p className="ask-item-text">{q.text}</p>
      {q.answer ? (
        <div className="ask-answer">
          <p>{q.answer.text}</p>
          <small>{q.answer.by}</small>
          {q.readAt ? (
            <p className="ask-read">읽었어요</p>
          ) : (
            <Button variant="secondary" onClick={onRead}>
              답 읽었어요
            </Button>
          )}
        </div>
      ) : (
        <p className="ask-wait">{formatSlot(q.answerBy)}까지 답해요</p>
      )}
    </li>
  );
}

/** 첫 상담 예약 (수령 전): 머리 오른쪽 표시 = 확정이면 D-n · 오늘, 확정 전이면 '확인 중' (원문 N:18613) */
function FirstBooking({ booking, now }: { booking: Booking; now: Date }) {
  const ok = booking.status === "확정";
  const n = daysUntil(booking, now);
  return (
    <>
      <Card title="첫 상담 예약" className="ask-first" data-testid="first-booking">
        <p className="ask-first-row">
          <span>예약 시각</span>
          <em data-testid="first-booking-state">{ok ? (n <= 0 ? "오늘" : `D-${n}`) : "확인 중"}</em>
        </p>
        <p className="ask-first-when">{formatSlot(booking)}</p>
        <p className="ask-first-where">약국 방문 · 현대백화점 판교점</p>
      </Card>
      <p className="ask-first-note">
        {ok ? "상담 전 체크는 홈에서 할 수 있어요." : "한약사가 확인하면 확정 알림을 드려요. 상담 전 체크는 예약이 확정되면 홈에서 열려요."} 바꾸기 · 취소는 '내 정보'에서 해요.
      </p>
    </>
  );
}

export function ConsultPage() {
  const api = useApi();
  const now = useNow();
  const { data, reload } = useApiData(async (a) => {
    const [course, questions, bookings] = await Promise.all([a.course.current(), a.course.questions(), a.booking.mine()]);
    return { course, questions, bookings };
  });
  const stage = data && !data.course ? homeStage(data.bookings, now) : null;

  return (
    <section className="ask">
      <h1>상담</h1>
      {!data ? (
        <SkeletonScreen label="상담을 불러오는 중" />
      ) : stage && (stage.kind === "pending" || stage.kind === "approved") ? (
        <FirstBooking booking={stage.booking} now={now} />
      ) : !data.course ? (
        <>
          <Card title="첫 상담 예약" className="ask-first" data-testid="first-booking-none">
            <p className="ask-first-when">아직 예약이 없어요</p>
          </Card>
          <BookSlot />
        </>
      ) : (
        <>
          <Card title="한약사에게 묻기">
            <p>영업시간(10:30~20:00) 기준 2시간 안에 답해요. 불편 · 부작용은 30분 안에 먼저 확인해요.</p>
            <Link to={CONSULT_ASK_PATH} className="ui-btn ui-btn--primary ui-btn--block">
              질문 남기기
            </Link>
          </Card>
          <Card title="보낸 질문">
            {data.questions.length === 0 ? (
              <p className="ask-empty">아직 보낸 질문이 없어요.</p>
            ) : (
              <ul className="ask-list" aria-label="보낸 질문">
                {data.questions.map((q) => (
                  <QuestionItem
                    key={q.id}
                    q={q}
                    onRead={async () => {
                      await api.course.markAnswerRead(q.id);
                      await reload();
                    }}
                  />
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </section>
  );
}
