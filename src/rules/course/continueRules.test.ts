// 이어서 받기 노출 기간 규칙 시험 — 약이 끝나기 3일 전부터 다 드신 뒤 14일까지.
// 기대값은 원문 규칙(raw/assignment/v3/ownherb-pharmacy-v13.15R.html:1724 · :59775-59780)을 손으로 센 표다.
import { describe, expect, it } from "vitest";
import { continueWindow } from "./continueRules";

describe("이어서 받기 노출 기간 (14일치 약)", () => {
  const days = 14;

  it("끝나기 4일 전까지는 보이지 않는다", () => {
    expect(continueWindow(days, 1)).toBeNull();
    expect(continueWindow(days, 10)).toBeNull(); // 남은 4일
  });

  it("끝나기 3일 전(11일째)부터 마지막 날(14일째)까지는 '곧 끝남'이고 남은 날을 센다", () => {
    expect(continueWindow(days, 11)).toEqual({ kind: "soon", left: 3 });
    expect(continueWindow(days, 13)).toEqual({ kind: "soon", left: 1 });
    expect(continueWindow(days, 14)).toEqual({ kind: "soon", left: 0 }); // 오늘 약이 끝나요
  });

  it("다 드신 뒤 1일(15일째)부터 14일(28일째)까지 '다 드신 뒤'이고 지난 날을 센다", () => {
    expect(continueWindow(days, 15)).toEqual({ kind: "after", days: 1 });
    expect(continueWindow(days, 28)).toEqual({ kind: "after", days: 14 });
  });

  it("다 드신 뒤 15일(29일째)부터는 다시 보이지 않는다", () => {
    expect(continueWindow(days, 29)).toBeNull();
    expect(continueWindow(days, 60)).toBeNull();
  });

  it("복약 시작 전(0일째 이전)은 보이지 않는다", () => {
    expect(continueWindow(days, 0)).toBeNull();
    expect(continueWindow(days, -3)).toBeNull();
  });
});

describe("이어서 받기 노출 기간 (짧은 · 긴 약)", () => {
  it("3일치는 1일째부터 바로 '곧 끝남' (남은 2일)", () => {
    expect(continueWindow(3, 1)).toEqual({ kind: "soon", left: 2 });
  });
  it("1일치는 첫날이 곧 마지막 날", () => {
    expect(continueWindow(1, 1)).toEqual({ kind: "soon", left: 0 });
    expect(continueWindow(1, 15)).toEqual({ kind: "after", days: 14 });
    expect(continueWindow(1, 16)).toBeNull();
  });
  it("60일치는 57일째부터 보인다", () => {
    expect(continueWindow(60, 56)).toBeNull();
    expect(continueWindow(60, 57)).toEqual({ kind: "soon", left: 3 });
    expect(continueWindow(60, 74)).toEqual({ kind: "after", days: 14 });
    expect(continueWindow(60, 75)).toBeNull();
  });
});
