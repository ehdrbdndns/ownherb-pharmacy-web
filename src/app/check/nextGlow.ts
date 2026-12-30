// 지금 채울 곳 뒤에서 숨쉬는 빛 (원문 v13.69R b8glow · markGlow). [다음]이 꺼져 있는 동안 맨 위의 빈 입력 칸 또는 아직 안 고른 묶음 하나에만 건다.
// 켜지면 빛은 [다음] 단추로 옮겨 간다. 모양은 [data-next]::before (styles/motion.css).
import { useLayoutEffect, type RefObject } from "react";

/** 원문 값: 이보다 높은 묶음은 첫 칸 하나만 · 빛 반지름 = 큰 변의 .62, 120~210 */
const TALL = 260;
const RADIUS = { ratio: 0.62, min: 120, max: 210 };

/** 머리 · 아래 띠 · 열린 창의 단추는 빼고 본문만 */
const seen = (e: Element) => e.getClientRects().length > 0 && !e.closest(".check-head, .check-foot, .ui-sheet");
const picked = (e: Element) => e.matches('[aria-pressed="true"], [aria-checked="true"]');

/** 빛을 둘 칸. 없으면 null. .check-rv-c = 마지막 확인 점검판의 칸 */
export function nextTarget(root: Element): HTMLElement | null {
  const input = [...root.querySelectorAll<HTMLInputElement>("input:not([type=checkbox], [type=radio], [type=hidden]), textarea")].find((e) => seen(e) && !e.value);
  const options = [...root.querySelectorAll<HTMLElement>("button[aria-pressed]:not(.check-door-btn), .check-rv-c")].filter(seen);
  // 대상 카드는 카드마다 칸(who-slot)으로 싸여 있다
  const groups = [...new Set(options.map((o) => o.closest<HTMLElement>(".who-cards") ?? o.parentElement!))];
  const free = groups.find((g) => !options.some((o) => g.contains(o) && picked(o)));
  const group = free && free.offsetHeight > TALL ? options.find((o) => free.contains(o)) : free;
  // 덜 채운 '생리 자세히' 줄 (원문도 이 줄에 빛을 둔다)
  const more = [...root.querySelectorAll<HTMLElement>(".check-mens-more[data-left]")].find(seen);
  const found = [more, input?.closest<HTMLElement>(".ui-field") ?? input?.parentElement, group].filter((e): e is HTMLElement => !!e);
  return found.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0] ?? null;
}

/** on = [다음]이 꺼져 있음. 답이 바뀔 때마다 다시 고른다 (그릴 때마다) */
export function useNextGlow(root: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const to = on && root.current ? nextTarget(root.current) : null;
    root.current?.querySelectorAll<HTMLElement>("[data-next]").forEach((e) => {
      if (e !== to) delete e.dataset.next;
    });
    if (!to) return;
    const r = Math.min(RADIUS.max, Math.max(RADIUS.min, Math.max(to.offsetWidth, to.offsetHeight) * RADIUS.ratio));
    to.style.setProperty("--next-size", `${Math.round(r) * 2}px`);
    to.dataset.next = "";
  });
}
