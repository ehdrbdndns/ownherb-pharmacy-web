// 가짜 구현 — 경과 리포트 발송 · 시연 페이지 '연락 완료' (티켓 #115). 전달 때 src/mock과 함께 지운다.
// 서버 흉내: 다 드신 뒤 점검에 답한 뒤 reportGate가 ready가 되는 순간(점검 보낼 때 · 연락 완료 때) 한 번 보내고 알림 카드를 남긴다.
// 저장 키: course.reportSentAt (보낸 때 ISO). 경보는 course.alerts (#114) — 연락 완료가 status · contactedAt을 바꾼다.
import type { CheckInRecord, Course, CourseAlert, CourseApi } from "../api/types";
import { openAlerts, reportGate } from "../rules/course/checkin";
import { buildReport } from "../rules/course/report";
import type { MockContext } from "./context";

export interface ReportDemo {
  /** 시연 페이지 '연락 완료': 연락 필요 경보를 모두 연락 완료로. 화면에 보일 결과 글을 돌려준다 */
  contactAlerts(): string;
}

export function createReportMock(ctx: MockContext, submitCheckIn: CourseApi["submitCheckIn"]) {
  const { store } = ctx;
  const records = () => store.get<CheckInRecord[]>("course.checkIns") ?? [];
  const alerts = () => store.get<CourseAlert[]>("course.alerts") ?? [];

  /** 보낼 수 있게 됐고 아직 안 보냈으면 보낸다. 보냈으면 true */
  const sendIfReady = () => {
    if (store.get<string>("course.reportSentAt")) return false;
    if (reportGate(records(), alerts()).state !== "ready") return false;
    store.set("course.reportSentAt", ctx.now().toISOString());
    ctx.addNotice({ tone: "ok", title: "경과 리포트가 왔어요", body: "내 경과에서 복용 전후를 비교해 볼 수 있어요." });
    return true;
  };

  const api: Pick<CourseApi, "report" | "submitCheckIn"> = {
    submitCheckIn: async (day, answers) => {
      const r = await submitCheckIn(day, answers);
      sendIfReady();
      return r;
    },
    report: async () => {
      const course = store.get<Course>("course.current");
      const sentAt = store.get<string>("course.reportSentAt");
      if (!course || !sentAt || reportGate(records(), alerts()).state !== "ready") return null;
      return buildReport(course, records(), sentAt);
    },
  };

  const demo: ReportDemo = {
    contactAlerts: () => {
      const open = openAlerts(alerts());
      if (!open.length) return "연락할 경보가 없어요";
      const at = ctx.now().toISOString();
      const ids = new Set(open.map((a) => a.id));
      store.set("course.alerts", alerts().map((a) => (ids.has(a.id) ? { ...a, status: "연락 완료" as const, contactedAt: at } : a)));
      const sent = sendIfReady();
      ctx.notify();
      return `경보 ${open.length}건 연락 완료${sent ? " · 경과 리포트를 보냈어요" : ""}`;
    },
  };

  return { api, demo };
}
