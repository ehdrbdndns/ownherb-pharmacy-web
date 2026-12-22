// 6단계 내 경과 화면 (티켓 #141). 공용 부품을 놓기만 한다 — 모양 값은 공용 CSS, 칸 순서와 문구는 원문 v13.37R H37.rec :61808-61828.
// 값과 동작은 모두 밖에서 받는다. 좋아졌다 · 나빠졌다는 판정은 어디에도 쓰지 않는다 — 손님이 고른 답과 점수만 보인다.
import type { CourseAnswer, ReportDiscomfort } from "../../../api/stage6";
import { answeredChecks, checkDayLabel, progressMap } from "../../../rules/stage6/progress";
import { AnswerRow, CardLabel, CardNote, CardTitle, GoldButton, ProgressMap, ReportHero, ReportPaper, S6Card, S6Frame, TabHead } from "..";
import "./progress.css";

export interface ProgressViewProps {
  /** 리포트 불편 1~4개, 순서대로. 비어 있으면 상담 전 손님 — 앱에서는 약을 받은 뒤에만 이 화면이 나오므로(설계서 #137) 보통 오지 않는다 */
  discomforts: ReportDiscomfort[];
  /** 점검 · 지금 컨디션 답, 보낸 순서 */
  answers: CourseAnswer[];
  /** 점검 날 (복용 며칠째) */
  checkDays: number[];
  supplyDays: number;
  /** 오늘이 며칠째 */
  today: number;
  /** 답마다 붙는 한마디 (점검 날 → 글). 없으면 그 글만 빠진다 (결정 11) */
  notes?: Record<number, string>;
  /** 위 왼쪽 ‹ (원문 kqGo home) */
  onBack: () => void;
  /** 상담 전 손님의 [상담 예약하기] (원문 h36Rsv) — 네이버 예약으로 (결정 3) */
  onReserve?: () => void;
}

export function ProgressView({ discomforts, answers, checkDays, supplyDays, today, notes, onBack, onReserve }: ProgressViewProps) {
  // 상담 전 :61809
  if (discomforts.length === 0)
    return (
      <S6Frame pad="progress" tab="/progress" onBack={onBack}>
        <TabHead title="내 경과" />
        <S6Card grow className="s6-progress-empty">
          <CardTitle>아직 상담을 받지 않은 상태예요</CardTitle>
          <CardNote>상담을 받으면 상담 결과 리포트와 경과가 여기에 그대로 보여요</CardNote>
        </S6Card>
        <GoldButton onClick={onReserve}>상담 예약하기</GoldButton>
      </S6Frame>
    );
  const checks = answeredChecks(answers);
  return (
    <S6Frame pad="progress" tab="/progress" onBack={onBack}>
      <TabHead title="내 경과" side="상담 결과 리포트" />
      {/* 내 경과 답변 :61814 · :61825 */}
      <S6Card gap="answers" aria-label="내 경과 답변">
        <CardLabel>내 경과 답변</CardLabel>
        {checks.length === 0 && <CardNote>아직 점검 답이 없어요</CardNote>}
        {checks.map((c) => (
          <AnswerRow key={c.day} overall={c.overall} day={checkDayLabel(c.day, supplyDays)} note={notes?.[c.day]} />
        ))}
      </S6Card>
      {/* 종이 :61826 — 틀의 마지막 칸이어야 인형이 남는 높이를 채운다 */}
      <ReportPaper>
        <ReportHero discomforts={discomforts} />
        <ProgressMap data={progressMap({ discomforts, answers, checkDays, supplyDays, today })} />
      </ReportPaper>
    </S6Frame>
  );
}
