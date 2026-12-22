// 복약 중 API 이음매 (티켓 #113) — 시연 페이지 '수령 완료'가 복약 문서를 만들고, API가 그것을 돌려준다.
import { createMemoryMock } from ".";
import { newAnswers } from "../rules/check/order";
import { linked, NOW } from "./testKit";

// 2026-12-14 (월) 14:00 KST
const MON = new Date("2026-12-14T05:00:00Z");

describe("복약 문서 (course.current)", () => {
  it("수령 완료 전에는 없다", async () => {
    const { api } = createMemoryMock({ now: MON });
    expect(await api.course.current()).toBeNull();
  });

  it("수령 완료 뒤에는 수령일 · 복용 일수 · 하루 시간표 · 점검 일정이 담긴 문서가 있다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-07" });

    const course = await api.course.current();
    expect(course).toMatchObject({
      startDate: "2026-12-07",
      days: 14,
      form: "탕",
      timing: "식후 30분",
      doses: [
        { slot: "아침", time: "08:00", what: "탕약 1봉" },
        { slot: "저녁", time: "18:30", what: "탕약 1봉" },
      ],
      baseline: null, // 복용 전 기준은 상담 전 체크 답에서 온다 (#114가 잇는다)
    });
    expect(course?.checks.map((c) => [c.day, c.date, c.stage])).toEqual([
      [3, "2026-12-09", "첫 반응"],
      [7, "2026-12-13", "중간 점검"],
      [21, "2026-12-27", "다 드신 뒤"],
    ]);
  });

  it("고객에게 가는 문서에는 처방 이름 칸이 없다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const keys = Object.keys((await api.course.current()) ?? {});
    expect(keys).not.toContain("prescription");
    expect(keys).not.toContain("prescriptionName");
  });

  it("복약 정보 받기(course.info): 수령 완료 전에는 없고, 뒤에는 불편 · 처방 · 한약사 · 지점까지 한 번에", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    expect(await api.course.info()).toBeNull();
    demo.completePickup({ preset: "jung-2", days: 14, receivedOn: "2026-12-13" });
    await api.course.ask({ cat: "how", text: "먼저" });
    await api.course.ask({ cat: "how", text: "나중" });
    const info = await api.course.info();
    expect(info?.course).toMatchObject({
      startDate: "2026-12-13", days: 14, pharmacist: "박○○", firstVisit: "2026-12-13", age: 52,
      discomforts: [{ name: "아침 얼굴 붓기", pre: 9, consult: 9 }, { name: "식후 더부룩", pre: null, consult: 3 }],
      prescription: { form: "정", date: "2026-12-13" },
      store: { branch: "판교점", hours: "10:30~20:00" },
    });
    expect(info?.answers).toEqual([]);
    expect(info?.questions.map((q) => q.text)).toEqual(["나중", "먼저"]);
  });

  it("복약 정보 어디에도 처방 이름이 없다 — 처방 칸은 제형 · 조제한 날 · 약재뿐", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const info = await api.course.info();
    expect(Object.keys(info!.course.prescription).sort()).toEqual(["date", "form", "herbs"]);
    for (const h of info!.course.prescription.herbs) expect(Object.keys(h).every((k) => k === "name" || k === "raised")).toBe(true);
    expect(Object.keys(info!.course).sort()).toEqual(
      ["age", "baseline", "checks", "days", "discomforts", "doses", "firstVisit", "form", "id", "name", "pharmacist", "prescription", "startDate", "store", "timing"],
    );
    // '…산 · …탕 · …환' 꼴의 처방 이름 (제형 '탕' 한 글자 · '탕약'은 아니다)
    expect(JSON.stringify(info)).not.toMatch(/[가-힣]{2,}(산|탕|환|음)"/);
  });

  it("나이는 보낸 체크의 생년월일로, 새로 받으면 앞 복약의 답은 넘기지 않는다", async () => {
    const mock = createMemoryMock({ now: MON });
    mock.store.set("check.sent", { b1: { bookingId: "b1", kind: "sent", sentAt: MON.toISOString(), answers: { ...newAnswers(), target: "self", birth: "19901215" } } });
    mock.store.set("course.answers", [{ kind: "condition", scores: [1, 2] }]);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const info = await mock.api.course.info();
    expect(info?.course.age).toBe(35);
    expect(info?.answers).toEqual([]);
  });

  it("전에 저장해 둔 시연 자료(새 칸이 없는 복약 문서)도 빈칸 없이 준다", async () => {
    const mock = createMemoryMock({ now: MON });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-10" });
    mock.store.set("course.info", null);
    expect((await mock.api.course.info())?.course).toMatchObject({ firstVisit: "2026-12-10", prescription: { form: "탕", date: "2026-12-10" }, store: { branch: "판교점" } });
  });

  it("수령일이 오늘보다 뒤이거나 일수가 1 미만이면 만들지 않고 이유를 글로 돌려준다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    expect(demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-15" })).toMatch(/오늘보다 뒤/);
    expect(demo.completePickup({ preset: "tang-2", days: 0, receivedOn: "2026-12-14" })).toMatch(/1일 이상/);
    expect(await api.course.current()).toBeNull();
  });

  it("날짜를 넘겨도 문서는 그대로다 (n일째 · 다음 점검은 화면이 시계로 센다)", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const before = await api.course.current();
    demo.advanceDays(5);
    expect(await api.course.current()).toEqual(before);
  });

  it("'처음으로'는 복약 문서도 지운다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    demo.reset();
    expect(await api.course.current()).toBeNull();
  });
});

describe("수령 완료 → 그 상담 예약은 '완료'", () => {
  it("상담 시각 전에 수령을 마쳐도 그날 예약은 '완료'가 되고, 다음 네이버 예약이 바로 들어올 수 있다", async () => {
    const { api, demo } = createMemoryMock({ now: NOW }); // 12월 14일 14:00
    await linked(api, demo, { date: "2026-12-14", time: "18:30" });
    const [today] = await api.booking.mine();
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    expect((await api.booking.mine()).find((b) => b.id === today.id)?.status).toBe("완료");
    expect(demo.naverBooking({ date: "2026-12-16", time: "11:00" }).text).toMatch(/확정/);
  });
});

describe("새로 수령하면 앞 복약의 기록을 넘기지 않는다", () => {
  /** 14일치 11-24 수령 → 오늘(12-14) 21일째 다 드신 뒤 점검까지 답하고 경보 · 보류가 남은 상태 */
  async function afterFirstCourse() {
    const mock = createMemoryMock({ now: MON });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-11-24" });
    const K = Object.fromEntries(["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"].map((k) => [k, { days: 0 }]));
    await mock.api.course.submitCheckIn(21, { sideAny: false, side: [], core: { ...K, A02: { direction: 1 } }, priority: 0, overall: 2, loose: true, newMed: false, surgery: false });
    mock.demo.setHold("hold", 2);
    return mock;
  }

  it("점검 기록 · 경보 · 리포트 · 보류가 비고, 새 복약 1일째에 3일 · 7일 점검이 '답함'이 아니다", async () => {
    const mock = await afterFirstCourse();
    expect(await mock.api.course.checkIns()).toHaveLength(1);
    expect(await mock.api.course.alerts()).toHaveLength(1);
    mock.demo.contactAlerts(); // 리포트 발송
    expect(await mock.api.course.report()).not.toBeNull();

    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14", forChild: "서연" });
    expect(await mock.api.course.checkIns()).toEqual([]);
    expect(await mock.api.course.alerts()).toEqual([]);
    expect(await mock.api.course.report()).toBeNull();
    expect(await mock.api.course.hold()).toBeNull();
  });

  it("새 복약의 3일째 점검을 열고 보낼 수 있다 (앞 복약의 3일째 기록에 막히지 않음)", async () => {
    const mock = await afterFirstCourse();
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" }); // 오늘 3일째
    const K = Object.fromEntries(["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"].map((k) => [k, { days: 0 }]));
    await expect(
      mock.api.course.submitCheckIn(3, { take: 0, sideAny: false, side: [], core: { ...K, A02: { direction: 1 } }, priority: 0, overall: 2, loose: false, newMed: false, surgery: false }),
    ).resolves.toMatchObject({ alert: null });
  });
});

describe("수령 완료 → 그때 진행 중이던 예약은 날짜와 상관없이 '완료'", () => {
  it("수령일 뒤 날짜로 잡힌 확정 예약(이 수령으로 이어진 상담)도 '완료'가 되고, 수령 뒤에 들어온 예약만 다음 상담으로 남는다", async () => {
    const { api, demo } = createMemoryMock({ now: NOW }); // 12월 14일 14:00
    await linked(api, demo, { date: "2026-12-17", time: "11:00" });
    const [later] = await api.booking.mine();
    expect(later.status).toBe("확정");

    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    expect((await api.booking.mine()).find((b) => b.id === later.id)?.status).toBe("완료");

    demo.naverBooking({ date: "2026-12-18", time: "11:00" });
    expect((await api.booking.mine()).at(-1)).toMatchObject({ date: "2026-12-18", status: "확정" });
  });
});
