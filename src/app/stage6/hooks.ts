// 6단계 화면이 같이 쓰는 움직임: 잠깐 알림 · 단계 넘김 · 화면 틀 안에 띄우기.
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const PC = "(min-width: 1024px)"; // frame.css · app.css의 PC 틀과 같은 폭
const onPcChange = (cb: () => void) => {
  const m = window.matchMedia?.(PC);
  m?.addEventListener("change", cb);
  return () => m?.removeEventListener("change", cb);
};
/** 창이 PC 폭인가. 앱의 틀(S6Shell)만 쓴다 — 화면은 useWide */
export const usePcWindow = () => useSyncExternalStore(onPcChange, () => window.matchMedia?.(PC).matches ?? false);

/** PC 전용 배치로 그릴까. S6Shell 안에서만 켜진다 — 갤러리 · 원문 견주기는 창이 넓어도 휴대폰 화면 그대로 */
export const WideContext = createContext(false);
export const useWide = () => useContext(WideContext);

/** 알림이 떠 있는 시간 (원문 toast :2855) */
export const TOAST_MS = 2200;

/** 잠깐 떴다 사라지는 알림 글. 다시 띄우면 처음부터 센다. null을 주면 바로 지운다 */
export function useToast(initial: string | null = null) {
  const [toast, setToast] = useState({ text: initial });
  useEffect(() => {
    if (!toast.text) return;
    const t = setTimeout(() => setToast({ text: null }), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);
  const show = useCallback((text: string | null) => setToast({ text }), []);
  return [toast.text, show] as const;
}

/** 고르고 저절로 다음 단계로 가기까지 (원문 점검 :47690 · 질문 G-app6 끝) */
const AUTO_NEXT_MS = 420;

/** 한 화면씩 넘기는 단계. 단계가 바뀌면 본문을 맨 위로 올리고 head로 초점을 옮긴다 — 누른 단추가 사라져도 키보드 · 화면 읽기가 새 질문에서 이어진다 */
export function useSteps<T extends HTMLElement>(start: number) {
  const [step, setStep] = useState(start);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const head = useRef<T>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    const body = head.current?.closest(".s6-body");
    if (body) body.scrollTop = 0;
    head.current?.focus({ preventScroll: true });
  }, [step]);
  const go = (to: number) => {
    clearTimeout(timer.current);
    setStep(to);
  };
  /** 0.42초 뒤 저절로 넘어간다 */
  const goSoon = (to: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStep(to), AUTO_NEXT_MS);
  };
  return { step, go, goSoon, head };
}

/** 위 줄 · 아래 단추까지 덮는 것(알림 · 창)을 본문이 아니라 화면 틀에 그린다. findFrame은 틀 안의 요소나 틀 바로 뒤에 둔 요소에 단다 */
export function useInFrame() {
  const [frame, setFrame] = useState<Element | null>(null);
  const findFrame = useCallback((el: Element | null) => {
    if (el) setFrame(el.closest(".s6-frame") ?? el.parentElement?.querySelector(".s6-frame") ?? null);
  }, []);
  return { findFrame, inFrame: (children: ReactNode) => frame && createPortal(children, frame) };
}
