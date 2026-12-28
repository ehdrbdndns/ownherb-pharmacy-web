// 복약 중 API 이음매 (티켓 #113) — 시연 페이지 '수령 완료'가 복약 문서를 만들고, API가 그것을 돌려준다.
import { createMemoryMock } from ".";
import { newAnswers } from "../rules/check/order";
import { linked, NOW } from "./testKit";

// 2026-12-14 (월) 14:00 KST
const MON = new Date("2026-12-14T05:00:00Z");

describe("복약 문서 (course.info)", () => {
  it("수령 완료 전에는 없다", async () => {
    const { api } = createMemoryMock({ now: MON });
    expect(await api.course.info()).toBeNull();
  });

  it("수령 완료 뒤에는 수령일 · 복용 일수 · 하루 시간표 · 점검 일정이 담긴 문서가 있다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-07" });

    const course = (await api.course.info())?.course;
    expect(course).toMatchObject({
      startDate: "2026-12-07",
      days: 14,
      form: "탕",
      timing: "식후 30분",
      doses: [
        { slot: "아침", time: "08:00", what: "탕약 1봉" },
        { slot: "저녁", time: "18:30", what: "탕약 1봉" },
      ],
    });
    expect(course?.checks.map((c) => [c.day, c.date, c.stage])).toEqual([
      [3, "2026-12-09", "첫 반응"],
      [7, "2026-12-13", "중간 점검"],
      [21, "2026-12-27", "다 드신 뒤"],
    ]);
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
      ["age", "checks", "days", "discomforts", "doses", "dosing", "firstVisit", "form", "id", "name", "pharmacist", "prescription", "sex", "startDate", "store", "timing"],
    );
    // '…산 · …탕 · …환' 꼴의 처방 이름 (제형 '탕' 한 글자 · '탕약'은 아니다)
    expect(JSON.stringify(info)).not.toMatch(/[가-힣]{2,}(산|탕|환|음)"/);
  });

  it("나이 · 성별은 보낸 체크의 답으로, 새로 받으면 앞 복약의 답은 넘기지 않는다", async () => {
    const mock = createMemoryMock({ now: MON });
    mock.store.set("check.sent", { b1: { bookingId: "b1", kind: "sent", sentAt: MON.toISOString(), answers: { ...newAnswers(), target: "self", birth: "19901215", sex: "여" } } });
    mock.store.set("course.answers", [{ kind: "condition", scores: [1, 2] }]);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const info = await mock.api.course.info();
    expect(info?.course).toMatchObject({ age: 35, sex: "여" });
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
    expect(await api.course.info()).toBeNull();
  });

  it("날짜를 넘겨도 문서는 그대로다 (n일째 · 다음 점검은 화면이 시계로 센다)", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const before = await api.course.info();
    demo.advanceDays(5);
    expect(await api.course.info()).toEqual(before);
  });

  it("'처음으로'는 복약 문서도 지운다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    demo.reset();
    expect(await api.course.info()).toBeNull();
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
  it("앞 복약의 3일째 답이 비고, 새 복약의 3일째 점검을 보낼 수 있다", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    const day3 = { kind: "check-in", day: 3, scores: [5, 5], overall: "same", onTime: "mostly", safety: { new: false, dia: false, med: false } } as const;
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-11-24" });
    await api.course.answer({ ...day3, scores: [5, 5] });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" }); // 오늘 3일째
    expect((await api.course.info())?.answers).toEqual([]);
    await expect(api.course.answer({ ...day3, scores: [4, 4] })).resolves.toEqual({ contact: false });
  });
});

describe("시연 '다음 점검 날로'", () => {
  it("오늘 뒤 가장 가까운 점검 날로 시계를 옮긴다. 남은 점검이 없거나 복약 전이면 까닭만", () => {
    const { demo } = createMemoryMock({ now: MON });
    expect(demo.toNextCheckIn()).toBe("복약 중일 때 쓸 수 있어요");
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    expect(demo.toNextCheckIn()).toBe("점검 날(3일째 · 첫 반응)로 넘겼어요");
    expect(demo.today()).toBe("2026-12-16");
    expect(demo.toNextCheckIn()).toBe("점검 날(7일째 · 중간 점검)로 넘겼어요");
    expect(demo.toNextCheckIn()).toBe("점검 날(21일째 · 다 드신 뒤)로 넘겼어요");
    expect(demo.today()).toBe("2027-01-03");
    expect(demo.toNextCheckIn()).toBe("남은 점검 날이 없어요");
  });
});

describe("자녀 복약 문서", () => {
  it("수령 완료에 아이 이름을 주면 그 아이의 문서, 없으면 본인 문서 (자녀 표시 없음)", async () => {
    const { api, demo } = createMemoryMock({ now: MON });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-10", forChild: "서연" });
    expect((await api.course.info())?.course).toMatchObject({ name: "서연", forChild: true });
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-10" });
    expect((await api.course.info())?.course.forChild).toBeFalsy();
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
