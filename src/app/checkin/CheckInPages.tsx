// /check-in 오늘의 점검 · /condition 지금 컨디션 (티켓 #114).
// 점검은 그날부터 다음 점검 날 전까지 열린다 · 다 드신 뒤 점검은 다 드신 뒤 14일까지 (2026-12-14 결정 R1, openCheckIn). 지금 컨디션은 복약 중이면 언제든.
import { Link, useLocation } from "react-router";
import { formatDay } from "../../api/clock";
import { useApi, useApiData, useNow } from "../../api/context";
import type { CheckInRecord, Course } from "../../api/types";
import { factsFor, openCheckIn } from "../../rules/course/checkin";
import { dayNumber, nextCheck } from "../../rules/course/schedule";
import { kstDate } from "../../rules/date";
import { Card, SkeletonScreen } from "../../ui";
import { CheckInFlow, savedFlow } from "./CheckInFlow";
import "../check/check.css";

function useCourseData() {
  return useApiData(async (api) => {
    const [course, records] = await Promise.all([api.course.current(), api.course.checkIns()]);
    return { course, records };
  });
}

function Closed({ title, text }: { title: string; text: string }) {
  return (
    <section className="check">
      <h1>{title}</h1>
      <Card>
        <p>{text}</p>
        <Link to="/" className="ui-btn ui-btn--secondary ui-btn--block">
          홈으로
        </Link>
      </Card>
    </section>
  );
}

/** 보낸 뒤 '다음 점검은 …' 글 (오늘 답한 점검은 뺀다) */
function nextText(course: Course, records: CheckInRecord[], today: string, justDone?: number) {
  const done = [...records.filter((r) => r.kind === "check-in").map((r) => r.day), ...(justDone ? [justDone] : [])];
  const n = nextCheck(course.checks, dayNumber(course.startDate, today), done);
  if (!n) return "예정된 점검을 모두 마쳤어요.";
  const date = course.checks.find((c) => c.day === n.day)?.date ?? "";
  return `다음 점검: ${formatDay(date)} · ${n.day}일째 ${n.stage}.`;
}

/** 점검 흐름 이름 — 브라우저 기록의 진행을 가려 쓴다 (CheckInFlow) */
const checkInFlow = (course: Course, day: number) => `check-in:${course.id}:${day}`;

export function CheckInPage() {
  const api = useApi();
  const today = kstDate(useNow());
  const location = useLocation();
  const { data } = useCourseData();
  if (!data) return <SkeletonScreen label="오늘의 점검을 불러오는 중" />;
  const { course, records } = data;
  if (!course) return <Closed title="오늘의 점검" text="약을 받은 뒤 점검 날에 답할 수 있어요." />;
  // 보낸 결과가 이 기록 칸에 있으면(새로 고침 · 다시 불러옴) 점검은 이미 닫혔어도 그 결과를 그대로 보인다
  const sent = course.checks.find((c) => savedFlow(location.state, checkInFlow(course, c.day))?.result);
  const check = sent ?? openCheckIn(course, records, today);
  if (!check) {
    const answered = records.some((r) => r.kind === "check-in" && r.day === dayNumber(course.startDate, today));
    return <Closed title="오늘의 점검" text={`${answered ? "오늘 점검은 이미 보냈어요." : "지금 답할 점검이 없어요."} ${nextText(course, records, today)} 점검 날이 아니어도 지금 컨디션은 언제든 남길 수 있어요.`} />;
  }
  return (
    <CheckInFlow
      key={check.day}
      flow={checkInFlow(course, check.day)}
      facts={factsFor(course, "check-in", today, check.stage, check.day)}
      label={`${check.day}일째 · ${check.stage}`}
      nextText={nextText(course, records, today, sent ? undefined : check.day)}
      submit={(a) => api.course.submitCheckIn(check.day, a)}
    />
  );
}

export function ConditionPage() {
  const api = useApi();
  const today = kstDate(useNow());
  const { data } = useCourseData();
  if (!data) return <SkeletonScreen label="지금 컨디션을 불러오는 중" />;
  const { course } = data;
  if (!course) return <Closed title="지금 컨디션" text="복약 중일 때 언제든 컨디션을 남길 수 있어요." />;
  return <CheckInFlow flow={`condition:${course.id}`} facts={factsFor(course, "condition", today)} label="지금 컨디션" submit={(a) => api.course.submitCondition(a)} />;
}
