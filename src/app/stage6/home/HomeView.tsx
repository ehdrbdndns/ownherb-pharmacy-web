// 6단계 홈 (티켓 #139) — 원문 v13.37R fix33의 H37.home :61761-61778 (CSS :61851-61877 · :61928-61946).
// 순서: 인사 → 내 예약 → 남은 약 · 다음 점검 → 내 현재 상태 → 다음 예약 → 금색 [오늘 상태 답하기].
// 원문의 '상담 전' 모습은 옮기지 않는다 — 약을 받기 전에는 1 · 2단계 홈이 나온다 (설계서 #137 '범위와 디자인').
import { useId } from "react";
import type { ReportDiscomfort } from "../../../api/stage6";
import { currentScores } from "../../../rules/stage6/progress";
import { answerTarget, homeSummary, shortDate, type HomeCourse } from "../../../rules/stage6/home";
import type { CheckSlotState } from "../../check/CheckSlot";
import { NaverLink } from "../../NaverLink";
import { CardLabel, CardNote, CardRow, CardTitle, GoldButton, NUM, OverallChip, S6Card, S6Frame, S6Strip, ScoreBar, SmallButton } from "..";
import "./home.css";

export interface HomeViewProps extends HomeCourse {
  name: string;
  /** 1~4개 */
  discomforts: ReportDiscomfort[];
  /** 오늘 'YYYY-MM-DD' (한국 날짜) */
  todayDate: string;
  booking: { date: string; time: string; kind: string } | null;
  /** '현대백화점 판교점 지하 1층' */
  storeName: string;
  /** 새 예약의 상담 전 체크 (checkSlotState("next", …)) */
  check: CheckSlotState;
  /** 점검 날 → 답의 한마디. 원문 시연 자료에만 있고 우리 점검에는 적는 칸이 없다 */
  notes?: Record<number, string>;
  onStartCheck: () => void;
  onAnswer: (target: ReturnType<typeof answerTarget>) => void;
}

export function HomeView(p: HomeViewProps) {
  const s = homeSummary(p);
  const scores = currentScores(p.discomforts, p.answers);
  const note = s.last && p.notes?.[s.last.day];
  return (
    <S6Frame pad="home" tab="/">
      {/* 인사 :61777 */}
      <h1 className="s6-home-hi">
        <b>{`${p.name}님`}</b>
        {` · ${s.day}`}
      </h1>
      <MyBooking {...p} />
      {/* 남은 약 · 다음 점검 :61767 */}
      <S6Strip items={[{ label: "남은 약", value: s.left }, { label: "다음 점검", value: s.next }]} />
      {/* 내 현재 상태 :61768-61773 */}
      <S6Card grow justify="between" aria-label="내 현재 상태">
        <CardRow>
          <CardLabel>내 현재 상태 · {s.basis}</CardLabel>
          {s.last && <OverallChip overall={s.last.overall} />}
        </CardRow>
        <ul className="s6-home-rows">
          {p.discomforts.map((d, i) => (
            <li key={i} className="s6-home-score">
              <span className="s6-home-name">
                <em>{NUM[i]}</em>
                {d.name}
              </span>
              <b>{scores[i]}</b>
              <small>/10</small>
              <ScoreBar kind="home" value={scores[i]} />
            </li>
          ))}
        </ul>
        {note && <p className="s6-home-quote">{`“${note}”`}</p>}
      </S6Card>
      {/* 다음 예약 :61774 */}
      <S6Card aria-label="다음 예약">
        <CardRow>
          <div className="s6-home-visit">
            <CardLabel>다음 예약</CardLabel>
            <CardTitle>{s.visit}</CardTitle>
          </div>
          <NaverLink className="s6-sm">예약하기</NaverLink>
        </CardRow>
      </S6Card>
      {/* :61775-61776 */}
      <GoldButton onClick={() => p.onAnswer(answerTarget(p))}>오늘 상태 답하기</GoldButton>
    </S6Frame>
  );
}

/** 내 예약 :61764-61765. 원문에 없는 것은 [상담 전 체크하기] 하나(설계서 '원문과 다른 곳') — 이름표 · 시각 오른쪽 빈자리에 놓아 다른 글의 자리가 바뀌지 않는다 */
function MyBooking({ booking, todayDate, storeName, check, onStartCheck }: HomeViewProps) {
  const whyId = useId();
  if (!booking)
    return (
      <S6Card aria-label="내 예약">
        <CardLabel>내 예약</CardLabel>
        <CardTitle size="dim">잡힌 예약이 없어요</CardTitle>
      </S6Card>
    );
  return (
    <S6Card aria-label="내 예약">
      <div className="s6-home-booked s6-glow">
        <div className="s6-home-visit">
          <CardLabel>내 예약</CardLabel>
          <CardTitle size="xl">
            {booking.date === todayDate ? "오늘" : shortDate(booking.date)} {booking.time}
          </CardTitle>
        </div>
        {check.kind === "open" && <SmallButton onClick={onStartCheck}>{check.going ? "상담 전 체크 이어서 하기" : "상담 전 체크하기"}</SmallButton>}
        {check.kind === "sent" && (
          <CardNote>
            <span aria-hidden="true">✓ </span>상담 전 체크 완료
          </CardNote>
        )}
        {check.kind === "locked" && (
          <SmallButton className="s6-home-locked" disabled aria-describedby={whyId}>
            상담 전 체크하기
          </SmallButton>
        )}
      </div>
      <CardNote>
        {booking.kind} · {storeName}
      </CardNote>
      {check.kind === "locked" && (
        <CardNote>
          <span id={whyId}>{check.why}</span>
        </CardNote>
      )}
    </S6Card>
  );
}
