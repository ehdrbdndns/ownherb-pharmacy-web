// 나의 문의 — 질문과 답을 새것부터 모두 펼쳐 보는 화면. 원문에 없는 화면 (사용자 결정(2026-12-23)). 상담 탭의 [지난 질문 n개 보기]로 온다. 모양 값은 consult.css
import { S6Card, S6Frame } from "..";
import { dueLine, type ConsultQuestion } from "./ConsultView";
import "./consult.css";

export interface QuestionsViewProps {
  /** 새것부터 */
  questions: ConsultQuestion[];
  onBack: () => void;
}

export function QuestionsView({ questions, onBack }: QuestionsViewProps) {
  return (
    <S6Frame pad="condition" title="나의 문의" onBack={onBack}>
      <h1 className="ui-visually-hidden">나의 문의</h1>
      <ul className="s6-questions">
        {questions.map((q) => (
          <li key={q.id}>
            <S6Card>
              <p className="s6-questions-when">
                <span>{q.askedOn}</span>
                {!q.answer && <span className="s6-consult-status">답변 대기</span>}
              </p>
              <p className="s6-questions-q">{q.text}</p>
              {q.answer ? (
                <div className="s6-questions-answer">
                  <b>{q.answer.by} 답변</b>
                  <p>{q.answer.text}</p>
                </div>
              ) : (
                <p className="s6-consult-by">{dueLine(q)}</p>
              )}
            </S6Card>
          </li>
        ))}
      </ul>
    </S6Frame>
  );
}
