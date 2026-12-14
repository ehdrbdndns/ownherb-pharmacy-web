// 보낸 뒤 화면 — 안전 신호(있으면 맨 위) → 경보 '약국이 연락드릴게요' → 고마워요 · 다음 점검. 판정 문구는 쓰지 않는다(원문 :14839-14842).
import type { RefObject } from "react";
import { Link } from "react-router";
import type { CheckInResult } from "../../api/types";
import { Card } from "../../ui";
import { AlertNotice, SafetySignal } from "./signals";

export function ResultView({ result, nextText, headingRef }: { result: CheckInResult; nextText?: string; headingRef: RefObject<HTMLHeadingElement | null> }) {
  const { record, alert } = result;
  const isCheck = record.kind === "check-in";
  return (
    <section className="check checkin" aria-labelledby="checkin-done">
      <header className="check-head">
        <h1 id="checkin-done" ref={headingRef} tabIndex={-1} className="check-title">
          {isCheck ? "점검을 보냈어요" : "컨디션을 기록했어요"}
        </h1>
        <p className="check-lead">{isCheck ? `${record.day}일째 · ${record.stage}` : `복용 ${record.day}일째로 기록됐어요`}</p>
      </header>
      {record.safety && <SafetySignal level={record.safety} />}
      {alert && <AlertNotice />}
      <Card>
        <p>{alert ? "기다리시는 동안 불편이 심해지면 복용을 멈춰 주세요." : "답변 고마워요. 답하신 그대로 기록했어요."}</p>
        {nextText && <p className="check-note">{nextText}</p>}
        <Link to="/" className="ui-btn ui-btn--secondary ui-btn--block">
          홈으로
        </Link>
      </Card>
    </section>
  );
}
