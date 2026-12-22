// 약을 받은 손님의 네 탭에 데이터를 잇는다 (티켓 #145). 화면(…View)은 값과 동작을 받아 그리기만 하고, 여기서 API 묶음의 값을 넣어 준다.
// 고르는 곳은 app/Frame.tsx: 복약 문서가 있고 주소가 아래 COURSE_TABS에 있으면 이 화면, 아니면 지금 화면 그대로.
// 점검 · 지금 컨디션 · 질문 쓰기(/check-in · /condition · /consult/ask)는 아직 지금 화면으로 간다 — 새 화면과 보내기는 #146.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router";
import { useApi, useNow } from "../../api/context";
import type { ConsentChanges, PharmacyApi } from "../../api/types";
import { nextBookings } from "../../rules/booking";
import { dayNumber } from "../../rules/course/schedule";
import { kstDate, kstTime } from "../../rules/date";
import { shortDate } from "../../rules/stage6/home";
import { CHECK_PATH, checkSlotState, type CheckFlashState } from "../check/CheckSlot";
import { loadTextSize, saveTextSize } from "../me/textSizePref";
import { ConsentsView } from "./consents/ConsentsView";
import { ConsultView } from "./consult/ConsultView";
import { S6Shell } from "./Frame";
import { S6Toast } from "./parts";
import { HomeView } from "./home/HomeView";
import { MeView } from "./me/MeView";
import { ProgressView } from "./progress/ProgressView";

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

/** 잠깐 알림이 떠 있는 동안 — 원문 알림 .toast (동의 내역의 저장 알림과 같다) */
const TOAST_MS = 2200;

/** 체크의 '여기까지 보내기'로 돌아왔을 때의 잠깐 알림 (원문 saveNow :25581). 새로 고쳐도 다시 뜨지 않게 지운다 */
function CheckToast() {
  const go = useNavigate();
  const text = (useLocation().state as CheckFlashState | null)?.checkToast;
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => void go("/", { replace: true, state: null }), TOAST_MS);
    return () => clearTimeout(t);
  }, [text, go]);
  // 알림은 아래 단추 위에 겹치므로 본문이 아니라 화면 틀에 그린다 (동의 내역의 알림과 같다)
  const [frame, setFrame] = useState<Element | null>(null);
  const findFrame = useCallback((el: Element | null) => setFrame(el?.parentElement?.querySelector(".s6-frame") ?? null), []);
  return (
    <>
      <span ref={findFrame} hidden />
      {text && frame && createPortal(<S6Toast>{text}</S6Toast>, frame)}
    </>
  );
}

function HomeTab({ data }: TabProps) {
  const go = useNavigate();
  const [next] = nextBookings(data.bookings, useNow());
  return (
    <>
      <HomeView
        {...useCourseValues(data)}
        name={data.course.name}
        storeName={data.course.store.name}
        // 약을 받은 뒤의 예약은 늘 다시 오는 상담이다 (원문의 다른 이름 '첫 방문'은 약을 받기 전에만 쓴다)
        booking={next ? { date: next.date, time: next.time, kind: "재방문" } : null}
        check={checkSlotState("next", data.check)}
        onStartCheck={() => go(CHECK_PATH)}
        onAnswer={(t) => go(t.kind === "check-in" ? "/check-in" : "/condition")}
      />
      <CheckToast />
    </>
  );
}

/** ISO → '9/20 16:12' */
const shortTime = (iso: string) => `${shortDate(kstDate(iso))} ${kstTime(iso)}`;

function ConsultTab({ data: { course, questions } }: TabProps) {
  const go = useNavigate();
  const [q] = questions;
  return (
    <ConsultView
      prescription={course.prescription}
      supplyDays={course.days}
      pharmacist={course.pharmacist}
      store={course.store}
      question={q ? { text: q.text, answer: q.answer && { by: q.answer.by, text: q.answer.text, at: shortTime(q.answer.answeredAt) } } : null}
      onAsk={() => go("/consult/ask")}
    />
  );
}

function ProgressTab({ data }: TabProps) {
  const go = useNavigate();
  return <ProgressView {...useCourseValues(data)} onBack={() => go("/")} />;
}

/** 동의 저장. 누르는 즉시 바뀌어 보이고(서버에서 다시 불러오는 동안 기다리지 않는다), 불러온 뒤에는 저장된 값을 쓴다 */
function useConsents({ data, reload }: TabProps, from: "list" | "switch") {
  const { link } = useApi();
  const [changes, setChanges] = useState<ConsentChanges>({});
  const save = async (c: ConsentChanges) => {
    setChanges(c);
    await link.saveCourseConsents(c, from);
    await reload();
    setChanges({});
  };
  return { ...data.consents, consents: { ...data.consents.consents, ...changes }, save: (c: ConsentChanges) => void save(c) };
}

function MeTab(p: TabProps) {
  const { course, phone } = p.data;
  const go = useNavigate();
  const { link } = useApi();
  const { consents, ask, save } = useConsents(p, "switch");
  const [size, setSize] = useState(loadTextSize);
  return (
    <MeView
      name={course.name}
      phoneLast4={phone.slice(-4)}
      age={course.age}
      store={course.store}
      pharmacist={course.pharmacist}
      firstVisit={course.firstVisit}
      alerts={consents.noti}
      healthApp={consents.wear}
      bigText={size === "large"}
      onAlerts={(noti) => save({ noti })}
      onHealthApp={(wear) => save({ wear })}
      onBigText={(on) => {
        const next = on ? "large" : "normal";
        saveTextSize(next);
        setSize(next);
      }}
      onOpenConsents={() => go("/me/consent")}
      onConfirmConsents={ask ? () => void link.confirmConsents().then(p.reload) : undefined}
    />
  );
}

function ConsentsTab(p: TabProps) {
  const go = useNavigate();
  const { consents, history, save } = useConsents(p, "list");
  return <ConsentsView consents={consents} history={history} onSave={save} onBack={() => go("/me")} />;
}

const COURSE_TABS: Record<string, (p: TabProps) => ReactNode> = { "/": HomeTab, "/consult": ConsultTab, "/progress": ProgressTab, "/me": MeTab, "/me/consent": ConsentsTab };
/** 주소 끝의 '/'는 떼고 본다 (/me/ 도 /me) */
const tabOf = (pathname: string) => COURSE_TABS[pathname.replace(/\/+$/, "") || "/"];
export const isCourseTab = (pathname: string) => !!tabOf(pathname);

export function CourseTabs({ pathname, ...p }: TabProps & { pathname: string }) {
  const Tab = tabOf(pathname);
  return (
    <S6Shell>
      <Tab {...p} />
    </S6Shell>
  );
}
