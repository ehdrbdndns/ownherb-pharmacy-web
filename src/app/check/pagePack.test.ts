// 한 화면에 들어가는 만큼씩 묶기 (원문 pageChk :35485 — 사용자 결정 2026-12-21: 설문은 스크롤 없이 [다음]으로)
import { describe, expect, it } from "vitest";
import { packPages } from "./pagePack";

describe("packPages", () => {
  it("다 들어가면 한 화면", () => {
    expect(packPages([100, 80, 80], 400)).toEqual([[0, 1, 2]]);
  });
  it("넘치면 다음 화면으로 — 순서는 그대로", () => {
    expect(packPages([300, 80, 80, 120], 400)).toEqual([[0, 1], [2, 3]]);
  });
  it("한 덩어리가 화면보다 크면 그것만 한 화면 (자르지 않는다)", () => {
    expect(packPages([500, 80], 400)).toEqual([[0], [1]]);
  });
  it("높이를 못 재면(0) 한 화면 · 빈 목록도 한 화면", () => {
    expect(packPages([0, 0, 0], 0)).toEqual([[0, 1, 2]]);
    expect(packPages([], 400)).toEqual([[]]);
  });
  it("묶음 머리: 같은 묶음(체크 칸 상자)의 첫 줄이 들어가는 화면마다 상자 높이를 한 번 더한다", () => {
    // 상자 머리 50 + 줄 100씩, 화면 260 → 상자 줄 둘(50+200) | 줄 하나(50+100) + 질문 100
    expect(packPages([100, 100, 100, 100], 260, ["box", "box", "box", undefined], { box: 50 })).toEqual([[0, 1], [2, 3]]);
  });
});
