// 6단계 고정 자료 (티켓 #138) — 원문 v13.37R 시연 손님과 같은 값. 모양은 src/api/stage6.ts(설계서 #137).
// 다섯 화면이 같이 쓴다. 화면 안에서는 가져오지 않고(손님 화면 코드는 src/demo를 못 쓴다) 모음 파일(screens/*.tsx)과 테스트가 넣어 준다.
// 처방 이름은 원문 시연 자료에 있지만 고객에게 가는 자료에는 담지 않는다 → 여기에도 없다.
import type { CourseAnswer, Dosing, Overall, Prescription, ReportDiscomfort, Stage6CourseInfo } from "../../api/stage6";
import type { QuestionCategory } from "../../api/types";

export interface Stage6Fixture extends Stage6CourseInfo {
  /** 지금 = 한국 시각 2026-09-24 14:32 */
  now: string;
  customer: { name: string; phoneLast4: string };
  /** 수령일 = 1일째 */
  startDate: string;
  supplyDays: number;
  /** 오늘이 몇 일째 */
  today: number;
  /** 서버 일정 그대로: 3 · 7 · 다 드신 뒤 7일(= 21일째) */
  checkDays: number[];
  /** 보낸 순서 */
  answers: CourseAnswer[];
  /**
   * 답마다 붙는 한마디 (점검 날 → 글). 원문 화면에 보이지만 설계서의 답 모양(CourseAnswer)에는 자리가 없다 — 모양 견주기에만 쓴다.
   * 실제 자료에는 없으니 화면은 한마디가 없어도 되게 만든다
   */
  notes: Record<number, string>;
  booking: { date: string; time: string; kind: "첫 상담" | "재방문" } | null;
  questions: { id: string; category: QuestionCategory; text: string; answer?: { by: string; at: string; text: string } }[];
  /** 받은 동의: 필수 둘 · 점검 알림 */
  consents: { pi: boolean; health: boolean; alerts: boolean };
}

const face: ReportDiscomfort = { name: "아침 얼굴 붓기", pre: 9, consult: 9, bodyId: "0.7.0" };
const belly: ReportDiscomfort = { name: "식후 더부룩", pre: null, consult: 3, bodyId: "2.3.0" };
/** 시험용으로 넣은 셋째 · 넷째 (원문에 없음). 셋째의 상담 전 9는 원문 시연 자료의 체크 값이 붙은 것 — 잰 화면과 같게 */
const legs: ReportDiscomfort = { name: "저녁 다리 붓기", pre: 9, consult: 8, bodyId: "5.0.0" };
const sleep: ReportDiscomfort = { name: "잠들기 어려움", pre: null, consult: 5, bodyId: null };

const prescription: Prescription = {
  form: "탕",
  date: "2026-08-27",
  herbs: [{ name: "당귀", raised: true }, { name: "천궁" }, { name: "백작약" }, { name: "복령" }, { name: "백출" }, { name: "택사" }],
};

/** 복용법: 원문 시연 손님(하루 두 번)과 하루 한 번 · 세 번 · 네 번 · 탕이 아닌 약 */
const TANG = { amount: "1팩 (100ml)", how: "가볍게 데워서" };
const three: Dosing["slots"] = [{ slot: "아침", timing: "식후 30분" }, { slot: "점심", timing: "식후 30분" }, { slot: "저녁", timing: "식후 30분" }];
export const dosings = {
  two: { slots: [{ slot: "아침", timing: "식전 30분" }, { slot: "저녁", timing: "식후 30분" }], ...TANG },
  one: { slots: [{ slot: "아침", timing: "빈속 (기상 직후)" }], amount: "1팩 (100ml)", how: "실온 그대로" },
  three: { slots: three, ...TANG },
  four: { slots: [{ slot: "아침", timing: "식전 1시간" }, { slot: "점심", timing: "식사 직전" }, { slot: "저녁", timing: "식간 (식후 2시간)" }, { slot: "자기 전", timing: "자기 전 30분" }], ...TANG },
  hwan: { slots: three, amount: "1포", how: "미지근한 물과 함께" },
} satisfies Record<string, Dosing>;

/** 원문이 지어낸 점검 점수: 상담 날 − (몇 번째 + 1), 0보다 작으면 0 */
const answersFor = (discomforts: ReportDiscomfort[], checks: [day: number, overall: Overall][]): CourseAnswer[] =>
  checks.map(([day, overall], i) => ({ kind: "check-in", day, scores: discomforts.map((d) => Math.max(0, d.consult - (i + 1))), overall, onTime: "mostly", safety: { new: false, dia: false, med: false } }));

const ALL: [number, Overall][] = [
  [3, "same"],
  [7, "better"],
  [21, "better"],
];

/** 원문 첫 모습: 14일치를 다 드시고 15일 지남 · 점검 셋 답함 · 불편 둘 · 오늘 15:00 재방문 */
export const demoCustomer: Stage6Fixture = {
  now: "2026-09-24T14:32:00+09:00",
  customer: { name: "최○○", phoneLast4: "3333" },
  age: 52,
  sex: "여",
  store: { name: "현대백화점 판교점 지하 1층", branch: "판교점", hours: "10:30~20:00", tel: "0317000000" },
  pharmacist: "박○○",
  firstVisit: "2026-08-27",
  startDate: "2026-08-27",
  supplyDays: 14,
  today: 29,
  checkDays: [3, 7, 21],
  discomforts: [face, belly],
  prescription,
  dosing: dosings.two,
  answers: answersFor([face, belly], ALL),
  notes: { 3: "아직 잘 모르겠어요", 7: "잠이 조금 얕아졌어요", 21: "생리통은 확실히 덜해요" },
  booking: { date: "2026-09-24", time: "15:00", kind: "재방문" },
  questions: [
    {
      id: "Q01",
      category: "life",
      text: "커피 마셔도 되나요?",
      answer: { by: "박○○ 한약사", at: "9/20 16:12", text: "커피는 하루 한 잔, 오후 2시 전까지를 권해요. 복용 직후 1시간은 피해 주세요." },
    },
  ],
  consents: { pi: true, health: true, alerts: true },
};

const withDiscomforts = (discomforts: ReportDiscomfort[]): Stage6Fixture => ({ ...demoCustomer, discomforts, answers: answersFor(discomforts, ALL) });
const firstOnly = answersFor([face, belly], ALL.slice(0, 1));

/** 상태만 다른 같은 손님. 열쇠 = 원문을 잰 상태 이름의 뒷부분 */
export const variants = {
  /** 불편 하나 9 → 8 */
  one: withDiscomforts([{ ...face, consult: 8 }]),
  /** 불편 셋 · 넷 (그림 자리 없는 불편 포함) */
  three: withDiscomforts([face, belly, legs]),
  four: withDiscomforts([face, belly, legs, sleep]),
  /** 둘 다 상담 전 점수가 있음 */
  twoPre: withDiscomforts([{ ...face, consult: 8 }, { ...belly, pre: 4 }]),
  /** 복용 5일째: 3일째 답함, 7일째가 다음 */
  taking: { ...demoCustomer, today: 5, answers: firstOnly },
  /** 오늘(7일째)이 점검 날 */
  checkToday: { ...demoCustomer, today: 7, answers: firstOnly },
  /** 9일째: 7일째를 놓침 */
  missed: { ...demoCustomer, today: 9, answers: firstOnly },
  /** 2일째: 아직 답 없음 */
  noAnswer: { ...demoCustomer, today: 2, answers: [] },
  /** 예약 없음 */
  noBooking: { ...demoCustomer, booking: null },
  /** 다 드신 다음 날 · 마지막 점검이 남음 */
  finishedCheckLeft: { ...demoCustomer, today: 15, answers: demoCustomer.answers.slice(0, 2) },
} satisfies Record<string, Stage6Fixture>;
