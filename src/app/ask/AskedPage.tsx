// /consult/asked/:id — 질문 보냄 화면: '질문을 받았어요' + 답 시각 + 답 순서 3단계.
// 근거: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html:47455-47466 (질문 접수 · 한약사 확인 · 답변).
import { Link, Navigate, useParams } from "react-router";
import { formatDay, formatSlot } from "../../api/clock";
import { useApiData } from "../../api/context";
import { answerMinutes, categoryLabel } from "../../rules/course/ask";
import { kstDate, kstTime } from "../../rules/date";
import { SkeletonScreen } from "../../ui";
import { CONSULT_PATH } from "./flow";
import "./ask.css";

export function AskedPage() {
  const { id } = useParams();
  const { data: questions } = useApiData((a) => a.course.questions());
  if (!questions) return <SkeletonScreen label="질문을 불러오는 중" />;
  const q = questions.find((x) => x.id === id);
  if (!q) return <Navigate to={CONSULT_PATH} replace />;

  const asked = new Date(q.askedAt);
  const sameDay = q.answerBy.date === kstDate(asked);
  const by = sameDay ? q.answerBy.time : formatSlot(q.answerBy);
  const minutes = answerMinutes(q.cat);
  const span = minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60}시간` : `${minutes}분`;

  return (
    <section className="ask ask--sent" data-testid="ask-sent">
      <div className="ask-check" aria-hidden="true">
        ✓
      </div>
      <h1>질문을 받았어요</h1>
      <p className="ask-eta">
        <span>답변 시각</span>
        <b>{by}까지</b>
        <span>답변이 와요. {sameDay ? "" : `(${formatDay(q.answerBy.date)})`}</span>
      </p>
      <blockquote className="ask-quote">
        <small>{categoryLabel(q.cat)}</small>
        {q.text}
      </blockquote>
      <ol className="ask-flow" aria-label="답변 순서">
        <li data-on="">
          질문 접수<em>{kstTime(asked)}</em>
        </li>
        <li>
          한약사 확인<em>영업시간 {span} 안</em>
        </li>
        <li>
          답변<em>홈 알림 · 상담</em>
        </li>
      </ol>
      <p className="ask-lead">답이 오면 홈 알림 카드로 알려 드려요. 질문과 답은 '상담'에 남아요.</p>
      <Link to={CONSULT_PATH} className="ui-btn ui-btn--primary ui-btn--block">
        질문 목록 보기
      </Link>
    </section>
  );
}
