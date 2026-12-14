// 핵심 18문항 점수 · 불편 합계 · 복용 전 기준 (티켓 #114). 기대값은 원문 식을 손으로 푼 값이다.
// 원문: 항목 점수 = 며칠 0이면 0 · 아니면 (며칠 0~4 + 강도 4단계) ÷ 2 반올림, 강도 4단계 1~2 → 1 · 3~5 → 2 · 6~7 → 3 · 8~10 → 4
//       raw/assignment/v3/ownherb-pharmacy-v13.15R.html:15352-15367 · 몸 그림 → 18문항 :22154-22158
import type { CheckAnswers } from "../../api/check";
import { baselineOf, coreSum, foldScore } from "./core";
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

const sent = (over: Partial<CheckAnswers>): CheckAnswers => ({ ...newAnswers(), birth: "19900501", sex: "여", start: "body", ...over });

describe("복용 전 기준 (상담 전 체크 답에서)", () => {
  it("고른 증상은 며칠 · 강도로, 고르지 않은 K는 0, 추위 · 더위는 비슷(2), 대변 모양은 보통(1)", () => {
    const b = baselineOf(
      sent({
        body: { none: false, regions: [6], picks: { "6.1.0": { since: 2, days: 4, sev: 9 }, "6.2.0": { since: 1, days: 2, sev: 4, dir: 0 } } },
        pri: { id: "6.1.0", value: 9 },
      }),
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
    const b = baselineOf(sent({ sex: "남", body: { none: true, regions: [], picks: {} } }));
    expect(Object.values(b.core).filter((v) => v !== 0)).toEqual([2, 1]); // A01 비슷 2 · A02 보통 1
    expect(b.core.W01).toBeUndefined(); // 남성은 생리통 없음
    expect(b.priority).toBeNull();
  });

  it("고민 분야로 시작해 분야 체크로 고른 증상(c6)도 기준에 들어간다 ('불편한 곳 없어요'여도)", () => {
    const b = baselineOf(sent({ start: "goal", body: { none: true, regions: [], picks: { "2.3.0": { c6: true, since: 1, days: 4, sev: 8 } } }, pri: { id: "2.3.0", value: 8 } }));
    expect(b.core.K02).toBe(4);
    expect(b.priority).toEqual({ label: "식후 더부룩", value: 8 });
  });

  it("대변 불편을 고르면 대변 모양은 고른 값", () => {
    const b = baselineOf(sent({ body: { none: false, regions: [4], picks: { "4.2.0": { since: 0, days: 1, sev: 3, shape: 2 } } } }));
    expect(b.core.K15).toBe(2);
    expect(b.core.A02).toBe(2);
  });
});
