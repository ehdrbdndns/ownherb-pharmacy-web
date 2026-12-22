// 점검을 보낸 뒤 · 점검 알림을 끈 손님의 안내 (티켓 #143). 원문 v13.37R: 보낸 뒤 fuDone :60719-60730 · 안내 .rp29-off :60736, 모양 :60755-60763
import { useEffect, useRef } from "react";
import type { CheckInStage, Overall, ReportDiscomfort } from "../../../api/stage6";
import { CONSENT_ITEMS } from "../../../rules/stage6/consents";
import { DoneMark, FootButton, NUM, OVERALL_LABEL, S6Frame, ScoreBar, StepFoot } from "..";
import "./checkin.css";

/** 위 줄 제목 '7일째 · 중간 점검'. 3일째 이름만 원문이 우리 단계 이름보다 길다 (CK_SET :6080, 나머지 :28643) */
export const checkInTitle = (day: number, stage: CheckInStage) => `${day}일째 · ${stage === "첫 반응" ? "첫 반응 · 안전" : stage}`;

export interface CheckInDoneProps {
  day: number;
  stage: CheckInStage;
  discomforts: ReportDiscomfort[];
  /** 오늘 점수 (불편 순서대로) */
  scores: number[];
  overall: Overall;
  /** 연락 필요 — 서버가 정해 준다 */
  contact: boolean;
  onHome: () => void;
  /** 방금 보냈을 때: 없어진 [보내기] 대신 결과에서 키보드 · 화면 읽기가 이어진다 */
  focus?: boolean;
}

export function CheckInDone({ day, stage, discomforts, scores, overall, contact, onHome, focus }: CheckInDoneProps) {
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) top.current?.focus();
  }, [focus]);
  return (
    <S6Frame pad="done" title={checkInTitle(day, stage)} foot={<FootButton ready onClick={onHome}>처음으로</FootButton>}>
      <div ref={top} tabIndex={-1} className="s6-checkin-done">
        <DoneMark kind="checkin" />
        <h1 className="s6-glow">답변 고마워요</h1>
        <p>{contact ? "한약사가 오늘 안에 직접 연락드릴게요." : "한약사가 확인하고 경과 리포트에 담아 드려요."}</p>
      </div>
      {discomforts.map((d, i) => (
        <div key={i} className="s6-checkin-result">
          <b>
            {NUM[i]} {d.name}
          </b>
          <div>
            <span>
              {scores[i]}
              <small>/10</small>
            </span>
            <ScoreBar kind="checkin-done" value={scores[i]} />
          </div>
          <small>
            상담 날 {d.consult} → 오늘 {scores[i]}
          </small>
        </div>
      ))}
      <p className="s6-checkin-overall" data-overall={overall}>
        <i aria-hidden="true" />
        고르신 답 · {OVERALL_LABEL[overall]}
      </p>
    </S6Frame>
  );
}

/** 안내가 가리키는 동의 내역의 항목 이름. 사용자 결정(2026-12-23): 원문의 '알림 · 카카오 점검 받기'는 동의 내역에 없는 이름이라 맞춘다 */
const NOTI_TITLE = CONSENT_ITEMS.find((x) => x.key === "noti")!.title;

/**
 * 점검 알림을 끈 손님: 점검 대신 안내 (원문 :60737). 아래에 이전 · 다음(막힌 모양) 줄이 남는다.
 * 관리 세션 결정(2026-12-22), 사용자 확인 전: 원문의 [다음]은 여기서 아무 일도 하지 않는다. 우리는 모양은 그대로 두고 지금 컨디션으로 보낸다 —
 * 안 답한 점검이 남아 있는 동안 홈 단추는 늘 이 안내를 열어서, 알림을 끈 손님이 지금 컨디션을 남길 길이 없기 때문이다 (#146).
 */
export const CheckInAlertsOff = ({ day, stage, onHome, onCondition }: { day: number; stage: CheckInStage; onHome: () => void; onCondition: () => void }) => (
  <S6Frame pad="done" title={checkInTitle(day, stage)} onBack={onHome} foot={<StepFoot onPrev={onHome} nextLabel="다음" glow ready={false} pressable onNext={onCondition} />}>
    <div className="s6-checkin-off">
      <h1 className="s6-glow">점검 알림을 받지 않기로 하셨어요</h1>
      <p>그래서 복용 중 점검과 경과 리포트는 보내지 않아요. 정보 동의 관리에서 '{NOTI_TITLE}'를 켜면 다음 점검부터 함께 볼 수 있어요.</p>
    </div>
  </S6Frame>
);
