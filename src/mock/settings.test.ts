// 6단계 '설정 바꾸기' 서버 규칙 — 복용 시간 알림 · 복용 기록 (선택 동의는 answer.test.ts)
import type { AlarmGuardian } from "../api/types";
import { linkedMock } from "../test/onboard";
import { createMemoryMock } from ".";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const received = (p = {}) => {
  const mock = createMemoryMock({ now: NOW });
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14", ...p });
  return { ...mock, alarm: async () => (await mock.api.course.info())!.alarm };
};
const guardian: AlarmGuardian = { name: "김○○", relation: "딸", phone: "01000007710", agreedAt: "2026-12-14T05:00:00Z" };

describe("설정 바꾸기 — 복용 시간 알림", () => {
  it("바꾼 적이 없으면 없음, 보낸 것만 바뀐다", async () => {
    const { api, alarm } = received();
    expect(await alarm()).toBeNull();
    await api.course.changeSettings({ alarm: { on: true } });
    await api.course.changeSettings({ alarm: { manual: { 아침: "07:50" } } });
    expect(await alarm()).toMatchObject({ on: true, channel: "kakao", to: "self", manual: { 아침: "07:50" }, guardian: null });
  });

  it("복용법이 없으면 켤 수 없고, 약을 받기 전에는 바꿀 수 없다", async () => {
    const { api, alarm } = received({ noDosing: true });
    await expect(api.course.changeSettings({ alarm: { on: true } })).rejects.toMatchObject({ code: "invalid-input" });
    expect(await alarm()).toBeNull();
    await expect(linkedMock({ now: NOW }).api.course.changeSettings({ alarm: { on: true } })).rejects.toMatchObject({ code: "conflict" });
  });

  it("보호자 없이 보호자에게, 틀린 번호, 틀린 시각은 받지 않고 아무것도 바꾸지 않는다", async () => {
    const { api, alarm, store } = received();
    for (const bad of [{ to: "guardian" as const }, { guardian: { ...guardian, phone: "0101234" } }, { guardian: { ...guardian, name: " " } }, { manual: { 아침: "25:00" } }])
      await expect(api.course.changeSettings({ alarm: bad, consents: { noti: true } })).rejects.toMatchObject({ code: "invalid-input" });
    expect(await alarm()).toBeNull();
    expect(store.get("course.consents") ?? null).toBeNull();
    await api.course.changeSettings({ alarm: { guardian, to: "guardian" } });
    expect(await alarm()).toMatchObject({ to: "guardian", guardian });
  });

  it("새 약에서 없어진 때의 직접 바꾼 시각은 버리고 나머지 설정은 이어진다. 다른 사람의 약이면 처음부터", async () => {
    const { api, alarm, demo } = received({ preset: "tang-3" });
    await api.course.changeSettings({ alarm: { on: true, manual: { 아침: "07:50", 점심: "13:20" } } });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    expect(await alarm()).toMatchObject({ on: true, manual: { 아침: "07:50" } });
    expect((await alarm())!.manual).not.toHaveProperty("점심");
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14", forChild: "김하준" });
    expect(await alarm()).toBeNull();
  });
});

describe("시연: 복용 기록 · 저장 실패", () => {
  it("어제까지 때마다 하나씩, 6일째 저녁 · 11일째 아침은 답 없음. 새 약이면 비운다", async () => {
    const { api, demo } = received();
    expect(demo.fillIntake()).toMatch(/하루 지난 뒤/);
    demo.advanceDays(20);
    demo.fillIntake();
    const intake = (await api.course.info())!.intake;
    expect(intake).toHaveLength(28);
    expect(intake.filter((x) => x.result === "no-answer")).toEqual([{ day: 6, slot: "저녁", result: "no-answer" }, { day: 11, slot: "아침", result: "no-answer" }]);
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2027-01-03" });
    expect((await api.course.info())!.intake).toEqual([]);
  });

  it("다음 저장 한 번만 실패한다", async () => {
    const { api, alarm, demo } = received();
    demo.failNextSettings();
    await expect(api.course.changeSettings({ alarm: { on: true } })).rejects.toThrow();
    expect(await alarm()).toBeNull();
    await api.course.changeSettings({ alarm: { on: true } });
    expect((await alarm())!.on).toBe(true);
  });
});
