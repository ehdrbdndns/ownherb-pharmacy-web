// 핵심 18문항 · 불편 합계 단위 시험 (티켓 #110). 기대값은 GLOSSARY(핵심 18문항 = K01~K15 + W01 · A01 · A02, 불편 합계 = K01~K15만 더함)와
// 원문의 접는 식(며칠 f + 강도 4단계 s4)을 손으로 푼 값이다 (N:15363 · N:15367 · N:22154).
import type { CheckBody } from "../../api/check";
import { coreOf } from "./core";

const body = (picks: CheckBody["picks"]): CheckBody => ({ none: false, regions: [], picks });

describe("핵심 18문항 — 증상 답에서 저절로 채운다", () => {
  it("K 문항 점수 = round((며칠 + 강도 4단계) / 2), 1 이상 (강도 1~2 → 1 · 3~5 → 2 · 6~7 → 3 · 8~10 → 4)", () => {
    const { scores } = coreOf({
      body: body({
        "6.0.0": { days: 4, sev: 10 }, // (4+4)/2 = 4
        "2.3.0": { days: 1, sev: 1 }, // (1+1)/2 = 1
        "0.7.0": { days: 2, sev: 5 }, // (2+2)/2 = 2
        "5.0.0": { days: 1, sev: 8 }, // (1+4)/2 = 2.5 → 3
        "6.1.0": { days: 3, sev: 3 }, // (3+2)/2 = 2.5 → 3
        "6.1.1": { days: 1, sev: 7 }, // (1+3)/2 = 2
      }),
      sex: "남",
    });
    expect(scores).toMatchObject({ K01: 4, K02: 1, K03: 2, K04: 3, K05: 3, K06: 2 });
  });

  it("몸 그림을 끝냈는데 고르지 않은 K 문항은 0이다", () => {
    const { scores } = coreOf({ body: body({ "6.0.0": { days: 4, sev: 10 } }), sex: "남" });
    expect(scores.K02).toBe(0);
    expect(scores.K15).toBe(0);
  });

  it("고르고도 답이 덜 된 증상(강도 없음)은 점수를 만들지 않는다", () => {
    const { scores, sum } = coreOf({ body: body({ "6.0.0": { days: 4 } }), sex: "남" });
    expect(scores).not.toHaveProperty("K01");
    expect(sum).toBe(0); // 나머지 14문항은 0, K01만 빠짐
  });

  it("'불편한 곳 없어요'면 K는 모두 0 · 추위 · 더위 2(비슷함) · 대변 모양 1(보통)", () => {
    const r = coreOf({ body: { none: true, regions: [], picks: {} }, sex: "남" });
    expect(r.scores).toMatchObject({ K01: 0, K15: 0, A01: 2, A02: 1 });
    expect(r.sum).toBe(0);
  });

  it("A01은 '어느 쪽' 방향 번호, A02는 '대변 불편'의 모양 번호를 그대로 쓴다", () => {
    const { scores } = coreOf({ body: body({ "6.2.0": { days: 2, sev: 4, dir: 4 }, "4.2.0": { days: 3, sev: 6, shape: 2 } }), sex: "남" });
    expect(scores.A01).toBe(4);
    expect(scores.A02).toBe(2);
    expect(scores.K15).toBe(3); // (3+3)/2
  });

  it("W01 생리통은 여성만 (남성에겐 키가 없다)", () => {
    const picks = { "4.4.0": { days: 4, sev: 10 } };
    expect(coreOf({ body: body(picks), sex: "여" }).scores.W01).toBe(4);
    expect(coreOf({ body: body(picks), sex: "남" }).scores).not.toHaveProperty("W01");
    expect(coreOf({ body: body({}), sex: "여" }).scores.W01).toBe(0);
  });

  it("몸 그림을 아직 안 끝냈으면(done false) 고르지 않은 문항은 비워 둔다", () => {
    const r = coreOf({ body: body({ "6.0.0": { days: 2, sev: 5 } }), sex: "남" }, { done: false });
    expect(r.scores).toEqual({ K01: 2 });
  });
});

describe("불편 합계 — K01~K15만 더한다 (W01 · A01 · A02 제외)", () => {
  it("K 문항 점수의 합", () => {
    const { sum } = coreOf({
      body: body({ "6.0.0": { days: 4, sev: 10 }, "2.3.0": { days: 1, sev: 1 }, "0.7.0": { days: 2, sev: 5 }, "5.0.0": { days: 1, sev: 8 } }),
      sex: "남",
    });
    expect(sum).toBe(4 + 1 + 2 + 3);
  });

  it("생리통 · 추위 · 더위 · 대변 모양은 합계에 안 들어간다", () => {
    const { scores, sum } = coreOf({
      body: body({ "4.4.0": { days: 4, sev: 10 }, "6.2.0": { days: 4, sev: 10, dir: 5 }, "4.2.0": { days: 1, sev: 1, shape: 0 } }),
      sex: "여",
    });
    expect(scores).toMatchObject({ W01: 4, A01: 5, A02: 0, K15: 1 });
    expect(sum).toBe(1); // K15 하나뿐
  });

  it("값이 하나도 없으면 null, 최대 60", () => {
    expect(coreOf({ body: body({}), sex: "남" }, { done: false }).sum).toBeNull();
    const all = Object.fromEntries(
      ["6.0.0", "2.3.0", "0.7.0", "5.0.0", "6.1.0", "6.1.1", "2.0.0", "6.6.0", "6.5.0", "0.6.0", "0.2.2", "1.1.0", "4.0.0", "5.1.0", "4.2.0"].map((id) => [id, { days: 4, sev: 10, shape: 1 }]),
    );
    expect(coreOf({ body: body(all), sex: "남" }).sum).toBe(60);
  });
});
