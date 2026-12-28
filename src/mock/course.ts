// 가짜 구현 — 복약 중 영역 + 시연 페이지의 '수령 완료'. 전달 때 src/mock과 함께 지운다.
// 규칙 원천: consult-app/src/domain/course.ts (newCourse · courseRows · SLOT_W)를 새 기준으로 고침. 점검 일정은 src/rules/course/schedule.ts.
// 저장 키: course.current (복약 문서 하나) · booking.list (수령 때 그때까지의 진행 중 예약을 모두 '완료'로).
//   course.info (복약 문서에 더하는 것 — 불편 · 처방 · 한약사 · 지점 …) · course.answers (점검 · 지금 컨디션 기록. 넣는 곳은 answer.ts)
// 새로 수령하면 앞 복약의 답(course.answers)을 비운다 — 기록은 복약 문서마다 새로 시작한다. 질문(course.questions)은 다른 사람의 복약일 때만 비운다
import type { AlarmSettings, Booking, CheckAnswers, Course, CourseAnswer, CourseApi, CourseDocument, CourseDose, Dosing, DoseTiming, IntakeRecord, Prescription, Question, Stage6CourseInfo } from "../api/types";
import { isOpenBooking } from "../rules/booking";
import { ageOf } from "../rules/check/basic";
import { checkDate, checkSchedule } from "../rules/course/schedule";
import { kstDate } from "../rules/date";
import { keepManual } from "../rules/stage6/alarm";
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
  /** 상담에서 한약사가 정한 복용법 */
  dosing: Dosing;
}
const TANG = { amount: "1팩 (100ml)", how: "가볍게 데워서" };
const at = (...xs: [CourseDose["slot"], DoseTiming][]): Dosing["slots"] => xs.map(([slot, timing]) => ({ slot, timing }));
export const DEMO_PICKUP_PRESETS: PickupPreset[] = [
  { id: "tang-2", label: "탕약 · 아침 저녁 1봉", form: "탕", doses: [{ slot: "아침", what: "탕약 1봉" }, { slot: "저녁", what: "탕약 1봉" }], dosing: { slots: at(["아침", "식전 30분"], ["저녁", "식후 30분"]), ...TANG } },
  { id: "tang-3", label: "탕약 · 아침 점심 저녁 1봉", form: "탕", doses: [{ slot: "아침", what: "탕약 1봉" }, { slot: "점심", what: "탕약 1봉" }, { slot: "저녁", what: "탕약 1봉" }], dosing: { slots: at(["아침", "식후 30분"], ["점심", "식후 30분"], ["저녁", "식후 30분"]), ...TANG } },
  {
    id: "tang-4",
    label: "탕약 · 아침 점심 저녁 자기 전 1봉",
    form: "탕",
    doses: [{ slot: "아침", what: "탕약 1봉" }, { slot: "점심", what: "탕약 1봉" }, { slot: "저녁", what: "탕약 1봉" }, { slot: "자기 전", what: "탕약 1봉" }],
    dosing: { slots: at(["아침", "식전 1시간"], ["점심", "식사 직전"], ["저녁", "식간 (식후 2시간)"], ["자기 전", "자기 전 30분"]), ...TANG },
  },
  { id: "jung-2", label: "정 · 아침 저녁 1포", form: "정", doses: [{ slot: "아침", what: "정 1포" }, { slot: "저녁", what: "정 1포" }], dosing: { slots: at(["아침", "식후 30분"], ["저녁", "식후 30분"]), amount: "1포", how: "미지근한 물과 함께" } },
  {
    id: "tang-jung",
    label: "탕약 아침 저녁 + 정 자기 전",
    form: "탕",
    doses: [{ slot: "아침", what: "탕약 1봉" }, { slot: "저녁", what: "탕약 1봉" }, { slot: "자기 전", what: "정 1포" }],
    dosing: { slots: at(["아침", "빈속 (기상 직후)"], ["저녁", "식후 1시간"], ["자기 전", "자기 전 30분"]), ...TANG },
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
  /** 아이 계정의 약이면 아이 이름 (복약 문서 이름이 되고 홈 인사에 보인다) */
  forChild?: string;
  /** 한약사가 복용법을 아직 정하지 않은 약 */
  noDosing?: boolean;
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
  /** 상담에서 정한 것을 흉내 낸다: 불편 · 처방 · 한약사 · 첫 상담 날 · 나이 · 성별 · 지점 */
  const infoFor = (doc: Course, visits: string[], dosing: Dosing | null = null): Stage6CourseInfo => {
    const check = sentChecks().findLast((c) => (c.answers.target === "kid") === !!doc.forChild);
    return {
      ...DEMO_INFO,
      prescription: { form: doc.form as Prescription["form"], date: doc.startDate, herbs: DEMO_HERBS },
      dosing,
      // 상담은 약을 받은 날보다 늦을 수 없다 (시연에서는 예약 날 전에도 수령을 누를 수 있다)
      firstVisit: [...visits, doc.startDate].sort()[0],
      age: (check && ageOf(check.answers.birth, doc.startDate)) ?? (doc.forChild ? DEMO_AGE.child : DEMO_AGE.adult),
      sex: check?.answers.sex ?? null,
    };
  };

  /** 지금 복약 문서. course.info가 없는 것 = #145 전에 저장해 둔 시연 자료 → 그 자리에서 채운다 */
  const document = (): CourseDocument | null => {
    const doc = store.get<Course>("course.current");
    return doc ? { ...doc, ...infoFor(doc, []), ...store.get<Stage6CourseInfo>("course.info") } : null;
  };

  const course: Pick<CourseApi, "info"> = {
    info: async () => {
      const course = document();
      if (!course) return null;
      return {
        course,
        answers: store.get<CourseAnswer[]>("course.answers") ?? [],
        questions: (store.get<Question[]>("course.questions") ?? []).slice().reverse(),
        alarm: store.get<AlarmSettings>("course.alarm") ?? null,
        intake: store.get<IntakeRecord[]>("course.intake") ?? [],
      };
    },
  };

  const demo: CourseDemo = {
    today: () => kstDate(ctx.now()),
    completePickup: ({ preset, days, receivedOn, forChild, noDosing }) => {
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
      };
      const before = store.get<Course>("course.current");
      store.set("course.current", doc);
      // 앞 복약의 답은 새 복약으로 넘기지 않는다 (새 복약의 1일째에 앞 점검이 '답함'으로 보이지 않게)
      store.set("course.answers", null);
      store.set("course.intake", null);
      // 다른 사람의 복약이면 앞 사람의 질문도 비운다. 같은 사람의 다음 복약이면 남긴다
      const otherPerson = !!before && (before.name !== doc.name || !!before.forChild !== !!doc.forChild);
      if (otherPerson) store.set("course.questions", null);
      // 알림 설정도 같은 사람의 다음 약이면 이어진다 — 없어진 때의 직접 바꾼 시각만 버린다. 다른 사람의 약이면 처음부터(꺼짐)
      const alarm = store.get<AlarmSettings>("course.alarm");
      if (alarm) store.set("course.alarm", otherPerson ? null : { ...alarm, manual: keepManual(noDosing ? null : p.dosing, alarm.manual) });
      // 약을 받았으면 그 상담은 끝났다 — 수령 때 있던 진행 중 예약을 모두 '완료'로 (예약 날짜가 수령일 뒤여도 이 수령으로 이어진 상담이다).
      // 수령 뒤에 들어온 네이버 예약만 진짜 다음 상담으로 남는다
      // 약국에 들어온 예약 중 연결한 사람의 것만 (가짜 서버는 여러 사람의 예약을 한 목록에 둔다 — booking.ts ownedBy)
      const bookings = store.get<Booking[]>("booking.list") ?? [];
      const mine = (b: Booking) => !who?.linked || ownedBy(b, who.phone ?? "");
      store.set("booking.list", bookings.map((b) => (isOpenBooking(b) && mine(b) ? { ...b, status: "완료" as const } : b)));
      const visits = bookings.filter((b) => b.status !== "취소" && mine(b) && (b.target === "아이" ? b.name === child : !child && b.target === "본인")).map((b) => b.date);
      store.set("course.info", infoFor(doc, visits, noDosing ? null : p.dosing));
      ctx.notify();
      return `${receivedOn} 수령 · ${p.label} · ${days}일치${noDosing ? " · 복용법 없음" : ""}`;
    },
  };

  return { api: { course }, document, demo };
}
