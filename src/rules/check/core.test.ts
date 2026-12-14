// 핵심 18문항 점수 · 불편 합계 · 복용 전 기준 (티켓 #114). 기대값은 원문 식을 손으로 푼 값이다.
// 원문: 항목 점수 = 며칠 0이면 0 · 아니면 (며칠 0~4 + 강도 4단계) ÷ 2 반올림, 강도 4단계 1~2 → 1 · 3~5 → 2 · 6~7 → 3 · 8~10 → 4
//       raw/assignment/v3/ownherb-pharmacy-v13.15R.html:15352-15367 · 몸 그림 → 18문항 :22154-22158
import type { CheckAnswers, CheckBody } from "../../api/check";
import { baselineOf, coreOf, coreSum, foldScore } from "./core";
import { newAnswers } from "./order";

describe("핵심 문항 점수 (며칠 + 얼마나 → 0~4)", () => {
  it("며칠이 0(없었어요)이면 0", () => {
    expect(foldScore(0, undefined)).toBe(0);
    expect(foldScore(0, 9)).toBe(0);
  });
  it("답이 덜 되면 없음", () => {
    expect(foldScore(undefined, 5)).toBeNull();
    expect(foldScore(2, undefined)).toBeNull();
  });
  it.each([
    [1, 1, 1], // (1 + 1) / 2
    [1, 2, 1], // 강도 2 → 1
    [1, 3, 2], // 강도 3 → 2, 1.5 반올림 2
    [2, 5, 2], // 강도 5 → 2
    [3, 5, 3], // 2.5 반올림 3
    [3, 6, 3], // 강도 6 → 3
    [2, 7, 3], // 강도 7 → 3, 2.5 → 3
    [2, 8, 3], // 강도 8 → 4, 3
    [4, 7, 4], // 3.5 → 4
    [4, 10, 4],
  ])("며칠 %i · 강도 %i → %i", (days, sev, want) => {
    expect(foldScore(days, sev)).toBe(want);
  });
});

describe("불편 합계", () => {
  it("K01~K15만 더한다 (W01 · A01 · A02 제외)", () => {
    expect(coreSum({ K01: 2, K05: 3, W01: 4, A01: 4, A02: 2 })).toBe(5);
  });
  it("값이 하나도 없으면 null", () => {
    expect(coreSum({ W01: 2 })).toBeNull();
  });
});

const TODAY = "2026-12-14";
const sent = (over: Partial<CheckAnswers>): CheckAnswers => ({ ...newAnswers(), birth: "19900501", sex: "여", start: "body", ...over });

describe("복용 전 기준 (상담 전 체크 답에서)", () => {
  it("고른 증상은 며칠 · 강도로, 고르지 않은 K는 0, 추위 · 더위는 비슷(2), 대변 모양은 보통(1)", () => {
    const b = baselineOf(
      sent({
        body: { none: false, regions: [6], picks: { "6.1.0": { since: 2, days: 4, intensity: 9 }, "6.2.0": { since: 1, days: 2, intensity: 4, direction: 0 } } },
        priority: { id: "6.1.0", value: 9 },
      }),
      TODAY,
    );
    expect(b.core.K05).toBe(4); // 잠들기 · 매일 · 강도 9
    expect(b.core.K01).toBe(0);
    expect(b.core.W01).toBe(0); // 여성
    expect(b.core.A01).toBe(0); // 추위를 많이 탐
    expect(b.core.A02).toBe(1);
    expect(b.priority).toEqual({ label: "잠들기 어려움", value: 9 });
    expect(b.sex).toBe("여");
    expect(b.birth).toBe("19900501");
  });

  it("'불편한 곳 없어요'면 K는 모두 0 · 1순위 고민 없음", () => {
    const b = baselineOf(sent({ sex: "남", body: { none: true, regions: [], picks: {} } }), TODAY);
    expect(Object.values(b.core).filter((v) => v !== 0)).toEqual([2, 1]); // A01 비슷 2 · A02 보통 1
    expect(b.core.W01).toBeUndefined(); // 남성은 생리통 없음
    expect(b.priority).toBeNull();
  });

  it("고민 분야로 시작해 분야 체크로 고른 증상(fromGoalCheck)도 기준에 들어간다 ('불편한 곳 없어요'여도)", () => {
    const b = baselineOf(sent({ start: "goal", body: { none: true, regions: [], picks: { "2.3.0": { fromGoalCheck: true, since: 1, days: 4, intensity: 8 } } }, priority: { id: "2.3.0", value: 8 } }), TODAY);
    expect(b.core.K02).toBe(4);
    expect(b.priority).toEqual({ label: "식후 더부룩", value: 8 });
  });

  it("체크 쪽 계산(coreOf)과 같은 값 — 만 11세 여성은 생리통 기준이 없다", () => {
    const a = sent({ birth: "20150601", body: { none: false, regions: [6], picks: { "6.1.0": { since: 2, days: 4, intensity: 9 } } } });
    const b = baselineOf(a, TODAY);
    expect(b.core).toEqual(coreOf({ body: a.body, sex: a.sex, age: 11 }).scores);
    expect(b.core).not.toHaveProperty("W01");
  });

  it("대변 불편을 고르면 대변 모양은 고른 값", () => {
    const b = baselineOf(sent({ body: { none: false, regions: [4], picks: { "4.2.0": { since: 0, days: 1, intensity: 3, shape: 2 } } } }), TODAY);
    expect(b.core.K15).toBe(2);
    expect(b.core.A02).toBe(2);
  });
});

// 증상 답에서 저절로 채우는 핵심 18문항 (티켓 #110). 기대값은 원문 접는 식을 손으로 푼 값이다 (N:15363 · N:15367 · N:22154).
const body = (picks: CheckBody["picks"]): CheckBody => ({ none: false, regions: [], picks });

describe("핵심 18문항 — 증상 답에서 저절로 채운다", () => {
  it("K 문항 점수 = round((며칠 + 강도 4단계) / 2), 1 이상 (강도 1~2 → 1 · 3~5 → 2 · 6~7 → 3 · 8~10 → 4)", () => {
    const { scores } = coreOf({
      body: body({
        "6.0.0": { days: 4, intensity: 10 }, // (4+4)/2 = 4
        "2.3.0": { days: 1, intensity: 1 }, // (1+1)/2 = 1
        "0.7.0": { days: 2, intensity: 5 }, // (2+2)/2 = 2
        "5.0.0": { days: 1, intensity: 8 }, // (1+4)/2 = 2.5 → 3
        "6.1.0": { days: 3, intensity: 3 }, // (3+2)/2 = 2.5 → 3
        "6.1.1": { days: 1, intensity: 7 }, // (1+3)/2 = 2
      }),
      sex: "남",
    });
    expect(scores).toMatchObject({ K01: 4, K02: 1, K03: 2, K04: 3, K05: 3, K06: 2 });
  });

  it("몸 그림을 끝냈는데 고르지 않은 K 문항은 0이다", () => {
    const { scores } = coreOf({ body: body({ "6.0.0": { days: 4, intensity: 10 } }), sex: "남" });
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
    const { scores } = coreOf({ body: body({ "6.2.0": { days: 2, intensity: 4, direction: 4 }, "4.2.0": { days: 3, intensity: 6, shape: 2 } }), sex: "남" });
    expect(scores.A01).toBe(4);
    expect(scores.A02).toBe(2);
    expect(scores.K15).toBe(3); // (3+3)/2
  });

  it("W01 생리통은 여성만 (남성에겐 키가 없다)", () => {
    const picks = { "4.4.0": { days: 4, intensity: 10 } };
    expect(coreOf({ body: body(picks), sex: "여" }).scores.W01).toBe(4);
    expect(coreOf({ body: body(picks), sex: "남" }).scores).not.toHaveProperty("W01");
    expect(coreOf({ body: body({}), sex: "여" }).scores.W01).toBe(0);
  });

  it("W01 생리통은 여성 만 12세부터 (원문 ikList N:15368 · N:6446) — 만 11세는 키가 없다", () => {
    expect(coreOf({ body: body({}), sex: "여", age: 11 }).scores).not.toHaveProperty("W01");
    expect(coreOf({ body: body({}), sex: "여", age: 12 }).scores.W01).toBe(0);
  });

  it("몸 그림을 아직 안 끝냈으면(done false) 고르지 않은 문항은 비워 둔다", () => {
    const r = coreOf({ body: body({ "6.0.0": { days: 2, intensity: 5 } }), sex: "남" }, { done: false });
    expect(r.scores).toEqual({ K01: 2 });
  });
});

describe("불편 합계 — K01~K15만 더한다 (W01 · A01 · A02 제외)", () => {
  it("K 문항 점수의 합", () => {
    const { sum } = coreOf({
      body: body({ "6.0.0": { days: 4, intensity: 10 }, "2.3.0": { days: 1, intensity: 1 }, "0.7.0": { days: 2, intensity: 5 }, "5.0.0": { days: 1, intensity: 8 } }),
      sex: "남",
    });
    expect(sum).toBe(4 + 1 + 2 + 3);
  });

  it("생리통 · 추위 · 더위 · 대변 모양은 합계에 안 들어간다", () => {
    const { scores, sum } = coreOf({
      body: body({ "4.4.0": { days: 4, intensity: 10 }, "6.2.0": { days: 4, intensity: 10, direction: 5 }, "4.2.0": { days: 1, intensity: 1, shape: 0 } }),
      sex: "여",
    });
    expect(scores).toMatchObject({ W01: 4, A01: 5, A02: 0, K15: 1 });
    expect(sum).toBe(1); // K15 하나뿐
  });

  it("값이 하나도 없으면 null, 최대 60", () => {
    expect(coreOf({ body: body({}), sex: "남" }, { done: false }).sum).toBeNull();
    const all = Object.fromEntries(
      ["6.0.0", "2.3.0", "0.7.0", "5.0.0", "6.1.0", "6.1.1", "2.0.0", "6.6.0", "6.5.0", "0.6.0", "0.2.2", "1.1.0", "4.0.0", "5.1.0", "4.2.0"].map((id) => [id, { days: 4, intensity: 10, shape: 1 }]),
    );
    expect(coreOf({ body: body(all), sex: "남" }).sum).toBe(60);
  });
});
