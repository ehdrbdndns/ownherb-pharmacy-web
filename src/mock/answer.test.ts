// 6단계 '답 보내기' 서버 규칙 (티켓 #146) — 무엇을 받고 무엇을 막나 · 연락 필요 판정.
import type { CourseAnswer, Overall, SafetyKey } from "../api/types";
import { createMemoryMock } from ".";
import { newAnswers } from "../rules/check/order";
import { bookedMock } from "../test/onboard";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
type CheckIn = Extract<CourseAnswer, { kind: "check-in" }>;
const checkIn = (day: number, p: Partial<CheckIn> = {}): CheckIn => ({ kind: "check-in", day, scores: [6, 2], overall: "same", onTime: "mostly", safety: { new: false, dia: false, med: false }, ...p });

/** 14일치 → 점검 3 · 7 · 21일째. today = 오늘이 며칠째 */
function onDay(today: number, mock = createMemoryMock({ now: NOW })) {
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
  mock.demo.advanceDays(today - 1);
  return { ...mock, answers: async () => (await mock.api.course.info())!.answers };
}

describe("점검", () => {
  it("오늘 점검과 지난 점검을 받고, 보낸 순서대로 남는다", async () => {
    const { api, answers } = onDay(8);
    await api.course.answer(checkIn(7));
    await api.course.answer(checkIn(3));
    expect((await answers()).map((a) => a.kind === "check-in" && a.day)).toEqual([7, 3]);
  });

  it("이미 답한 점검 · 아직 오지 않은 점검은 conflict, 일정에 없는 날은 invalid-input — 아무것도 남지 않는다", async () => {
    const { api, answers } = onDay(6);
    await expect(api.course.answer(checkIn(7))).rejects.toMatchObject({ code: "conflict" });
    await expect(api.course.answer(checkIn(4))).rejects.toMatchObject({ code: "invalid-input" });
    expect(await answers()).toEqual([]);
    await api.course.answer(checkIn(3));
    await expect(api.course.answer(checkIn(3, { overall: "better" }))).rejects.toMatchObject({ code: "conflict" });
    expect(await answers()).toHaveLength(1);
  });

  it("똑같은 답을 다시 보내면 처음과 같은 결과를 주고 한 번만 남는다. 하나라도 다르면 conflict", async () => {
    const { api, answers } = onDay(7);
    const sent = checkIn(7, { safety: { new: false, dia: true, med: false }, missed: { day: 3, scores: [5, 5] } });
    expect(await api.course.answer(sent)).toEqual({ contact: true });
    // 키 순서는 상관없다
    expect(await api.course.answer({ ...sent, safety: { med: false, dia: true, new: false } })).toEqual({ contact: true });
    for (const p of [{ scores: [6, 3] }, { overall: "worse" }, { onTime: "often-off" }, { safety: { new: false, dia: false, med: false } }, { missed: { day: 3, scores: [5, 6] } }, { missed: undefined }] as Partial<CheckIn>[])
      await expect(api.course.answer({ ...sent, ...p })).rejects.toMatchObject({ code: "conflict" });
    expect(await answers()).toEqual([sent]);
  });

  it("바로 앞에 놓친 점검을 함께 채우면 그 점검도 답한 것이 된다. 놓치지 않은 날은 채울 수 없다", async () => {
    const { api } = onDay(7);
    await expect(api.course.answer(checkIn(7, { missed: { day: 21, scores: [5, 5] } }))).rejects.toMatchObject({ code: "conflict" });
    await expect(api.course.answer(checkIn(7, { missed: { day: 3, scores: [5] } }))).rejects.toMatchObject({ code: "invalid-input" });
    await api.course.answer(checkIn(7, { missed: { day: 3, scores: [5, 5] } }));
    await expect(api.course.answer(checkIn(3))).rejects.toMatchObject({ code: "conflict" });
  });

  it.each([
    ["점수가 모자람", { scores: [6] }],
    ["점수가 많음", { scores: [6, 2, 1] }],
    ["11점", { scores: [11, 2] }],
    ["소수", { scores: [6.5, 2] }],
    ["전반 답 없음", { overall: undefined as never }],
    ["정한 때 답 없음", { onTime: undefined as never }],
    ["정한 때 답이 셋에 없음", { onTime: "never" as never }],
    ["안전 확인 하나 빠짐", { safety: { new: false, dia: false } }],
  ] as [string, Partial<CheckIn>][])("덜 답했거나 범위 밖이면 invalid-input: %s", async (_, p) => {
    const { api, answers } = onDay(3);
    await expect(api.course.answer(checkIn(3, p))).rejects.toMatchObject({ code: "invalid-input" });
    expect(await answers()).toEqual([]);
  });

  it.each<[Overall, SafetyKey | null, boolean]>([
    ["better", null, false],
    ["same", null, false],
    ["worse", null, true],
    ["better", "new", true],
    ["better", "dia", true],
    ["better", "med", true],
  ])("연락 필요: 전반 답 %s · 안전 '예' %s → %s", async (overall, yes, contact) => {
    const { api } = onDay(3);
    expect(await api.course.answer(checkIn(3, { overall, safety: { new: false, dia: false, med: false, ...(yes && { [yes]: true }) } }))).toEqual({ contact });
  });

  it("임신 가능성을 물어야 하는 손님이면 그 답도 있어야 한다", async () => {
    const mock = bookedMock({ now: NOW });
    mock.store.set("check.sent", { b: { bookingId: "b", kind: "sent", sentAt: NOW.toISOString(), answers: { target: "self", birth: "19900501", sex: "여" } } });
    const { api } = onDay(3, mock);
    await expect(api.course.answer(checkIn(3))).rejects.toMatchObject({ code: "invalid-input" });
    expect(await api.course.answer(checkIn(3, { safety: { new: false, dia: false, med: false, pg: true } }))).toEqual({ contact: true });
  });
});

it("지금 컨디션은 언제든 여러 번. 점수가 모자라면 invalid-input", async () => {
  const { api, answers } = onDay(1);
  await api.course.answer({ kind: "condition", scores: [4, 1] });
  await api.course.answer({ kind: "condition", scores: [0, 10] });
  await expect(api.course.answer({ kind: "condition", scores: [4] })).rejects.toMatchObject({ code: "invalid-input" });
  expect((await answers()).map((a) => a.scores)).toEqual([[4, 1], [0, 10]]);
});

it("약을 받기 전에는 답을 받지 않는다", async () => {
  const { api } = createMemoryMock({ now: NOW });
  await expect(api.course.answer({ kind: "condition", scores: [4, 1] })).rejects.toMatchObject({ code: "conflict" });
});

// 사용자 결정(2026-12-23): 점검 알림만이 아니라 선택 동의를 모두 서버에 알린다. 약을 받기 전에 바꾼 것도 알린다
describe("설정 바꾸기 — 선택 동의", () => {
  const server = (mock: ReturnType<typeof createMemoryMock>) => mock.store.get("course.consents");
  const part = { ...newAnswers(), at: "basic" };

  it("체크를 보내기 전에는 휴대폰에만 둔다 — 체크와 함께 간다", async () => {
    const mock = bookedMock({ now: NOW });
    expect((await mock.api.link.updateOptional({ noti: true })).opt.noti).toBe(true);
    expect(server(mock) ?? null).toBeNull();
  });

  it("체크를 보낸 뒤 · 약을 받기 전에 바꾸면 서버도 안다", async () => {
    const mock = bookedMock({ now: NOW });
    await mock.api.check.sendPartial(part);
    await mock.api.link.updateOptional({ noti: true });
    await mock.api.link.updateOptional({ hq: true });
    expect(server(mock)).toEqual({ noti: true, hq: true });
  });

  it("서버가 받지 못하면 휴대폰에도 바꾸지 않는다", async () => {
    const mock = bookedMock({ now: NOW });
    await mock.api.check.sendPartial(part);
    vi.spyOn(mock.api.course, "changeSettings").mockRejectedValueOnce(new Error("끊김"));
    await expect(mock.api.link.updateOptional({ noti: true })).rejects.toThrow("끊김");
    expect((await mock.api.link.consent())?.opt.noti).toBe(false);
  });

  it("약을 받은 뒤에는 본사 제공 · 광고 · 카카오도 한 번에 간다. 필수는 보내지 않는다", async () => {
    const mock = onDay(1, bookedMock({ now: NOW }));
    const send = vi.spyOn(mock.api.course, "changeSettings");
    await mock.api.link.saveCourseConsents({ hq: false, mkt: true, kakao: true, pi: false }, "list");
    expect(send.mock.calls).toEqual([[{ consents: { hq: false, mkt: true, kakao: true } }]]);
    expect(server(mock)).toEqual({ hq: false, mkt: true, kakao: true });
    await mock.api.link.saveCourseConsents({ pi: false }, "list");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("체크를 보내지 않고 약을 받았으면 약을 받은 뒤 처음 열 때 한 번 간다. 실패하면 다음에 다시", async () => {
    const mock = bookedMock({ now: NOW, consent: false });
    await mock.api.link.saveConsent({ req: { age: true, basic: true, sens: true }, opt: { noti: true, track: false, hq: false, mkt: true, wear: false } });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const { course } = (await mock.api.course.info())!;
    const send = vi.spyOn(mock.api.course, "changeSettings").mockRejectedValueOnce(new Error("끊김"));
    expect((await mock.api.link.courseConsents(course)).consents.noti).toBe(true); // 화면은 열린다
    expect(server(mock) ?? null).toBeNull();
    await mock.api.link.courseConsents(course);
    await mock.api.link.courseConsents(course);
    expect(send).toHaveBeenCalledTimes(2);
    expect(server(mock)).toEqual({ noti: true, track: false, hq: false, mkt: true, wear: false });
  });

  it("체크와 함께 갔으면 다시 보내지 않는다", async () => {
    const mock = bookedMock({ now: NOW, consent: false });
    await mock.api.link.saveConsent({ req: { age: true, basic: true, sens: true }, opt: { noti: true, track: false, hq: false, mkt: false, wear: false } });
    await mock.api.check.sendPartial(part);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    await mock.api.link.courseConsents((await mock.api.course.info())!.course);
    expect(server(mock) ?? null).toBeNull();
  });

  it("연결 전이면 not-linked", async () => {
    await expect(createMemoryMock({ now: NOW }).api.course.changeSettings({ consents: { noti: true } })).rejects.toMatchObject({ code: "not-linked" });
  });
});
