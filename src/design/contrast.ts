// WCAG 2.x 대비 계산. 색 표 시험(tokens.test.ts)과 e2e 측정이 쓴다.

function channels(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`색 값이 아님: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}

/** 상대 휘도 (0 = 검정, 1 = 흰색) */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 두 색의 대비 (1 ~ 21). 순서 상관없음. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** AA 기준: 글자 4.5 (큰 글자는 3이지만 여기서는 모든 글자에 4.5를 요구) · 테두리 · 아이콘 3 */
export const AA = { text: 4.5, nonText: 3 } as const;

/** CSS mix-blend-mode: screen 결과 — 어두운 바탕 위에 청록색을 '화면' 방식으로 섞은 색 (1 - (1 - a)(1 - b)) */
export function screen(fg: string, bg: string): string {
  const f = channels(fg), b = channels(bg);
  return "#" + f.map((c, i) => Math.round((1 - (1 - c) * (1 - b[i])) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** 바탕 위에 투명도 alpha(0~1)로 겹친 색 — 푸른빛 번짐처럼 반투명 장식 위 글자의 대비를 잰다 */
export function overlay(fg: string, bg: string, alpha: number): string {
  const f = channels(fg), b = channels(bg);
  return "#" + f.map((c, i) => Math.round((alpha * c + (1 - alpha) * b[i]) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}
