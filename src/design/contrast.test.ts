import { contrastRatio } from "./contrast";

describe("대비 계산 (WCAG 2.x 상대 휘도)", () => {
  it("검정과 흰색은 21:1", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 2);
  });
  it("순서와 대소문자 · 세 자리 표기에 상관없다", () => {
    expect(contrastRatio("#fff", "#000000")).toBeCloseTo(21, 2);
  });
  it("알려진 값: #777777 / 흰색 ≈ 4.48 (AA 아깝게 못 넘음)", () => {
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
  });
});
