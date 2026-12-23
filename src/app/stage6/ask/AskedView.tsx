// 6단계 질문 접수 (티켓 #140) — 원문 v13.37R polishAsked :47623-47633. 모양 값은 ask.css.
import type { QuestionCategory } from "../../../api/types";
import { askReceipt } from "../../../rules/stage6/ask";
import { shortDate } from "../../../rules/stage6/home";
import { DoneMark, FootButton, S6Frame } from "..";
import "./ask.tokens.css";
import "./ask.css";

export interface AskedViewProps {
  /** 보낸 때 ISO 문자열 */
  askedAt: string;
  cat: QuestionCategory;
  /** 지점 영업시간 '10:30~20:00' */
  hours: string;
  onHome: () => void;
}

export function AskedView({ askedAt, cat, hours, onHome }: AskedViewProps) {
  const { asked, answerBy, nextDay, within } = askReceipt(askedAt, cat, hours);
  // 사용자 결정(2026-12-23): 영업시간 때문에 다음 날이 되면 날을 붙인다 (원문은 시각만)
  const day = nextDay ? "내일 " : "";
  return (
    <S6Frame
      pad="sent"
      title="질문 접수"
      foot={
        <FootButton ready onClick={onHome}>
          {/* 원문 '처음으로' — 점검을 보낸 뒤와 같은 이름으로 (사용자 결정(2026-12-23)) */}
          홈으로
        </FootButton>
      }
    >
      <DoneMark kind="ask" />
      <h1 className="s6-ask-done s6-glow">질문을 받았어요</h1>
      <div className="s6-ask-eta">
        <small>답변 시각</small>
        {/* 원문은 큰 글에서만 앞의 0을 뺀다 */}
        <b>{day + answerBy.replace(/^0/, "")}</b>
        <p>{nextDay ? `내일(${shortDate(nextDay)}) ` : ""}{answerBy}까지 답변이 알림톡으로 와요.</p>
      </div>
      <ol className="s6-ask-flow" aria-label="답변 순서">
        <li data-at="done">
          <i />
          질문 접수<em>{asked}</em>
        </li>
        <li data-at="next">
          <i />
          한약사 확인<em>{within}</em>
        </li>
        <li>
          <i />
          알림톡 답변<em>{day + answerBy}</em>
        </li>
      </ol>
    </S6Frame>
  );
}
