// 6단계 홈 (티켓 #139) — 원문 v13.69R의 H37.home :62006-62025.
// 순서: 인사 → 내 예약 → 남은 약 · 다음 점검 → 내 현재 상태 → 다음 예약(예약이 없을 때만) → 청록색 [오늘 상태 답하기].
// 원문의 '상담 전' 모습은 옮기지 않는다 — 약을 받기 전에는 1 · 2단계 홈이 나온다 (설계서 #137 '범위와 디자인').
import { useId, type ReactNode } from "react";
import type { ReportDiscomfort } from "../../../api/stage6";
import { currentScores } from "../../../rules/stage6/progress";
import { answerTarget, homeSummary, shortDate, type HomeCourse } from "../../../rules/stage6/home";
import type { CheckSlotState } from "../../check/CheckSlot";
import { NaverLink } from "../../NaverLink";
import { CardLabel, CardNote, CardRow, CardTitle, GoldButton, NUM, OverallChip, S6Card, S6Frame, S6Strip, ScoreBar, SmallButton, useWide } from "..";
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
  const wide = useWide();
  const news = [{ label: "남은 약", value: s.left }, { label: "다음 점검", value: s.next }].filter((x): x is { label: string; value: string } => x.value !== null);
  const answer = <GoldButton onClick={() => p.onAnswer(answerTarget(p))}>오늘 상태 답하기</GoldButton>;
  // 내 현재 상태 :61768-61773
  const state = (
    <S6Card key="state" grow justify="between" className="s6-home-state" aria-label="내 현재 상태">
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
      <p className="s6-home-scale">0 편해요 · 10 가장 불편해요</p>
      {note && <p className="s6-home-quote">{`“${note}”`}</p>}
    </S6Card>
  );
  // 다음 예약 :62020 — 이미 예약이 있으면 없다 (:62024)
  const next = !p.booking && (
    <S6Card key="next" aria-label="다음 예약">
      <CardRow>
        <div className="s6-home-visit">
          <CardLabel>다음 예약</CardLabel>
          <CardTitle>{s.visit}</CardTitle>
        </div>
        <NaverLink className="s6-sm">예약하기</NaverLink>
      </CardRow>
    </S6Card>
  );
  return (
    <S6Frame pad="home" tab="/">
      {/* 인사 :61777 */}
      <h1 className="s6-home-hi">
        <b>{`${p.name}님`}</b>
        {` · ${s.day}`}
      </h1>
      {/* PC: 오늘 할 일이 맨 위, 그 아래 세 칸, 맨 아래 현재 상태 — 원문에 없는 배치: 사용자 결정(2026-12-23) */}
      {wide && <Today next={s.next}>{answer}</Today>}
      {wide && s.left && <MedicineLeft left={s.left} today={p.today} supplyDays={p.supplyDays} />}
      <MyBooking {...p} />
      {/* 남은 약 · 다음 점검 :62011-62012 — 빈 소식은 칸을 두지 않는다 */}
      {!wide && news.length > 0 && <S6Strip items={news} />}
      {wide ? [next, state] : [state, next]}
      {/* :61775-61776 */}
      {!wide && answer}
    </S6Frame>
  );
}

/** PC 맨 위 칸 */
const Today = ({ next, children }: { next: string | null; children: ReactNode }) => (
  <S6Card tone="once" className="s6-home-today" aria-label="오늘 할 일">
    <div className="s6-home-visit">
      <CardLabel>오늘 할 일</CardLabel>
      <CardTitle>오늘 상태를 알려 주세요</CardTitle>
      {next && (
        <p className="s6-home-next">
          <span>다음 점검</span>
          <b>{next}</b>
        </p>
      )}
    </div>
    {children}
  </S6Card>
);

/** PC의 남은 약 — 하루가 한 칸인 막대 */
const MedicineLeft = ({ left, today, supplyDays }: { left: string; today: number; supplyDays: number }) => (
  <S6Card aria-label="남은 약" className="s6-home-left">
    <CardLabel>남은 약</CardLabel>
    <CardTitle>{left}</CardTitle>
    <div className="s6-home-days" aria-hidden="true">
      {Array.from({ length: supplyDays }, (_, i) => (
        <i key={i} data-on={i < supplyDays - today || undefined} />
      ))}
    </div>
    {today <= supplyDays && (
      <CardNote>
        {supplyDays}일 가운데 {today}일째
      </CardNote>
    )}
  </S6Card>
);

/** 내 예약 :62008-62009. 원문에 없는 것은 상담 전 체크 줄 하나(설계서 '원문과 다른 곳') — 원문 글 아래에 줄을 더한다 */
function MyBooking({ booking, todayDate, storeName, check, onStartCheck }: HomeViewProps) {
  const whyId = useId();
  if (!booking)
    return (
      <S6Card aria-label="내 예약" className="s6-home-none">
        <CardLabel>내 예약</CardLabel>
        <CardTitle size="dim">잡힌 예약이 없어요</CardTitle>
      </S6Card>
    );
  return (
    <S6Card aria-label="내 예약" className="s6-home-booked">
      <CardRow>
        <CardLabel>내 예약</CardLabel>
        <NaverLink className="s6-sm">바꾸기</NaverLink>
      </CardRow>
      <div className="s6-glow">
        <CardTitle size="xl">
          {booking.date === todayDate ? "오늘" : shortDate(booking.date)} {booking.time}
        </CardTitle>
      </div>
      <CardNote>
        {booking.kind} · {storeName}
      </CardNote>
      {check.kind === "open" && (
        <SmallButton className="s6-home-check" onClick={onStartCheck}>
          {check.going ? "상담 전 체크 이어서 하기" : "상담 전 체크하기"}
        </SmallButton>
      )}
      {check.kind === "sent" && (
        <CardNote>
          <span aria-hidden="true">✓ </span>상담 전 체크 완료
        </CardNote>
      )}
      {check.kind === "locked" && (
        <>
          <SmallButton className="s6-home-check s6-home-locked" disabled aria-describedby={whyId}>
            상담 전 체크하기
          </SmallButton>
          <CardNote>
            <span id={whyId}>{check.why}</span>
          </CardNote>
        </>
      )}
    </S6Card>
  );
}
