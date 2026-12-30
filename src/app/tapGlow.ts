// 누른 자리에서 빛이 한 번 퍼지고 사라진다 (원문 v13.69R b8tap). 틀의 onPointerDown에 건다 — 모양은 [data-tap]::after (styles/motion.css · stage6/motion.css).
import type { PointerEvent } from "react";

/** 원문도 0.7초 타이머로 뗀다 (빛의 길이 --motion-tap과 같다) */
const TAP_MS = 700;
const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

/** 안 넘치는 스크롤 칸은 빛이 퍼지는 동안 막대를 숨긴다 — 원문은 큰 빛이 칸을 넘쳐 스크롤 막대가 번쩍이고 글이 다시 접힌다 */
const still = (b: HTMLElement) => {
  for (let e = b.parentElement; e; e = e.parentElement)
    if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e.scrollHeight <= e.clientHeight ? e : null;
  return null;
};

export const tapGlow = (selector: string) => (e: PointerEvent) => {
  const b = (e.target as Element).closest<HTMLElement>(selector);
  if (!b || b.matches(":disabled") || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  delete b.dataset.tap;
  void b.offsetWidth; // 다시 누르면 처음부터
  const box = still(b);
  if (box) box.dataset.tapStill = "";
  b.dataset.tap = "";
  clearTimeout(timers.get(b));
  timers.set(
    b,
    setTimeout(() => {
      delete b.dataset.tap;
      if (box && !box.querySelector("[data-tap]")) delete box.dataset.tapStill;
    }, TAP_MS),
  );
};
