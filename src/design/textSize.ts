// 글자 크게 보기 (설계서 #102 '디자인 기준': 1.2배). 토큰 배율 하나(--font-scale)로 모든 글자가 커진다.
// 켜고 끄는 단추 · 저장은 6단계 '글자 크게' 화면 티켓 몫. 여기는 html 속성만 바꾼다.
export type TextSize = "normal" | "large";

export function setTextSize(size: TextSize, root: HTMLElement = document.documentElement): void {
  if (size === "large") root.setAttribute("data-text-size", "large");
  else root.removeAttribute("data-text-size");
}

export function getTextSize(root: HTMLElement = document.documentElement): TextSize {
  return root.getAttribute("data-text-size") === "large" ? "large" : "normal";
}
