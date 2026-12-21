// 복약 중 홈 (티켓 #113). 원문 최종 홈(G-app5 ⑥ xHome, 원문 :46855-46906 · CSS :46722-46775 · B-8 겉모습)과 같은 짜임 (사용자 결정 2026-12-21 "원문의 홈 화면과 맞추기"):
//  인사(명조 제목 + 맞춤 한약 · n일치 중 n일째) → 진행 칸(고리 + 다음 점검 + 점검 날 칩 3 · 7 · 21일 + 날짜 띠) → 오늘 복약(시간 크게)
//  → [지금 컨디션 남기기](큰 단추 · 1분 · 마지막 기록) → 글자 크게 보기(한 줄) → 작은 칸(한약사 질문 · 다음 상담 네이버 예약) → 최근 답변 한 줄.
//  원문의 '건강 앱 연결' 칸은 우리 앱에 없어 뺀다. 원문처럼 '오늘의 점검' 카드는 따로 없고, 답할 점검 날 칩을 누르면 점검이 열린다(원문 kqDay).
// 휴대폰은 한 줄, PC(1024px~)는 두 칸: 왼쪽(경보 · 인사 · 진행 · 오늘 복약) / 오른쪽(컨디션 · 글자 크게 · 작은 칸 · 최근 답변).
// 뒤 티켓 자리: 지금 컨디션 #114 · 한약사 질문 #116 (아래 'SLOT' 표시).
// #117: 이어서 받기 · 보류 카드는 진행(3 · 4) 바로 아래, 오늘 복약(5) 위 — 정보 순서 안. 복약이 끝나면 오늘 복약 대신 '복약이 끝났어요'. 아이 계정은 인사 위에 자녀 띠.
import { useState } from "react";
import { Link } from "react-router";
import { formatSlot } from "../../api/clock";
import { useNow } from "../../api/context";
import type { Booking, CheckInRecord, ContinueMarketing, Course, CourseAlert, CourseCheck, CourseHold, Question, SafetyLevel } from "../../api/types";
import { openAlerts, openCheckIn } from "../../rules/course/checkin";
import { stopLevel } from "../../rules/course/safety";
import { continueWindow } from "../../rules/course/continueRules";
import { dayNumber, nextCheck } from "../../rules/course/schedule";
import { daysUntil, targetLabel } from "../../rules/booking";
import { kstDate } from "../../rules/date";
import { getTextSize } from "../../design/textSize";
import { saveTextSize } from "../me/textSizePref";
import { Card } from "../../ui";
import { CheckSlot } from "../check/CheckSlot";
import { AlertNotice, SafetySignal } from "../checkin/signals";
import { ContinueCard } from "./ContinueCard";
import { HoldCard } from "./HoldCard";
import { NAVER_CHANGE_TEXT, NaverLink } from "../NaverLink";
import "./continue.css";
import "./course.css";

export interface CourseHomeProps {
  course: Course;
  /** 다음 상담으로 볼 확정 예약 (다음 상담 카드 [네이버 예약 열기]는 늘 있다) */
  booking: Booking | null;
  /** 조제 보류 · 진료 뒤 재방문 안내 (없으면 null) */
  hold: CourseHold | null;
  /** 이어서 받기 카드의 광고 수신(선택) 고름 */
  marketing: ContinueMarketing;
  /** 점검 · 지금 컨디션 기록 (#114) */
  checkIns: CheckInRecord[];
  /** 경보 (#114) — 연락 필요가 있으면 '약국이 연락드릴게요' */
  alerts: CourseAlert[];
  /** 한약사에게 보낸 질문 (작은 칸 '답변 n개' · 최근 답변 한 줄) */
  questions: Question[];
  onChanged: () => void;
}

/** 진행 고리 (원문 DS.ring 88px · 굵기 10): 가운데 '8일째' · '14일 중'. 다 드신 뒤는 '다 드셨어요' · '14일치' */
function Ring({ day, total, taking }: { day: number; total: number; taking: boolean }) {
  const r = 39;
  const c = 2 * Math.PI * r;
  const filled = c * Math.min(1, Math.max(0, day / total));
  return (
    <div className="course-ring">
      <svg viewBox="0 0 88 88" aria-hidden="true" className="course-ring-svg">
        <circle cx="44" cy="44" r={r} strokeWidth="10" className="course-ring-track" />
        <circle cx="44" cy="44" r={r} strokeWidth="10" className="course-ring-fill" strokeDasharray={`${filled} ${c}`} transform="rotate(-90 44 44)" />
      </svg>
      <p className="course-ring-text">
        <span className="course-ring-main">{taking ? `${day}일째` : "다 드셨어요"}</span>
        <span className="course-ring-sub">{taking ? `${total}일 중` : `${total}일치`}</span>
      </p>
    </div>
  );
}

/** 날짜 띠 (원문 DS.band): 1일 ~ 마지막 점검 날(오늘이 더 뒤면 오늘)까지. 지난 날 채움 · 점검 날 점 · '오늘' 표 · 7일마다 눈금 글.
 *  띠는 장식이고 같은 내용을 글로도 쓴다 (role=img 이름) */
function DayBand({ day, checks }: { day: number; checks: CourseCheck[] }) {
  const max = Math.max(day, checks[checks.length - 1].day);
  const pct = (d: number) => (max <= 1 ? 0 : Math.min(100, Math.max(0, ((d - 1) / (max - 1)) * 100)));
  const ticks: number[] = [];
  for (let t = 7; t <= max; t += 7) ticks.push(t);
  // 글은 자기 너비의 같은 비율만큼 당겨 띠 안에 둔다 (0%면 왼쪽 끝 맞춤 · 100%면 오른쪽 끝 맞춤 — 화면 밖으로 나가 가로 스크롤이 생기지 않게)
  const at = (d: number) => ({ left: `${pct(d)}%`, transform: `translateX(-${pct(d)}%)` });
  return (
    <div className="course-band" role="img" aria-label={`오늘 ${day}일째. 점검 날 ${checks.map((c) => `${c.day}일째`).join(", ")}`}>
      <div className="course-band-track" aria-hidden="true">
        <div className="course-band-fill" style={{ width: `${pct(day)}%` }} />
        {checks.map((c) => (
          <span key={c.day} className="course-band-dot" data-passed={c.day < day ? "" : undefined} style={{ left: `${pct(c.day)}%` }} />
        ))}
        <span className="course-band-now" style={{ left: `${pct(day)}%` }} />
        <span className="course-band-today" style={at(day)}>
          오늘
        </span>
      </div>
      <div className="course-band-ticks" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={at(t)}>
            {t}일
          </span>
        ))}
      </div>
    </div>
  );
}

/** 진행 칸 (원문 g5p): 고리 | 다음 점검 제목 + 점검 날 칩 → 날짜 띠.
 *  open = 지금 답할 점검 — 그 칩이 [오늘의 점검] 링크다 (원문 칩은 누르면 그날 점검이 열리는 단추 kqDay) */
function Progress({ course, day, done, open }: { course: Course; day: number; done: number[]; open: CourseCheck | null }) {
  const next = nextCheck(course.checks, day, done);
  const taking = day <= course.days;
  const missed = course.checks.filter((c) => c.day < day && !done.includes(c.day)).length;
  return (
    <section className="course-progress" aria-label="복용 진행">
      <div className="course-progress-top">
        <Ring day={Math.min(day, course.days)} total={course.days} taking={taking} />
        <div className="course-next">
          <p className="course-next-title">
            {next
              ? `${done.includes(day) && course.checks.some((c) => c.day === day) ? "오늘 점검을 보냈어요 · " : ""}${next.left === 0 ? "오늘은 점검 날이에요" : `다음 점검까지 ${next.left}일`}`
              : `점검 ${course.checks.length}번 ${missed ? `놓친 점검 ${missed}개` : "모두 답했어요"}`}
          </p>
          <ul className="course-chips" aria-label="점검 날">
            {course.checks.map((c) => (
              <li key={c.day}>
                {open?.day === c.day ? (
                  <Link to="/check-in" className="course-chip" data-open="" data-testid="today-check">
                    <span aria-hidden="true">{c.day}일</span>
                    <span className="ui-visually-hidden">
                      {c.day}일째 · {c.stage} · 오늘의 점검 시작
                    </span>
                  </Link>
                ) : (
                  <span className="course-chip" data-done={done.includes(c.day) ? "" : undefined}>
                    {c.day}일
                    <span className="ui-visually-hidden">{done.includes(c.day) ? " 답함" : c.day < day ? " 지남" : ""}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <DayBand day={day} checks={course.checks} />
    </section>
  );
}

/** 오늘 복약 (원문 ap73-kq): 머리 '오늘 복약 | 식후 30분 · 조제 기록대로', 줄마다 '아침 / 탕약 1봉' + 시간 크게. 누르는 단추 없음.
 *  stop = 연락 전인 안전 신호(119 · 오늘 연락)가 있음 — 결과 화면이 '복용을 멈추고 …'라 했으니 머리 글 대신 멈춤 안내를 쓴다 */
function Doses({ course, stop }: { course: Course; stop: SafetyLevel | null }) {
  return (
    <section className="course-card course-doses" aria-label="오늘 복약">
      <div className="course-card-head">
        <h3>오늘 복약</h3>
        {stop ? (
          <span className="course-doses-stop" data-testid="dose-stop">
            복용을 멈춰 주세요 · 약국이 확인하고 연락드려요
          </span>
        ) : (
          <span>{course.timing} · 조제 기록대로</span>
        )}
      </div>
      <ol className="course-dose-list">
        {course.doses.map((d) => (
          <li key={d.slot} className="course-dose">
            <span className="course-dose-what">
              <b>{d.slot}</b>
              <small>{d.what}</small>
            </span>
            <span className="course-dose-time">{d.time}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** 복약이 끝난 뒤 — 오늘 복약 자리에 머리 한 줄 (원문 f3-end '복약이 끝났어요 · 다 드신 지 n일째') */
function Ended({ afterDays }: { afterDays: number }) {
  return (
    <section className="course-card course-ended" aria-label="복약이 끝났어요">
      <div className="course-card-head">
        <h3>복약이 끝났어요 · 다 드신 지 {afterDays}일째</h3>
      </div>
    </section>
  );
}

/** 글자 크게 보기 (원문 ap20-sz 한 줄 단추). 켜짐은 aria-pressed로 */
function TextSizeToggle() {
  const [large, setLarge] = useState(() => getTextSize() === "large");
  return (
    <button
      type="button"
      className="course-row"
      aria-pressed={large}
      onClick={() => {
        const next = !large;
        saveTextSize(next ? "large" : "normal"); // 내 정보 '글자 크게 보기'와 같은 설정 — 저장해서 새로 고침 뒤에도 남긴다
        setLarge(next);
      }}
    >
      <b>글자 크게 보기</b>
    </button>
  );
}

const ICON = {
  plus: "M12 5v14M5 12h14",
  send: "M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z",
  cal: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  next: "M9 6l6 6-6 6",
};

function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** 다음 상담 띠 (이슈 #120 · #123): 6단계에서 네이버로 다음 상담을 예약하면(확정) 탭은 그대로, 홈 위에 '다음 상담까지 n일'
 *  + 2단계 홈과 같은 '상담 전 체크하기' 칸 (탭은 없다) */
function NextBooking({ booking, now }: { booking: Booking; now: Date }) {
  const n = daysUntil(booking, now);
  return (
    <Card title={n <= 0 ? "오늘 다음 상담이 있어요" : `다음 상담까지 ${n}일`} className="course-next" data-testid="next-booking">
      <p>
        {formatSlot(booking)}
        {booking.target !== "본인" && ` · ${targetLabel(booking)}`}
      </p>
      <CheckSlot where="next" />
    </Card>
  );
}

/** 다음 상담 예약 카드 (읽기만): 시각 · 상담받는 분 · 예약번호 · 방문 등록 안내, 바꾸기 · 취소는 네이버 예약에서 (ADR 0003) */
function UpcomingBooking({ booking }: { booking: Booking }) {
  return (
    <Card title="예약이 확정됐어요" className="booking-card" data-testid="booking-card">
      <p className="booking-slot">{formatSlot(booking)}</p>
      <p className="booking-who">
        <span className="booking-label">상담받는 분</span> {targetLabel(booking)}
      </p>
      <p className="booking-code">
        예약번호 <strong>{booking.code}</strong>
      </p>
      <p className="booking-desc">도착하면 매장 태블릿에서 예약번호로 방문 등록만 하면 돼요.</p>
      <NaverLink className="ui-btn ui-btn--secondary ui-btn--block">{NAVER_CHANGE_TEXT}</NaverLink>
    </Card>
  );
}

/** '마지막 기록' 글 — 가장 최근 지금 컨디션 (원문 '1분 · 마지막 기록 오늘 / n일 전') */
function lastConditionText(records: CheckInRecord[], today: string) {
  const last = [...records].reverse().find((r) => r.kind === "condition");
  if (!last) return "언제든 · 1분";
  const ago = Math.round((Date.parse(today) - Date.parse(kstDate(last.at))) / 86400000);
  return `1분 · 마지막 기록 ${ago <= 0 ? "오늘" : `${ago}일 전`}`;
}

export function CourseHome({ course, booking, hold, marketing, checkIns, alerts, questions, onChanged }: CourseHomeProps) {
  const now = useNow();
  const today = kstDate(now);
  const day = dayNumber(course.startDate, today);
  const taking = day <= course.days;
  // 다음 상담: 오늘 이후의 예약이 있으면 띠 · 예약 카드도. 작은 칸 '다음 상담 · 네이버 예약'은 원문처럼 늘
  const upcoming = booking && booking.date >= today ? booking : null;
  const offer = continueWindow(course.days, day);
  const done = checkIns.filter((r) => r.kind === "check-in").map((r) => r.day);
  const check = openCheckIn(course, checkIns, today);
  const contact = openAlerts(alerts).length > 0;
  // 연락 전 경보 가운데 복용을 멈추라고 한 안전 신호 (결과 화면과 같은 안내를 홈에도)
  const stop = stopLevel(openAlerts(alerts));
  const answered = questions.filter((q) => q.answer);
  const recent = [...answered].sort((a, b) => (b.answer?.answeredAt ?? "").localeCompare(a.answer?.answeredAt ?? ""))[0];

  return (
    <div className="course-home" data-testid="course-home">
      {/* 사용자 결정(2026-12-21): 원문 맨 위 119 띠(.kq119, 원문 :14617)는 뺀다. 119 안내는 점검 안전 신호 · 한약사에게 묻기 화면에 남는다 */}
      {upcoming && <NextBooking booking={upcoming} now={now} />}
      <div className="course-grid">
        <div className="course-col">
          {stop && <SafetySignal level={stop} />}
          {contact && <AlertNotice compact />}
          {/* 인사 (원문 kq-hi: 명조 제목 위 · 작은 글 아래) */}
          <header className="course-greeting glow-host">
            {course.forChild && (
              <p className="course-kid" role="note">
                자녀 {course.name} 님의 기록이에요
              </p>
            )}
            <h2 className="glow">{course.name} 님, 오늘 몸은 어떠세요?</h2>
            <p className="course-med">
              맞춤 한약 {course.form} · {course.days}일치{taking ? ` 중 ${day}일째` : ""}
            </p>
          </header>
          <Progress course={course} day={day} done={done} open={check} />
          {/* #117 자리: 보류 안내(있으면 먼저) → 이어서 받기(기간 안에서만) */}
          {hold && <HoldCard hold={hold} hasBooking={!!upcoming} />}
          {offer && <ContinueCard window={offer} marketing={marketing} hasBooking={!!upcoming} onChanged={onChanged} />}
          {taking ? <Doses course={course} stop={stop} /> : <Ended afterDays={day - course.days} />}
        </div>
        <div className="course-col">
          {/* 지금 컨디션 남기기 (원문 g5-main: 둥근 + · 굵은 글 · 작은 글). 복용 중에는 주 단추, 다 드신 뒤는 보조 (원문 B-8 b8cta · b8opt) */}
          <Link to="/condition" className={`ui-btn ${taking ? "ui-btn--primary" : "ui-btn--secondary"} ui-btn--block course-main`}>
            <span className="course-main-ic">
              <Icon d={ICON.plus} size={20} />
            </span>
            <span className="course-main-text">
              <b>지금 컨디션 남기기</b>
              <small>{lastConditionText(checkIns, today)}</small>
            </span>
          </Link>
          <TextSizeToggle />
          {/* 작은 칸 (원문 g5-t: 건강 앱 연결 · 한약사 질문 · 다음 상담 — 건강 앱은 우리 앱에 없어 둘) */}
          <div className="course-tiles">
            <Link to="/consult" className="course-tile">
              <Icon d={ICON.send} />
              <span>
                <b>한약사 질문</b>
                <small>{answered.length ? `답변 ${answered.length}개` : "2시간 안에"}</small>
              </span>
            </Link>
            <NaverLink className="course-tile">
              <Icon d={ICON.cal} />
              <span>
                <b>다음 상담</b>
                <small>네이버 예약</small>
              </span>
            </NaverLink>
          </div>
          {/* 최근 답변 한 줄 (원문 g5-ans — 원문은 아래 서랍, 우리는 그 질문 화면으로) */}
          {recent && (
            <Link to={`/consult/asked/${recent.id}`} className="course-row course-ans">
              <b>최근 답변</b>
              <span>{recent.text}</span>
              <Icon d={ICON.next} size={18} />
            </Link>
          )}
          {upcoming && <UpcomingBooking booking={upcoming} />}
        </div>
      </div>
    </div>
  );
}
