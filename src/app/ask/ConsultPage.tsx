// /consult — 아래 탭 '상담': 한약사에게 질문 남기기 + 보낸 질문과 답 목록 (답은 읽음으로 표시).
// 근거: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html:6463 (한약사에게 묻기 칸 · 질문 · 답 목록), :46940-47537 (질문 화면).
import { Link } from "react-router";
import { formatSlot } from "../../api/clock";
import { useApi, useApiData } from "../../api/context";
import type { Question } from "../../api/types";
import { categoryLabel } from "../../rules/course/ask";
import { bookPath } from "../booking/flow";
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

export function ConsultPage() {
  const api = useApi();
  const { data, reload } = useApiData(async (a) => {
    const [course, questions] = await Promise.all([a.course.current(), a.course.questions()]);
    return { course, questions };
  });

  return (
    <section className="ask">
      <h1>상담</h1>
      {!data ? (
        <SkeletonScreen label="상담을 불러오는 중" />
      ) : !data.course ? (
        <Card title="한약사에게 묻기">
          <p>복약이 시작되면 궁금한 점을 한약사에게 바로 물을 수 있어요.</p>
          <Link to={bookPath()} className="ui-btn ui-btn--secondary">
            상담 예약
          </Link>
        </Card>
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
