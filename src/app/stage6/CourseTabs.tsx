// 약을 받은 손님의 화면(네 탭 · 동의 내역 · 점검 · 지금 컨디션 · 질문)에 데이터를 잇는다 (티켓 #145 · #146). 화면(…View)은 값과 동작을 받아 그리기만 하고, 여기서 API 묶음의 값을 넣어 준다.
// 고르는 곳은 app/Frame.tsx: 복약 문서가 있고 주소가 아래 COURSE_TABS에 있으면 이 화면, 아니면 지금 화면 그대로.
// 보내고 나면 자료를 다시 불러온 뒤에 결과를 보인다 — 홈 · 내 경과 · 상담으로 가면 이미 새 값이다.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useApi, useNow } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { AlarmSettings, ConsentChanges, CourseAnswer, PharmacyApi, Question } from "../../api/types";
import { hasVisited, homeStage } from "../../rules/booking";
import { pregAsk } from "../../rules/check/goals";
import { dayNumber } from "../../rules/course/schedule";
import { kstDate, kstTime } from "../../rules/date";
import { checkInContext } from "../../rules/stage6/checkin";
import { askReceipt } from "../../rules/stage6/ask";
import { alarmSummary, DEFAULT_ALARM } from "../../rules/stage6/alarm";
import { usableDosing } from "../../rules/stage6/dosing";
import { answerTarget, shortDate, supplyFinished } from "../../rules/stage6/home";
import { currentScores } from "../../rules/stage6/progress";
import { CHECK_PATH, checkSlotState, type CheckFlashState } from "../check/CheckSlot";
import { loadTextSize, saveTextSize } from "../me/textSizePref";
import { AskedView } from "./ask/AskedView";
import { AskView, type AskDraft } from "./ask/AskView";
import { CheckIn, CheckInAlertsOff } from "./checkin";
import { Condition } from "./condition";
import { ConsentsView } from "./consents/ConsentsView";
import { ConsultView, type ConsultQuestion } from "./consult/ConsultView";
import { QuestionsView } from "./consult/QuestionsView";
import { hasNewAnswer, markAnswersSeen } from "./consult/seenAnswers";
import { S6Shell, S6Toast, TOAST_MS, useInFrame, useToast } from ".";
import { HomeView } from "./home/HomeView";
import { AlarmView } from "./alarm/AlarmView";
import { MeView } from "./me/MeView";
import { ProgressView } from "./progress/ProgressView";

const QUESTIONS = "/consult/questions";

/** 네 탭이 쓰는 것을 한 번에 — 탭을 옮길 때 빈 화면이 끼지 않는다. 수령 완료 전이면 null */
export async function loadCourseTabs(api: PharmacyApi) {
  const info = await api.course.info();
  if (!info) return null;
  const [bookings, check, link, consents] = await Promise.all([api.booking.mine(), api.check.status(), api.link.status(), api.link.courseConsents(info.course)]);
  return { ...info, bookings, check, phone: link.linked ? link.phone : "", consents };
}
type CourseData = NonNullable<Awaited<ReturnType<typeof loadCourseTabs>>>;
interface TabProps {
  data: CourseData;
  /** 저장한 뒤 다시 불러온다 */
  reload: () => Promise<void>;
}

/** 점검 날 · 며칠째 · 답 — 홈과 내 경과가 같이 쓰는 값 */
function useCourseValues({ course, answers }: CourseData) {
  const todayDate = kstDate(useNow());
  return { todayDate, discomforts: course.discomforts, answers, checkDays: course.checks.map((c) => c.day), supplyDays: course.days, today: dayNumber(course.startDate, todayDate) };
}

/** 아래 단추 위에 겹치는 알림이라 본문이 아니라 화면 틀에 그린다. 화면(…View) 바로 뒤에 둔다 */
function FrameToast({ children }: { children: ReactNode }) {
  const { findFrame, inFrame } = useInFrame();
  return (
    <>
      <span ref={findFrame} hidden />
      {children && inFrame(<S6Toast>{children}</S6Toast>)}
    </>
  );
}

/** 체크의 '여기까지 보내기'로 돌아왔을 때의 잠깐 알림 (원문 saveNow :25581). 새로 고쳐도 다시 뜨지 않게 지운다 */
function CheckToast() {
  const go = useNavigate();
  const text = (useLocation().state as CheckFlashState | null)?.checkToast;
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => void go("/", { replace: true, state: null }), TOAST_MS);
    return () => clearTimeout(t);
  }, [text, go]);
  return <FrameToast>{text}</FrameToast>;
}

/** 내 예약 칸의 예약과 그 예약의 체크. 체크할 수 있는 예약이 있으면 그것, 없으면 2단계 홈과 같은 규칙(오늘 예약은 시각이 지나도 그날 하루). 다른 예약의 체크는 붙이지 않는다 */
function myBooking({ bookings, check }: CourseData, now: Date) {
  const checkId = check.state === "no-booking" ? null : check.bookingId;
  const mine = check.state === "elsewhere" ? undefined : bookings.find((b) => b.id === checkId);
  const stage = homeStage(bookings, now);
  const booking = mine ?? (stage.kind === "confirmed" ? stage.booking : null);
  return { booking, check: checkSlotState("next", booking?.id === checkId ? check : null) };
}

function HomeTab({ data }: TabProps) {
  const go = useNavigate();
  const { booking, check } = myBooking(data, useNow());
  return (
    <>
      <HomeView
        {...useCourseValues(data)}
        name={data.course.name}
        storeName={data.course.store.name}
        // 엄마가 약을 드시는 중에 아이가 처음 오면 '첫 방문'이다 (원문 예약 이름 '첫 방문' · '재방문' 그대로 · 사용자가 맡겨 정함(2026-12-23))
        booking={booking && { date: booking.date, time: booking.time, kind: hasVisited(booking, data.bookings, data.course) ? "재방문" : "첫 방문" }}
        check={check}
        onStartCheck={() => go(CHECK_PATH)}
        onAnswer={(t) => go(t.kind === "check-in" ? "/check-in" : "/condition")}
      />
      <CheckToast />
    </>
  );
}

/** ISO → '9/20 16:12' */
const shortTime = (iso: string) => `${shortDate(kstDate(iso))} ${kstTime(iso)}`;

/** 질문을 화면에 쓰는 글로 */
function questionText(q: Question, hours: string): ConsultQuestion {
  const due = askReceipt(q.askedAt, q.cat, hours);
  return {
    id: q.id,
    text: q.text,
    askedOn: shortDate(kstDate(q.askedAt)),
    due: due.late ? `${shortDate(due.nextDay ?? kstDate(q.askedAt))} ${due.answerBy}까지` : `${due.within}에`,
    answer: q.answer && { by: q.answer.by, text: q.answer.text, at: shortTime(q.answer.answeredAt) },
  };
}

function ConsultTab({ data }: TabProps) {
  const { course, questions } = data;
  const go = useNavigate();
  const now = useNow();
  const { hours } = course.store;
  // 맨 위 질문의 답은 여기서 바로 보인다 → 다음 질문을 해서 지난 질문이 되어도 '새 답변'이 아니다
  useEffect(() => markAnswersSeen(questions.slice(0, 1)), [questions]);
  return (
    <ConsultView
      prescription={course.prescription}
      supplyDays={course.days}
      dosing={usableDosing(course.dosing)}
      finished={supplyFinished(useCourseValues(data))}
      pharmacist={course.pharmacist}
      store={course.store}
      question={questions[0] ? questionText(questions[0], hours) : null}
      pastCount={questions.length - 1}
      pastNew={hasNewAnswer(questions.slice(1))}
      onPast={() => go(QUESTIONS)}
      askLate={askReceipt(now.toISOString(), "how", hours).late}
      onAsk={() => go("/consult/ask")}
    />
  );
}

function ProgressTab({ data }: TabProps) {
  const go = useNavigate();
  return <ProgressView {...useCourseValues(data)} onBack={() => go("/")} />;
}

/** 답 보내기. 보낸 뒤 다시 불러오기가 실패해도 보낸 것은 보낸 것이다 — 실패로 알리면 손님이 또 보낸다 */
function useSendAnswer(reload: TabProps["reload"]) {
  const { course } = useApi();
  return async (answer: CourseAnswer) => {
    const result = await course.answer(answer);
    await reload().catch(() => {});
    return result;
  };
}

/** 점검 — 가장 이른 놓친 점검 또는 오늘 점검. 답할 점검이 없으면 홈으로 */
function CheckInScreen({ data, reload }: TabProps) {
  const go = useNavigate();
  const send = useSendAnswer(reload);
  const { course, consents } = data;
  const values = useCourseValues(data);
  // 열 때의 점검으로 고정 — 보낸 뒤 자료를 다시 불러와도 결과 화면이 다음 점검으로 바뀌지 않는다
  const [open] = useState(() => {
    const target = answerTarget(values);
    const check = target.kind === "check-in" && course.checks.find((c) => c.day === target.day);
    return check ? { day: check.day, stage: check.stage, ...checkInContext(check.day, values.checkDays, values.answers) } : null;
  });
  const home = () => void go("/");
  if (!open) return <Navigate to="/" replace />;
  if (consents.alertsOff) return <CheckInAlertsOff day={open.day} stage={open.stage} onHome={home} onCondition={() => go("/condition")} />;
  return <CheckIn {...open} discomforts={course.discomforts} dosing={usableDosing(course.dosing)} askPregnancy={pregAsk(course.age, course.sex)} onSend={send} onHome={home} />;
}

function ConditionScreen({ data, reload }: TabProps) {
  const go = useNavigate();
  const send = useSendAnswer(reload);
  return <Condition discomforts={data.course.discomforts} onSend={async (a) => void (await send(a))} onHome={() => go("/")} onProgress={() => go("/progress")} />;
}

function QuestionsScreen({ data: { course, questions } }: TabProps) {
  const go = useNavigate();
  useEffect(() => markAnswersSeen(questions), [questions]);
  if (!questions.length) return <Navigate to="/consult" replace />;
  return <QuestionsView questions={questions.map((q) => questionText(q, course.store.hours))} onBack={() => go("/consult")} />;
}

const ASKED = "/consult/asked/";

/** 방금 보낸 질문 */
interface AskedState {
  asked: Question;
}

function AskScreen({ data: { course, answers }, reload }: TabProps) {
  const go = useNavigate();
  const api = useApi();
  const now = useNow();
  const { hours } = course.store;
  const scores = currentScores(course.discomforts, answers);
  const send = async (draft: AskDraft) => {
    const q = await api.course.ask(draft);
    await reload().catch(() => {});
    // 뒤로 가기로 보낸 글이 남은 화면에 돌아오지 않게 바꿔 넣는다. 다시 불러오지 못했어도 접수 화면이 뜨게 보낸 질문을 함께 넘긴다
    void go(ASKED + q.id, { replace: true, state: { asked: q } satisfies AskedState });
  };
  return <AskView discomforts={course.discomforts.map((d, i) => ({ name: d.name, score: scores[i] }))} hours={hours} sideLate={askReceipt(now.toISOString(), "side", hours).late} onBack={() => go("/consult")} onSend={send} />;
}

function AskedScreen({ data }: TabProps) {
  const go = useNavigate();
  const { pathname, state } = useLocation();
  const id = pathname.replace(/\/+$/, "").slice(ASKED.length);
  const q = data.questions.find((x) => x.id === id) ?? (state as AskedState | null)?.asked;
  return q ? <AskedView askedAt={q.askedAt} cat={q.cat} hours={data.course.store.hours} onHome={() => go("/")} /> : <Navigate to="/consult" replace />;
}

/** 동의 저장. 누르는 즉시 바뀌어 보이고(서버에서 다시 불러오는 동안 기다리지 않는다), 불러온 뒤에는 저장된 값을 쓴다 */
function useConsents({ data, reload }: TabProps, from: "list" | "switch") {
  const { link } = useApi();
  const [changes, setChanges] = useState<ConsentChanges>({});
  // 잇달아 누르면 누른 순서대로 하나씩 저장한다 — 마지막에 고른 값이 남는다
  const last = useRef<Promise<unknown>>(Promise.resolve());
  const save = (c: ConsentChanges): Promise<void> => {
    setChanges((old) => ({ ...old, ...c }));
    const run = last.current
      .then(async () => {
        await link.saveCourseConsents(c, from);
        await reload().catch(() => {});
      })
      // 저장됐으면 저장된 값이, 실패했으면 앞의 값이 보인다. 그새 다시 누른 것은 남긴다
      .finally(() => setChanges((old) => Object.fromEntries(Object.entries(old).filter(([k, v]) => c[k as keyof ConsentChanges] !== v))));
    last.current = run.catch(() => {});
    return run;
  };
  return { ...data.consents, consents: { ...data.consents.consents, ...changes }, save };
}

function MeTab(p: TabProps) {
  const { course, phone } = p.data;
  const alarm = p.data.alarm ?? DEFAULT_ALARM;
  const dosing = usableDosing(course.dosing);
  const go = useNavigate();
  const { link } = useApi();
  const { consents, ask, save } = useConsents(p, "switch");
  const [error, setError] = useToast();
  const flip = (c: ConsentChanges) => void save(c).catch((e) => setError(errorMessage(e)));
  const [size, setSize] = useState(loadTextSize);
  return (
    <>
      <MeView
        name={course.name}
        phoneLast4={phone.slice(-4)}
        age={course.age}
        store={course.store}
        pharmacist={course.pharmacist}
        firstVisit={course.firstVisit}
        alarm={{ on: alarm.on && !!dosing, note: alarmSummary(dosing, alarm) }}
        onOpenAlarm={() => go("/me/alarm")}
        alerts={consents.noti}
        healthApp={consents.wear}
        bigText={size === "large"}
        onAlerts={(noti) => flip({ noti })}
        onHealthApp={(wear) => flip({ wear })}
        onBigText={(on) => {
          const next = on ? "large" : "normal";
          saveTextSize(next);
          setSize(next);
        }}
        onOpenConsents={() => go("/me/consent")}
        onConfirmConsents={ask ? () => void link.confirmConsents().then(p.reload) : undefined}
      />
      <FrameToast>{error}</FrameToast>
    </>
  );
}

function ConsentsTab(p: TabProps) {
  const go = useNavigate();
  const { consents, history, save } = useConsents(p, "list");
  return <ConsentsView consents={consents} history={history} onSave={save} onBack={() => go("/me")} />;
}

/** 알림 설정: 누르면 바로 바뀌고, 누른 순서대로 하나씩 저장한다. 저장하지 못하면 저장된 값으로 되돌리고 까닭을 알린다 */
function AlarmTab({ data, reload }: TabProps) {
  const { course: api } = useApi();
  const { course } = data;
  const go = useNavigate();
  const now = useNow();
  const [error, setError] = useToast();
  const saved = data.alarm ?? DEFAULT_ALARM;
  const [waiting, setWaiting] = useState<Partial<AlarmSettings>[]>([]);
  const last = useRef<Promise<unknown>>(Promise.resolve());
  const change = (c: Partial<AlarmSettings>) => {
    setWaiting((w) => [...w, c]);
    last.current = last.current
      .then(async () => {
        await api.changeSettings({ alarm: c });
        await reload().catch(() => {});
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setWaiting((w) => w.filter((x) => x !== c)));
  };
  return (
    <>
      <AlarmView
        name={course.name}
        store={course.store}
        dosing={usableDosing(course.dosing)}
        alarm={Object.assign({}, saved, ...waiting)}
        intake={data.intake}
        startDate={course.startDate}
        supplyDays={course.days}
        today={dayNumber(course.startDate, kstDate(now))}
        now={now}
        onChange={change}
        onBack={() => go("/me")}
      />
      <FrameToast>{error}</FrameToast>
    </>
  );
}

const COURSE_TABS: Record<string, (p: TabProps) => ReactNode> = { "/": HomeTab, "/consult": ConsultTab, "/progress": ProgressTab, "/me": MeTab, "/me/alarm": AlarmTab, "/me/consent": ConsentsTab, "/check-in": CheckInScreen, "/condition": ConditionScreen, "/consult/ask": AskScreen, [QUESTIONS]: QuestionsScreen };
/** 주소 끝의 '/'는 떼고 본다 (/me/ 도 /me) */
const tabOf = (pathname: string) => (pathname.startsWith(ASKED) ? AskedScreen : COURSE_TABS[pathname.replace(/\/+$/, "") || "/"]);
export const isCourseTab = (pathname: string) => !!tabOf(pathname);

export function CourseTabs({ pathname, ...p }: TabProps & { pathname: string }) {
  const Tab = tabOf(pathname);
  return (
    <S6Shell>
      <Tab {...p} />
    </S6Shell>
  );
}
