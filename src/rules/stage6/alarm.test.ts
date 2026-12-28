// 복용 시간 알림 규칙 — 시점 10가지 · 자정을 넘는 시각 · 직접 바꾼 시각. 기대 시각은 원문 v13.69R의 셈(minOf)
import type { AlarmSettings, DoseSlot, DoseTiming, Dosing } from "../../api/stage6";
import { alarmRows, alarmSummary, DEFAULT_ALARM, guardianErrors, intakeCount, kakaoMessage, kakaoSender, keepManual, mealBasis, mealsFor, shiftTime, stepAlarm } from "./alarm";

const dosing = (...slots: [DoseSlot, DoseTiming][]): Dosing => ({ slots: slots.map(([slot, timing]) => ({ slot, timing })), amount: "1팩", how: "데워서" });
const two = dosing(["아침", "식전 30분"], ["저녁", "식후 30분"]);
const with_ = (p: Partial<AlarmSettings>): AlarmSettings => ({ ...DEFAULT_ALARM, ...p });
const times = (d: Dosing, a = DEFAULT_ALARM) => alarmRows(d, a).map((r) => r.time);

it.each<[DoseTiming, string]>([
  ["식전 1시간", "07:00"],
  ["식전 30분", "07:30"],
  ["식사 직전", "07:55"],
  ["빈속 (기상 직후)", "07:00"],
  ["식후 바로", "08:00"],
  ["식후 30분", "08:30"],
  ["식후 1시간", "09:00"],
  ["식간 (식후 2시간)", "10:00"],
  ["자기 전 30분", "22:30"],
  ["시간 상관없음", "08:00"],
])("아침 %s → %s", (timing, time) => expect(times(dosing(["아침", timing]))).toEqual([time]));

it("자기 전 약은 무엇으로 정했든 잠자리 30분 전", () => {
  expect(times(dosing(["자기 전", "자기 전 30분"], ))).toEqual(["22:30"]);
  expect(times(dosing(["자기 전", "시간 상관없음"]))).toEqual(["22:30"]);
});

it("자정을 넘으면 다음 날 · 앞 날 시각", () => {
  const meals = { ...DEFAULT_ALARM.meals, dinner: "22:30", bed: "00:10" };
  expect(times(dosing(["저녁", "식간 (식후 2시간)"], ["자기 전", "자기 전 30분"]), with_({ meals }))).toEqual(["00:30", "23:40"]);
  expect([shiftTime("23:55", 10), shiftTime("00:00", -10)]).toEqual(["00:05", "23:50"]);
});

it("직접 바꾼 때는 식사 시각이 바뀌어도 그대로, 나머지만 움직인다. 정한 때로 돌아오면 직접 바꾼 것이 아니다", () => {
  const manual = stepAlarm(two, with_({ manual: stepAlarm(two, DEFAULT_ALARM, "아침", 10) }), "아침", 10);
  expect(manual).toEqual({ 아침: "07:50" });
  expect(alarmRows(two, with_({ manual }))).toMatchObject([{ time: "07:50", fixed: "07:30", moved: true }, { time: "19:30", moved: false }]);
  const meals = { ...DEFAULT_ALARM.meals, breakfast: "09:00", dinner: "18:00" };
  expect(times(two, with_({ manual, meals }))).toEqual(["07:50", "18:30"]);
  expect(stepAlarm(two, with_({ manual: { 아침: "07:40" } }), "아침", -10)).toEqual({});
});

it("새 약에서 없어진 때의 직접 바꾼 시각은 버린다", () => {
  expect(keepManual(two, { 아침: "07:50", 점심: "13:00" })).toEqual({ 아침: "07:50" });
  expect(stepAlarm(two, with_({ manual: { 점심: "13:00" } }), "저녁", 10)).toEqual({ 저녁: "19:40" });
  expect(keepManual(null, { 아침: "07:50" })).toEqual({});
});

it("식사 · 잠 시각은 이 약에 필요한 것만 묻는다", () => {
  expect(mealsFor(two)).toEqual(["breakfast", "dinner"]);
  expect(mealsFor(dosing(["아침", "빈속 (기상 직후)"], ["저녁", "자기 전 30분"]))).toEqual(["wake", "bed"]);
  expect(mealBasis(two, DEFAULT_ALARM.meals)).toBe("식사 08:00 · 19:00 기준");
  expect(mealBasis(dosing(["아침", "빈속 (기상 직후)"]), DEFAULT_ALARM.meals)).toBe("일어나는 때 07:00 기준");
});

it("내 정보 줄 · 횟수", () => {
  expect(alarmSummary(two, DEFAULT_ALARM)).toBe("꺼짐");
  expect(alarmSummary(two, with_({ on: true }))).toBe("카카오톡 · 아침 07:30 · 저녁 19:30");
  expect(alarmSummary(null, with_({ on: true }))).toBe("꺼짐");
  expect(intakeCount([{ day: 1, slot: "아침", result: "taken" }, { day: 1, slot: "저녁", result: "no-answer" }])).toEqual({ total: 2, taken: 1, missed: 1 });
});

it("보호자 등록: 세 칸과 동의가 모두 있어야 하고, 잘못된 번호는 까닭이 다르다", () => {
  const ok = { name: "김하나", relation: "딸", phone: "01012345678", agree: true };
  expect(guardianErrors(ok)).toEqual({});
  expect(Object.keys(guardianErrors({ name: " ", relation: "", phone: "", agree: false }))).toEqual(["name", "relation", "phone", "agree"]);
  expect(guardianErrors({ ...ok, phone: "0212345678" }).phone).toMatch(/확인해 주세요/);
  expect(guardianErrors({ ...ok, phone: "" }, true)).toEqual({});
});

it("알림톡 글은 받는 사람에 따라 다르다", () => {
  const sender = kakaoSender({ name: "현대백화점 판교점 지하 1층", branch: "판교점" });
  expect(sender).toBe("오너브 현대백화점 판교점");
  const row = { label: "아침", time: "07:30" };
  expect(kakaoMessage({ name: "최○○", guardian: null, row, sender })[0]).toBe("최○○님, 신청하신 복용 시간 알림이에요.");
  expect(kakaoMessage({ name: "최○○", guardian: { name: "김○○" }, row, sender })[0]).toBe("김○○님, 보호자로 신청하신 가족분의 복용 시간 알림이에요.");
});
