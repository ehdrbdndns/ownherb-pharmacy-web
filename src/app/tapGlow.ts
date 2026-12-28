// 누른 자리에서 빛이 한 번 퍼지고 사라진다 (원문 v13.69R b8tap). 틀의 onPointerDown에 건다 — 모양은 [data-tap]::after (styles/motion.css · stage6/motion.css).
import type { PointerEvent } from "react";

/** 원문도 0.7초 타이머로 뗀다 (빛의 길이 --motion-tap과 같다) */
const TAP_MS = 700;
const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

export const tapGlow = (selector: string) => (e: PointerEvent) => {
  const b = (e.target as Element).closest<HTMLElement>(selector);
  if (!b || b.matches(":disabled") || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  delete b.dataset.tap;
  void b.offsetWidth; // 다시 누르면 처음부터
  b.dataset.tap = "";
  clearTimeout(timers.get(b));
  timers.set(b, setTimeout(() => delete b.dataset.tap, TAP_MS));
};
