// 가짜 구현 — 복약 중 영역 + 시연 페이지의 '수령 완료'. 전달 때 src/mock과 함께 지운다.
// 규칙 원천: consult-app/src/domain/course.ts (newCourse · courseRows · SLOT_W)를 새 기준으로 고침. 점검 일정은 src/rules/course/schedule.ts.
// 저장 키: course.current (복약 문서 하나) · booking.list (수령 때 그때까지의 진행 중 예약을 모두 '완료'로).
//   course.info (복약 문서에 더하는 것 — 불편 · 처방 · 한약사 · 지점 …) · course.answers (새 점검 · 지금 컨디션 기록. 넣는 함수는 #146)
// 새로 수령하면 앞 복약의 점검 기록 · 경보 · 리포트 발송 · 보류(course.checkIns · course.alerts · course.reportSentAt · course.hold)를 비운다 — 기록은 복약 문서마다 새로 시작한다. 복용 전 기준은 보낸 상담 전 체크(check.sent, #109) 가운데 가장 최근 것에서 (#114)
import type { Booking, CheckAnswers, Course, CourseAnswer, CourseApi, CourseBaseline, CourseDose, Prescription, Question, Stage6CourseInfo } from "../api/types";
import { isOpenBooking } from "../rules/booking";
import { ageOf } from "../rules/check/basic";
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
  form: Prescription["form"];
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

/** 예시 리포트 불편 · 약재 · 지점 — 원문 v13.37R의 시연 손님과 같은 값. 처방 이름은 담지 않는다. 전화번호는 가짜(지역 번호 뒤 0) */
const DEMO_INFO: Pick<Stage6CourseInfo, "discomforts" | "pharmacist" | "store"> = {
  discomforts: [
    { name: "아침 얼굴 붓기", pre: 9, consult: 9, bodyId: "0.7.0" },
    { name: "식후 더부룩", pre: null, consult: 3, bodyId: "2.3.0" },
  ],
  pharmacist: "박○○",
  store: { name: "현대백화점 판교점 지하 1층", branch: "판교점", hours: "10:30~20:00", tel: "0317000000" },
};
const DEMO_HERBS: Prescription["herbs"] = [{ name: "당귀", raised: true }, { name: "천궁" }, { name: "백작약" }, { name: "복령" }, { name: "백출" }, { name: "택사" }];
/** 상담 전 체크를 보내지 않아 나이를 모를 때 시연에서 쓰는 나이 */
const DEMO_AGE = { adult: 52, child: 9 };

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

  const sentChecks = () => Object.values(store.get<Record<string, { answers: CheckAnswers; sentAt: string }>>("check.sent") ?? {}).sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  /** 가장 최근에 보낸 상담 전 체크 답 → 복용 전 기준 (없으면 null) */
  const latestBaseline = (): CourseBaseline | null => {
    const last = sentChecks().pop();
    return last ? baselineOf(last.answers, kstDate(last.sentAt)) : null;
  };

  /** 상담에서 정한 것을 흉내 낸다: 불편 · 처방 · 한약사 · 첫 상담 날 · 나이 · 지점 */
  const infoFor = (doc: Course, visits: string[]): Stage6CourseInfo => {
    const check = sentChecks().findLast((c) => (c.answers.target === "kid") === !!doc.forChild);
    return {
      ...DEMO_INFO,
      prescription: { form: doc.form as Prescription["form"], date: doc.startDate, herbs: DEMO_HERBS },
      // 상담은 약을 받은 날보다 늦을 수 없다 (시연에서는 예약 날 전에도 수령을 누를 수 있다)
      firstVisit: [...visits, doc.startDate].sort()[0],
      age: (check && ageOf(check.answers.birth, doc.startDate)) ?? (doc.forChild ? DEMO_AGE.child : DEMO_AGE.adult),
    };
  };

  // 이어서 받기 광고 수신 · 보류 안내는 src/mock/continue.ts (index.ts가 합친다)
  const course: Pick<CourseApi, "current" | "info"> = {
    current: async () => store.get<Course>("course.current") ?? null,
    info: async () => {
      const doc = store.get<Course>("course.current");
      if (!doc) return null;
      return {
        // course.info가 없는 것 = #145 전에 저장해 둔 시연 자료 → 그 자리에서 채운다
        course: { ...doc, ...(store.get<Stage6CourseInfo>("course.info") ?? infoFor(doc, [])) },
        answers: store.get<CourseAnswer[]>("course.answers") ?? [],
        questions: (store.get<Question[]>("course.questions") ?? []).slice().reverse(),
      };
    },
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
      for (const key of ["course.checkIns", "course.alerts", "course.reportSentAt", "course.hold", "course.answers"]) store.set(key, null);
      // 약을 받았으면 그 상담은 끝났다 — 수령 때 있던 진행 중 예약을 모두 '완료'로 (예약 날짜가 수령일 뒤여도 이 수령으로 이어진 상담이다).
      // 수령 뒤에 들어온 네이버 예약만 진짜 다음 상담으로 남는다
      // 약국에 들어온 예약 중 연결한 사람의 것만 (가짜 서버는 여러 사람의 예약을 한 목록에 둔다 — booking.ts ownedBy)
      const bookings = store.get<Booking[]>("booking.list") ?? [];
      const mine = (b: Booking) => !who?.linked || ownedBy(b, who.phone ?? "");
      store.set("booking.list", bookings.map((b) => (isOpenBooking(b) && mine(b) ? { ...b, status: "완료" as const } : b)));
      const visits = bookings.filter((b) => b.status !== "취소" && mine(b) && (b.target === "아이" ? b.name === child : !child && b.target === "본인")).map((b) => b.date);
      store.set("course.info", infoFor(doc, visits));
      ctx.notify();
      return `${receivedOn} 수령 · ${p.label} · ${days}일치`;
    },
  };

  return { api: { course }, demo };
}
