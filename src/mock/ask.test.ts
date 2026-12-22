// 한약사에게 묻기 API 이음매 (티켓 #116) — 질문 보내기 · 시연 페이지 답 · 목록이 남는다.
import { ApiError } from "../api/errors";
import { createMemoryMock } from ".";

// 2026-12-14 (월) 14:00 KST
const MON = new Date("2026-12-14T05:00:00Z");

function started(now = MON) {
  const m = createMemoryMock({ now });
  m.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-07" });
  return m;
}

/** 고객 화면이 받는 질문 목록, 새것부터 */
const questions = async (api: ReturnType<typeof createMemoryMock>["api"]) => (await api.course.info())?.questions ?? [];

describe("질문 보내기 (course.ask)", () => {
  it("보내면 답 대기 질문이 목록에 남는다", async () => {
    const { api } = started();
    const q = await api.course.ask({ cat: "how", text: " 식전 · 식후 언제 먹나요? " });
    expect(q).toMatchObject({ cat: "how", text: "식전 · 식후 언제 먹나요?", askedAt: MON.toISOString() });
    expect(q.answer).toBeUndefined();
    expect(await questions(api)).toEqual([q]);
  });

  it("분야를 안 고르거나 내용이 비면 보내지 않는다", async () => {
    const { api } = started();
    await expect(api.course.ask({ cat: undefined as never, text: "내용" })).rejects.toBeInstanceOf(ApiError);
    await expect(api.course.ask({ cat: "how", text: "   " })).rejects.toMatchObject({ code: "invalid-input" });
    expect(await questions(api)).toEqual([]);
  });

  it("500자가 넘으면 자르지 않고 거절한다", async () => {
    const { api } = started();
    await expect(api.course.ask({ cat: "how", text: "가".repeat(501) })).rejects.toMatchObject({ code: "invalid-input" });
    expect(await questions(api)).toEqual([]);
    expect((await api.course.ask({ cat: "how", text: "가".repeat(500) })).text).toHaveLength(500);
  });

  it("복약 중이 아니면 보낼 수 없다", async () => {
    const { api } = createMemoryMock({ now: MON });
    await expect(api.course.ask({ cat: "how", text: "내용" })).rejects.toMatchObject({ code: "conflict" });
  });
});

describe("시연 페이지 답", () => {
  it("답을 넣으면 질문에 답 · 누가 · 언제가 붙는다", async () => {
    const { api, demo } = started();
    await api.course.ask({ cat: "life", text: "커피 마셔도 되나요?" });
    expect(demo.answerQuestion()).toMatch(/커피/); // 결과 글에는 질문을 그대로 보인다

    const [after] = await questions(api);
    expect(after.answer?.text).toBeTruthy();
    expect(after.answer?.by).toMatch(/한약사/);
    expect(after.answer?.answeredAt).toBe(MON.toISOString());
  });

  it("답할 질문이 없으면 이유 글만 돌려준다 · 가장 오래된 것부터 답한다", async () => {
    const { api, demo } = started();
    expect(demo.answerQuestion()).toMatch(/없어요/);
    const a = await api.course.ask({ cat: "how", text: "첫째" });
    await api.course.ask({ cat: "etc", text: "둘째" });
    demo.answerQuestion();
    const list = await questions(api); // 새것부터
    expect(list.find((x) => x.id === a.id)?.answer).toBeDefined();
    expect(list.find((x) => x.text === "둘째")?.answer).toBeUndefined();
  });

  it("시연 답은 질문 글과 상관없는 일반 문장이고, 복약 단위를 따른다 (탕약 '봉' · 정 '포')", async () => {
    const tang = started(); // 탕약 1봉
    await tang.api.course.ask({ cat: "life", text: "술 마셔도 되나요?" });
    await tang.api.course.ask({ cat: "how", text: "빠뜨렸어요" });
    tang.demo.answerQuestion();
    tang.demo.answerQuestion();
    const [how, life] = await questions(tang.api);
    expect(life.answer?.text).not.toMatch(/커피/);
    expect(how.answer?.text).toMatch(/1봉/);
    expect(how.answer?.text).not.toMatch(/포/);

    const jung = createMemoryMock({ now: MON });
    jung.demo.completePickup({ preset: "jung-2", days: 14, receivedOn: "2026-12-07" });
    await jung.api.course.ask({ cat: "how", text: "빠뜨렸어요" });
    jung.demo.answerQuestion();
    expect((await questions(jung.api))[0].answer?.text).toMatch(/1포/);
  });

  it("처음으로 하면 질문도 지워진다", async () => {
    const { api, demo } = started();
    await api.course.ask({ cat: "how", text: "내용" });
    demo.reset();
    expect(await questions(api)).toEqual([]);
  });
});
