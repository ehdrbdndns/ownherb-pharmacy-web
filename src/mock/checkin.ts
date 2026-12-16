// 가짜 구현 — 점검 · 지금 컨디션 · 경보 (티켓 #114). 전달 때 src/mock과 함께 지운다.
// 서버 규칙 흉내: 열린 점검만(그날부터 다음 점검 날 전까지 · 다 드신 뒤는 14일까지, openCheckIn) · 한 번만 · 다 답해야 보냄. 판정은 순수 규칙(src/rules/course/safety.ts · checkin.ts)을 그대로 쓴다.
// 저장 키: course.checkIns (기록 목록) · course.alerts (경보 목록 — #115가 status · contactedAt을 바꾼다)
import { ApiError } from "../api/errors";
import type { CheckInAnswers, CheckInRecord, CheckInResult, Course, CourseAlert, CourseApi } from "../api/types";
import { cleanAnswers, factsFor, firstMissing, openCheckIn, referenceFor, scoreCore } from "../rules/course/checkin";
import { alertReasons, safetyOf } from "../rules/course/safety";
import { dayNumber } from "../rules/course/schedule";
import { coreSum } from "../rules/check/core";
import { kstDate } from "../rules/date";
import { type MockContext } from "./context";

export function createCheckInMock(ctx: MockContext) {
  const { store } = ctx;
  const records = () => store.get<CheckInRecord[]>("course.checkIns") ?? [];
  const alerts = () => store.get<CourseAlert[]>("course.alerts") ?? [];
  const mustCourse = () => {
    const c = store.get<Course>("course.current");
    if (!c) throw new ApiError("conflict", "복약 중일 때 남길 수 있어요");
    return c;
  };

  const save = (course: Course, kind: CheckInRecord["kind"], day: number, raw: CheckInAnswers, stage?: CheckInRecord["stage"]): CheckInResult => {
    const today = kstDate(ctx.now());
    const facts = factsFor(course, kind, today, stage, kind === "check-in" ? day : undefined);
    const answers = cleanAnswers(facts, raw);
    const missing = firstMissing(facts, answers);
    if (missing) throw new ApiError("invalid-input", "답하지 않은 문항이 있어요");
    const before = records();
    const core = scoreCore(answers);
    const ref = referenceFor(kind, course.baseline, before);
    const reasons = alertReasons({ kind, answers, core, ref, base: course.baseline?.core ?? ref });
    const safety = kind === "check-in" ? safetyOf(answers) : null;
    const at = ctx.now().toISOString();
    const record: CheckInRecord = { id: ctx.newId("ck"), kind, day, ...(stage ? { stage } : {}), at, answers, core, sum: coreSum(core), safety, reasons };
    store.set("course.checkIns", [...before, record]);
    let alert: CourseAlert | null = null;
    if (reasons.length) {
      alert = { id: ctx.newId("al"), recordId: record.id, kind, day, ...(stage ? { stage } : {}), safety, reasons, at, status: "연락 필요" };
      store.set("course.alerts", [...alerts(), alert]);
    }
    return { record, alert };
  };

  const api: Pick<CourseApi, "checkIns" | "submitCheckIn" | "submitCondition" | "alerts"> = {
    checkIns: async () => records(),
    alerts: async () => alerts(),
    submitCheckIn: async (day, answers) => {
      const course = mustCourse();
      const check = course.checks.find((c) => c.day === day);
      if (!check) throw new ApiError("conflict", "그날 점검은 없어요");
      if (records().some((r) => r.kind === "check-in" && r.day === day)) throw new ApiError("conflict", "이미 답한 점검이에요");
      if (openCheckIn(course, records(), kstDate(ctx.now()))?.day !== day) throw new ApiError("conflict", "지금은 이 점검에 답할 수 없어요 · 점검은 그날부터 다음 점검 날 전까지 열려요");
      return save(course, "check-in", day, answers, check.stage);
    },
    submitCondition: async (answers) => {
      const course = mustCourse();
      return save(course, "condition", dayNumber(course.startDate, kstDate(ctx.now())), answers);
    },
  };

  return { api };
}
