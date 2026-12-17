// 가짜 구현 — 복약 중 영역 + 시연 페이지의 '수령 완료'. 전달 때 src/mock과 함께 지운다.
// 규칙 원천: consult-app/src/domain/course.ts (newCourse · courseRows · SLOT_W)를 새 기준으로 고침. 점검 일정은 src/rules/course/schedule.ts.
// 저장 키: course.current (복약 문서 하나) · booking.list (수령 때 그때까지의 진행 중 예약을 모두 '완료'로).
// 새로 수령하면 앞 복약의 점검 기록 · 경보 · 리포트 발송 · 보류(course.checkIns · course.alerts · course.reportSentAt · course.hold)를 비운다 — 기록은 복약 문서마다 새로 시작한다. 복용 전 기준은 보낸 상담 전 체크(check.sent, #109) 가운데 가장 최근 것에서 (#114)
import type { Booking, CheckAnswers, Course, CourseApi, CourseBaseline, CourseDose } from "../api/types";
import { isOpenBooking } from "../rules/booking";
import { baselineOf } from "../rules/check/core";
import { checkDate, checkSchedule } from "../rules/course/schedule";
import { kstDate } from "../rules/date";
import { ownedBy } from "./booking";
import { type MockContext } from "./context";

/** 때마다의 시각 (옛 SLT_W: 아침 08:00 · 점심 12:30 · 저녁 18:30 · 자기 전 22:00) */
const SLOT_TIME: Record<CourseDose["slot"], string> = { 아침: "08:00", 점심: "12:30", 저녁: "18:30", "자기 전": "22:00" };

/** 시연용 '예시 드릴 것' — 한약사가 상담에서 정한 드릴 것을 흉내 낸다 (처방 이름은 담지 않는다) */
export interface PickupPreset {
  id: string;
  label: string;
  form: string;
  doses: { slot: CourseDose["slot"]; what: string }[];
}
export const DEMO_PICKUP_PRESETS: PickupPreset[] = [
  { id: "tang-2", label: "탕약 · 아침 저녁 1봉", form: "탕", doses: [{ slot: "아침", what: "탕약 1봉" }, { slot: "저녁", what: "탕약 1봉" }] },
  { id: "tang-3", label: "탕약 · 아침 점심 저녁 1봉", form: "탕", doses: [{ slot: "아침", what: "탕약 1봉" }, { slot: "점심", what: "탕약 1봉" }, { slot: "저녁", what: "탕약 1봉" }] },
  { id: "jung-2", label: "정 · 아침 저녁 1포", form: "정", doses: [{ slot: "아침", what: "정 1포" }, { slot: "저녁", what: "정 1포" }] },
  {
    id: "tang-jung",
    label: "탕약 아침 저녁 + 정 자기 전",
    form: "탕",
    doses: [{ slot: "아침", what: "탕약 1봉" }, { slot: "저녁", what: "탕약 1봉" }, { slot: "자기 전", what: "정 1포" }],
  },
];

/** 이름을 알 수 없을 때(앱 연결 전) 시연에서 쓰는 이름 */
const DEMO_NAME = "김지수";

export interface PickupInput {
  /** DEMO_PICKUP_PRESETS의 id */
  preset: string;
  /** 복용 일수 */
  days: number;
  /** 수령일 'YYYY-MM-DD' = 1일째 (오늘 또는 지난 날) */
  receivedOn: string;
  /** 아이 계정의 약이면 아이 이름 (복약 문서 이름이 되고 홈에 자녀 띠가 뜬다) */
  forChild?: string;
}

export interface CourseDemo {
  /** 시연 페이지 '수령 완료': 약을 받은 것으로 하고 복약 문서를 만든다. 화면에 보일 결과 글을 돌려준다 */
  completePickup(input: PickupInput): string;
  /** 시계가 가리키는 오늘 'YYYY-MM-DD' (수령일 고르기의 기본값 · 상한) */
  today(): string;
}

export function createCourseMock(ctx: MockContext) {
  const { store } = ctx;

  /** 가장 최근에 보낸 상담 전 체크 답 → 복용 전 기준 (없으면 null) */
  const latestBaseline = (): CourseBaseline | null => {
    const sent = Object.values(store.get<Record<string, { answers: CheckAnswers; sentAt: string }>>("check.sent") ?? {});
    const last = sent.sort((a, b) => a.sentAt.localeCompare(b.sentAt)).pop();
    return last ? baselineOf(last.answers, kstDate(last.sentAt)) : null;
  };

  // 이어서 받기 광고 수신 · 보류 안내는 src/mock/continue.ts (index.ts가 합친다)
  const course: Pick<CourseApi, "current"> = {
    current: async () => store.get<Course>("course.current") ?? null,
  };

  const demo: CourseDemo = {
    today: () => kstDate(ctx.now()),
    completePickup: ({ preset, days, receivedOn, forChild }) => {
      const p = DEMO_PICKUP_PRESETS.find((x) => x.id === preset);
      if (!p) return "예시 드릴 것을 골라 주세요";
      if (!Number.isInteger(days) || days < 1) return "복용 일수는 1일 이상으로 넣어 주세요";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedOn)) return "수령일을 골라 주세요";
      if (receivedOn > kstDate(ctx.now())) return "수령일이 오늘보다 뒤예요";
      const who = store.get<{ linked: boolean; name?: string; phone?: string }>("link.status");
      const child = forChild?.trim();
      const doc: Course = {
        id: ctx.newId("c"),
        name: child || (who?.linked && who.name ? who.name : DEMO_NAME),
        ...(child ? { forChild: true } : {}),
        form: p.form,
        days,
        startDate: receivedOn,
        timing: "식후 30분",
        doses: p.doses.map((d) => ({ slot: d.slot, time: SLOT_TIME[d.slot], what: d.what })),
        checks: checkSchedule(days).map((c) => ({ ...c, date: checkDate(receivedOn, c.day) })),
        baseline: latestBaseline(),
      };
      store.set("course.current", doc);
      // 앞 복약의 점검 · 경보 · 리포트 · 보류는 새 복약으로 넘기지 않는다 (새 복약의 1일째에 앞 점검이 '답함'으로 보이지 않게)
      for (const key of ["course.checkIns", "course.alerts", "course.reportSentAt", "course.hold"]) store.set(key, null);
      // 약을 받았으면 그 상담은 끝났다 — 수령 때 있던 진행 중 예약을 모두 '완료'로 (예약 날짜가 수령일 뒤여도 이 수령으로 이어진 상담이다).
      // 수령 뒤에 들어온 네이버 예약만 진짜 다음 상담으로 남는다
      // 약국에 들어온 예약 중 연결한 사람의 것만 (가짜 서버는 여러 사람의 예약을 한 목록에 둔다 — booking.ts ownedBy)
      const bookings = store.get<Booking[]>("booking.list") ?? [];
      const mine = (b: Booking) => !who?.linked || ownedBy(b, who.phone ?? "");
      store.set("booking.list", bookings.map((b) => (isOpenBooking(b) && mine(b) ? { ...b, status: "완료" as const } : b)));
      ctx.notify();
      return `${receivedOn} 수령 · ${p.label} · ${days}일치`;
    },
  };

  return { api: { course }, demo };
}
