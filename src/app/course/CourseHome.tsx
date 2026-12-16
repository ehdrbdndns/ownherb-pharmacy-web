// 복약 중 홈 (티켓 #113). 정보 순서는 시안 선택(노트 06 ②)을 따른다:
//  안전 안내 → 인사 · 맞춤 한약 → 진행 고리 + 다음 점검 + 점검 날 칩 → 날짜 띠 → 오늘 복약(시간 크게) → 지금 컨디션 → 글자 크게 → 작은 칸(질문) → 다음 상담 카드(원문 :18755)
// 휴대폰은 한 줄, PC(1024px~)는 두 칸: 왼쪽(경보 · 인사 · 진행 · 오늘 복약) / 오른쪽(컨디션 · 글자 크게 · 질문 · 다음 상담).
// 근거: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html:46855-46906 (홈) · :52266 (오늘 복약은 시간표만).
// 뒤 티켓 자리: 지금 컨디션 #114 · 한약사 질문 #116 (아래 'SLOT' 표시).
// #117: 이어서 받기 · 보류 카드는 진행(3 · 4) 바로 아래, 오늘 복약(5) 위 — 정보 순서 안. 복약이 끝나면 오늘 복약 대신 '복약이 끝났어요'. 아이 계정은 인사 위에 자녀 띠.
import { useState } from "react";
import { Link } from "react-router";
import { formatDay, formatSlot } from "../../api/clock";
import { useNow } from "../../api/context";
import type { Booking, CheckInRecord, ContinueMarketing, Course, CourseAlert, CourseCheck, CourseHold, SafetyLevel } from "../../api/types";
import { openAlerts, openCheckIn } from "../../rules/course/checkin";
import { stopLevel } from "../../rules/course/safety";
import { continueWindow } from "../../rules/course/continueRules";
import { dayNumber, nextCheck } from "../../rules/course/schedule";
import { daysUntil, targetLabel } from "../../rules/booking";
import { kstDate, kstTime } from "../../rules/date";
import { getTextSize } from "../../design/textSize";
import { saveTextSize } from "../me/textSizePref";
import { Button, Card, Notice } from "../../ui";
import { CheckSlot } from "../check/CheckSlot";
import { AlertNotice, SafetySignal } from "../checkin/signals";
import { ContinueCard } from "./ContinueCard";
import { HoldCard } from "./HoldCard";
import { NAVER_CHANGE_TEXT, NaverLink } from "../NaverLink";
import "./continue.css";
import "./course.css";

export interface CourseHomeProps {
  course: Course;
  /** 다음 상담으로 볼 확정 예약 (없으면 다음 상담 카드 [네이버 예약 열기] → 네이버 예약) */
  booking: Booking | null;
  /** 조제 보류 · 진료 뒤 재방문 안내 (없으면 null) */
  hold: CourseHold | null;
  /** 이어서 받기 카드의 광고 수신(선택) 고름 */
  marketing: ContinueMarketing;
  /** 점검 · 지금 컨디션 기록 (#114) */
  checkIns: CheckInRecord[];
  /** 경보 (#114) — 연락 필요가 있으면 '약국이 연락드릴게요' */
  alerts: CourseAlert[];
  onChanged: () => void;
}

/** 안전 안내 한 줄 (옛 SAFE_T 119 단계와 같은 증상). 아이콘 + 글 — 색만으로 전하지 않는다 */
function Safety() {
  return <Notice tone="danger" title="숨이 차거나 입술 · 목이 붓거나 가슴이 아프면 지금 119" className="course-safety" />;
}

/** 진행 고리: 숫자 + 글이 함께 (고리만으로 전하지 않음). after = 다 드신 뒤 — 글이 길어 작게 · 두 줄로 고리 안에 넣는다 */
function Ring({ day, total, label, sub, after = false }: { day: number; total: number; label: string; sub: string; after?: boolean }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const filled = c * Math.min(1, Math.max(0, day / total));
  return (
    <div className={after ? "course-ring course-ring--after" : "course-ring"}>
      <svg viewBox="0 0 120 120" aria-hidden="true" className="course-ring-svg">
        <circle cx="60" cy="60" r={r} className="course-ring-track" />
        <circle cx="60" cy="60" r={r} className="course-ring-fill" strokeDasharray={`${filled} ${c}`} transform="rotate(-90 60 60)" />
      </svg>
      <p className="course-ring-text">
        <span className="course-ring-main">{label}</span>
        <span className="course-ring-sub">{sub}</span>
      </p>
    </div>
  );
}

/** 날짜 띠: 지난 날 채움 · 점검 날 표시 (띠는 장식, 같은 내용을 글로도 쓴다) */
function DayStrip({ day, span, checks }: { day: number; span: number; checks: CourseCheck[] }) {
  const pct = (d: number) => `${Math.min(100, Math.max(0, (d / span) * 100))}%`;
  return (
    <div className="course-strip" role="img" aria-label={`오늘 ${day}일째. 점검 날 ${checks.map((c) => `${c.day}일째`).join(", ")}`}>
      <div className="course-strip-track" aria-hidden="true">
        <div className="course-strip-fill" style={{ width: pct(day) }} />
        {checks.map((c) => (
          <span key={c.day} className="course-strip-tick" data-passed={c.day < day ? "" : undefined} style={{ left: pct(c.day) }} />
        ))}
        {/* 알약을 자기 너비의 같은 비율만큼 당겨 띠 안에 둔다 (0%면 왼쪽 끝 맞춤 · 100%면 오른쪽 끝 맞춤 — 화면 밖으로 나가 가로 스크롤이 생기지 않게) */}
        <span className="course-strip-today" style={{ left: pct(day), transform: `translateX(-${pct(day)})` }}>
          오늘
        </span>
      </div>
    </div>
  );
}

function Progress({ course, day, done }: { course: Course; day: number; done: number[] }) {
  const next = nextCheck(course.checks, day, done);
  const taking = day <= course.days;
  const afterDays = day - course.days;
  const span = course.checks[course.checks.length - 1].day;
  return (
    <section className="course-progress" aria-label="복용 진행">
      <div className="course-progress-top">
        <Ring
          day={Math.min(day, course.days)}
          total={course.days}
          label={taking ? `${day}일째` : `다 드신 뒤 ${afterDays}일`}
          sub={taking ? `${course.days}일 가운데` : `${course.days}일치 끝`}
          after={!taking}
        />
        <div className="course-next">
          {next ? (
            <>
              <p className="course-next-title">
                {done.includes(day) && course.checks.some((c) => c.day === day) ? "오늘 점검을 보냈어요 · " : ""}
                {next.left === 0 ? "오늘은 점검 날이에요" : `다음 점검까지 ${next.left}일`}
              </p>
              <p className="course-next-sub">
                {formatDay(course.checks.find((c) => c.day === next.day)?.date ?? "")} · {next.day}일째 {next.stage}
              </p>
            </>
          ) : (
            <p className="course-next-title">예정된 점검을 모두 마쳤어요</p>
          )}
          <ul className="course-chips" aria-label="점검 날">
            {course.checks.map((c) => (
              <li key={c.day} className="course-chip" data-passed={c.day < day || done.includes(c.day) ? "" : undefined} data-next={next?.day === c.day ? "" : undefined}>
                {done.includes(c.day) ? "✓ " : ""}
                {c.day}일
                <span className="ui-visually-hidden">{done.includes(c.day) ? " 답함" : c.day < day ? " 지남" : next?.day === c.day ? " 다음" : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <DayStrip day={day} span={span} checks={course.checks} />
    </section>
  );
}

/** 오늘 복약 — 시간표만 (누르는 단추 없음). 지난 시간 · 다음 표시는 글로도 쓴다.
 *  stop = 연락 전인 안전 신호(119 · 오늘 연락)가 있음 — 결과 화면이 '복용을 멈추고 …'라 했으니 '▶ 다음'을 띄우지 않고 멈춤 안내를 쓴다 */
function Doses({ course, nowHHMM, stop }: { course: Course; nowHHMM: string; stop: SafetyLevel | null }) {
  const nextIdx = stop ? -1 : course.doses.findIndex((d) => d.time > nowHHMM);
  return (
    <Card title="오늘 복약" className="course-doses">
      {stop ? (
        <p className="course-doses-note course-doses-stop" data-testid="dose-stop">
          복용을 멈춰 주세요 · 약국이 확인하고 연락드려요
        </p>
      ) : (
        <p className="course-doses-note">
          {course.timing} · 상담에서 정한 대로
        </p>
      )}
      <ol className="course-dose-list">
        {course.doses.map((d, i) => (
          <li key={d.slot} className="course-dose" data-state={i === nextIdx ? "next" : d.time <= nowHHMM ? "past" : undefined}>
            <span className="course-dose-time">{d.time}</span>
            <span className="course-dose-what">
              {d.slot} · {d.what}
            </span>
            <span className="course-dose-state">{i === nextIdx ? "▶ 다음" : d.time <= nowHHMM ? "지난 시간" : ""}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** 복약이 끝난 뒤 — 오늘 먹을 약이 없다 (원문 homeEnd: 54448-54460) */
function Ended({ afterDays }: { afterDays: number }) {
  return (
    <Card title="복약이 끝났어요" className="course-ended">
      <p className="course-ended-days">다 드신 뒤 {afterDays}일</p>
      <p>오늘 먹을 약은 없어요. 아래에서 컨디션을 남기거나 다음 상담을 예약해 주세요.</p>
    </Card>
  );
}

function TextSizeToggle() {
  const [large, setLarge] = useState(() => getTextSize() === "large");
  return (
    <Button
      variant="secondary"
      block
      aria-pressed={large}
      onClick={() => {
        const next = !large;
        saveTextSize(next ? "large" : "normal"); // 내 정보 '글자 크게 보기'와 같은 설정 — 저장해서 새로 고침 뒤에도 남긴다
        setLarge(next);
      }}
    >
      글자 크게 보기 {large ? "끄기" : "켜기"}
    </Button>
  );
}

/** 오늘의 점검 (점검 날 · 아직 답하지 않았을 때만) — 단계 이름과 함께 */
function TodayCheck({ check, day }: { check: CourseCheck; day: number }) {
  return (
    <Card title="오늘의 점검" className="course-today-check" data-testid="today-check">
      <p>
        {check.day}일째 · {check.stage}.{check.day < day ? " 아직 답하지 않았어요 · 다음 점검 날 전까지 답할 수 있어요." : ""}
      </p>
      <Link to="/check-in" className="ui-btn ui-btn--primary ui-btn--block">
        오늘의 점검 시작
      </Link>
    </Card>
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

/** 다음 상담 카드 (원문 :18755 ap73-next — 홈 맨 아래): 다음 상담 · 경과 상담 + 안내 + [네이버 예약 열기]. 확정 예약이 있으면 위 예약 카드가 대신한다 */
function NextConsult() {
  return (
    <Card title="다음 상담" className="course-next-consult" data-testid="next-consult">
      <p className="course-muted">경과 상담</p>
      <p>다 드시기 전에 다음 상담을 예약해 주세요. 예약 · 바꾸기 · 취소는 네이버 예약에서 받아요.</p>
      <NaverLink className="ui-btn ui-btn--secondary ui-btn--block">네이버 예약 열기</NaverLink>
    </Card>
  );
}

/** '마지막 기록' 글 — 가장 최근 지금 컨디션 */
function lastConditionText(records: CheckInRecord[]) {
  const last = [...records].reverse().find((r) => r.kind === "condition");
  return last ? `마지막 기록: ${formatDay(kstDate(last.at))} · ${last.day}일째` : "아직 남긴 기록이 없어요";
}

export function CourseHome({ course, booking, hold, marketing, checkIns, alerts, onChanged }: CourseHomeProps) {
  const now = useNow();
  const today = kstDate(now);
  const day = dayNumber(course.startDate, today);
  const taking = day <= course.days;
  // 다음 상담: 오늘 이후의 예약이 있으면 그 카드, 없으면 다음 상담 카드(네이버 예약 열기)
  const upcoming = booking && booking.date >= today ? booking : null;
  const offer = continueWindow(course.days, day);
  const done = checkIns.filter((r) => r.kind === "check-in").map((r) => r.day);
  const check = openCheckIn(course, checkIns, today);
  const contact = openAlerts(alerts).length > 0;
  // 연락 전 경보 가운데 복용을 멈추라고 한 안전 신호 (결과 화면과 같은 안내를 홈에도)
  const stop = stopLevel(openAlerts(alerts));

  return (
    <div className="course-home" data-testid="course-home">
      <Safety />
      {upcoming && <NextBooking booking={upcoming} now={now} />}
      <div className="course-grid">
        <div className="course-col">
          {stop && <SafetySignal level={stop} />}
          {contact && <AlertNotice compact />}
          <header className="course-greeting glow-host">
            {course.forChild && (
              <p className="course-kid" role="note">
                자녀 {course.name} 님의 기록이에요
              </p>
            )}
            <h2 className="glow">{course.name} 님, 오늘 몸은 어떠세요?</h2>
            <p className="course-med">{course.name} 님을 위한 맞춤 한약</p>
            <p className="course-med-sub">
              {course.form} · {course.days}일치 {taking ? `중 ${day}일째` : `· 다 드신 뒤 ${day - course.days}일`}
            </p>
          </header>
          <Progress course={course} day={day} done={done} />
          {check && <TodayCheck check={check} day={day} />}
          {/* #117 자리: 보류 안내(있으면 먼저) → 이어서 받기(기간 안에서만) */}
          {hold && <HoldCard hold={hold} hasBooking={!!upcoming} />}
          {offer && <ContinueCard window={offer} marketing={marketing} hasBooking={!!upcoming} onChanged={onChanged} />}
          {taking ? <Doses course={course} nowHHMM={kstTime(now)} stop={stop} /> : <Ended afterDays={day - course.days} />}
        </div>
        <div className="course-col">
          <section className="course-cond" aria-label="지금 컨디션">
            {/* #114: 지금 컨디션 남기기 — 점검 날에는 점검 단추가 주 단추라 보조 단추로 */}
            <Link to="/condition" className={`ui-btn ${check ? "ui-btn--secondary" : "ui-btn--primary"} ui-btn--block`}>
              지금 컨디션 남기기
            </Link>
            <p className="course-muted">{lastConditionText(checkIns)}</p>
          </section>
          <TextSizeToggle />
          {upcoming && <UpcomingBooking booking={upcoming} />}
          <div className="course-pair">
            {/* SLOT #116: 한약사에게 질문 — 질문은 '상담' 탭에 들어간다 */}
            <Link to="/consult" className="ui-btn ui-btn--secondary ui-btn--block">
              한약사에게 질문
            </Link>
          </div>
          {!upcoming && <NextConsult />}
        </div>
      </div>
    </div>
  );
}
