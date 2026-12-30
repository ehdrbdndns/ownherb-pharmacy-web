// 디자인 토큰 규칙 (설계서 #102 '디자인 기준'): 원문 색 그대로 · 글자 16/14 · 12 이하 금지 · 입력 16 · 간격 4의 배수 · 누르는 영역 44.
import { AA, contrastRatio, luminance, overlay } from "./contrast";
import { color, contrastKnown, contrastRules, fontSize, glowColor, glowPeakAlpha, size, space } from "./tokens";

const fmt = (n: number) => n.toFixed(2);

/** 은은한 빛의 가장 밝은 곳 = 화면 바탕 위에 빛 색(원문 screen 섞기) 제목 22% · 단추 30%(숨쉬기 가장 밝은 때) 중 밝은 쪽 */
const glowPeak = [glowPeakAlpha.title, glowPeakAlpha.button]
  .map((a) => overlay(glowColor, color.bg, a))
  .sort((x, y) => luminance(y) - luminance(x))[0];

describe("색 표 — 원문 색 그대로 (사용자 결정(2026-12-28)), 읽기 어려운 조합은 목록으로 보고", () => {
  const { surfaces, textOn, bands, textOnBand, textOnGlow, linesOn, fills, decor } = contrastRules;
  it("원문 v13.69R에서 잰 값", () => {
    expect(color).toMatchObject({ bg: "#12335C", surface: "#0A2642", surfaceSunken: "#0E2C52", text: "#F2F6F8", textBody: "#F0F5F7", textMuted: "#B8C7D3", accent: "#61A4B0", accentFill: "#2F7D8B", accentHover: "#9FCFD8", onAccent: "#FFFFFF", danger: "#E8A98E" });
  });

  it("기준(글자 4.5 · 선 3)에 못 미치는 조합 = contrastKnown 그대로 — 새로 생기거나 없어지면 목록과 docs/style-colors.md를 고친다", () => {
    const all: [string, string, string, number][] = [
      ...surfaces.flatMap((bg) => textOn.map((fg) => [fg, bg, color[bg], AA.text] as [string, string, string, number])),
      ...bands.flatMap((bg) => textOnBand.map((fg) => [fg, bg, color[bg], AA.text] as [string, string, string, number])),
      ...textOnGlow.map((fg) => [fg, "glow", glowPeak, AA.text] as [string, string, string, number]),
      ...surfaces.flatMap((bg) => linesOn.map((fg) => [fg, bg, color[bg], AA.nonText] as [string, string, string, number])),
      ...fills.map(([fg, bg]) => [fg, bg, color[bg], AA.text] as [string, string, string, number]),
    ];
    const low = all.map(([fg, bg, hex, min]) => ({ at: `${fg}/${bg}`, r: contrastRatio(color[fg as keyof typeof color], hex), min })).filter((x) => x.r < x.min);
    expect(low.map((x) => `${x.at} ${fmt(x.r)}`).sort()).toEqual([...contrastKnown].sort());
  });

  it("검사에서 빠진 색은 장식용(뼈대 덩어리 · 나눔 헤어라인)뿐이다", () => {
    const checked = new Set<string>([...surfaces, ...textOn, ...bands, ...textOnBand, ...linesOn, ...fills.flat()]);
    const unchecked = Object.keys(color).filter((k) => !checked.has(k));
    expect(unchecked.sort()).toEqual([...decor].sort());
    expect(decor).toEqual(["skeleton", "line", "lineStrong", "tabPill", "ringEmpty", "ringIn", "sliderLine", "clockSleep", "clockMeal", "clockCoffee", "clockBad", "clockEmpty"]);
  });
});

describe("글자 단계", () => {
  it("본문 16 · 보조 14 · 입력 16", () => {
    expect(fontSize.body).toBe(16);
    expect(fontSize.small).toBe(14);
    expect(fontSize.input).toBe(16);
  });
  // 사용자 결정(2026-12-28): 2단계 글자도 원문 v13.69R 크기 그대로 — 14보다 작은 것은 원문이 그렇게 그린 세 단계뿐
  it("14보다 작은 단계는 원문의 11 · 12 · 13뿐이다", () => {
    expect(Object.values(fontSize).filter((v) => v < 14)).toEqual([11, 12, 13]);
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
