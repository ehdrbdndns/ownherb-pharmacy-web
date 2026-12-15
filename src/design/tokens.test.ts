// 디자인 토큰 규칙 (설계서 #102 '디자인 기준'): 대비 AA · 글자 16/14 · 12 이하 금지 · 입력 16 · 간격 4의 배수 · 누르는 영역 44.
import { AA, contrastRatio, luminance, overlay } from "./contrast";
import { brandColors, color, contrastRules, fontSize, glowColor, glowPeakAlpha, size, space } from "./tokens";

const fmt = (n: number) => n.toFixed(2);

/** 금빛 번짐의 가장 밝은 곳 = 화면 바탕 위에 번짐 색(원문 screen 섞기) 제목 22% · 단추 30%×77.5% 중 밝은 쪽 (원문 radial-gradient의 가운데) */
const glowPeak = [glowPeakAlpha.title, glowPeakAlpha.button]
  .map((a) => overlay(glowColor, color.bg, a))
  .sort((x, y) => luminance(y) - luminance(x))[0];

describe("색 표 — 모든 조합이 AA를 넘는다", () => {
  const { surfaces, textOn, bands, textOnBand, textOnGlow, linesOn, fills, decor } = contrastRules;
  it.each(surfaces.flatMap((bg) => textOn.map((fg) => [fg, bg] as const)))("글자 · 아이콘 %s / 바탕 %s ≥ 4.5", (fg, bg) => {
    const r = contrastRatio(color[fg], color[bg]);
    expect(r, `${color[fg]} / ${color[bg]} = ${fmt(r)}`).toBeGreaterThanOrEqual(AA.text);
  });

  it.each(bands.flatMap((bg) => textOnBand.map((fg) => [fg, bg] as const)))("띠 바탕 위 글자 %s / %s ≥ 4.5", (fg, bg) => {
    const r = contrastRatio(color[fg], color[bg]);
    expect(r, `${color[fg]} / ${color[bg]} = ${fmt(r)}`).toBeGreaterThanOrEqual(AA.text);
  });

  it.each(textOnGlow)("금빛 번짐 가장 밝은 곳 위 글자 %s ≥ 4.5", (fg) => {
    const r = contrastRatio(color[fg], glowPeak);
    expect(r, `${color[fg]} / ${glowPeak} = ${fmt(r)}`).toBeGreaterThanOrEqual(AA.text);
  });

  it.each(surfaces.flatMap((bg) => linesOn.map((fg) => [fg, bg] as const)))("테두리 %s / 바탕 %s ≥ 3", (fg, bg) => {
    const r = contrastRatio(color[fg], color[bg]);
    expect(r, `${color[fg]} / ${color[bg]} = ${fmt(r)}`).toBeGreaterThanOrEqual(AA.nonText);
  });

  it.each(fills)("채운 바탕 위 글자 %s / %s ≥ 4.5", (fg, bg) => {
    const r = contrastRatio(color[fg], color[bg]);
    expect(r, `${color[fg]} / ${color[bg]} = ${fmt(r)}`).toBeGreaterThanOrEqual(AA.text);
  });

  it("검사에서 빠진 색은 장식용(뼈대 덩어리 · 나눔 헤어라인)뿐이다", () => {
    const checked = new Set<string>([...surfaces, ...textOn, ...bands, ...textOnBand, ...linesOn, ...fills.flat()]);
    const unchecked = Object.keys(color).filter((k) => !checked.has(k));
    expect(unchecked.sort()).toEqual([...decor].sort());
    expect(decor).toEqual(["skeleton", "line", "lineStrong"]);
  });
});

describe("브랜드 색 — 유지하고 모자란 곳만 진하기를 조정", () => {
  it("유지한 브랜드 색은 원본 값 그대로 쓴다", () => {
    for (const b of brandColors.filter((b) => b.kept)) {
      expect(color[b.token], `${b.name}`).toBe(b.original);
    }
  });

  it("조정한 색은 원본이 기준에 모자랐고, 조정값은 넘는다", () => {
    const adjusted = brandColors.filter((b) => !b.kept);
    expect(adjusted.length).toBeGreaterThan(0);
    for (const b of adjusted) {
      // glow: 평평한 바탕은 원본도 통과하지만 번짐 가장 밝은 곳 위에서 모자란 색
      const worst = (hex: string) => Math.min(...contrastRules.surfaces.map((s) => contrastRatio(hex, color[s])), ...(b.glow ? [contrastRatio(hex, glowPeak)] : []));
      expect(worst(b.original), `${b.name} 원본 ${b.original}`).toBeLessThan(AA.text);
      expect(color[b.token], `${b.name}`).not.toBe(b.original);
      expect(worst(color[b.token]), `${b.name} 조정 ${color[b.token]}`).toBeGreaterThanOrEqual(AA.text);
    }
  });
});

describe("글자 단계", () => {
  it("본문 16 · 보조 14 · 입력 16", () => {
    expect(fontSize.body).toBe(16);
    expect(fontSize.small).toBe(14);
    expect(fontSize.input).toBe(16);
  });
  it("12px 이하 단계가 없다 (가장 작은 단계 = 보조 14)", () => {
    expect(Math.min(...Object.values(fontSize))).toBe(14);
  });
});

describe("간격 · 크기", () => {
  it("간격은 모두 4의 배수", () => {
    for (const [k, v] of Object.entries(space)) expect(v % 4, `space ${k} = ${v}`).toBe(0);
  });
  it("누르는 영역 최소 44, 단추 높이는 44 이상 · 4의 배수", () => {
    expect(size.tapMin).toBe(44);
    for (const k of ["controlHeight", "controlHeightPc"] as const) {
      expect(size[k]).toBeGreaterThanOrEqual(44);
      expect(size[k] % 4).toBe(0);
    }
  });
});
