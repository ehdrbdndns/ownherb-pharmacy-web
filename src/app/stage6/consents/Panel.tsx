// 아래에서 올라온 판 (티켓 #142): 철회 창 · 서랍이 같이 쓴다. 어두운 막을 누르거나 Esc면 닫힌다.
// 키보드: 열리면 안으로 초점, Tab은 판 안에서만 돌고, 닫히면 눌렀던 단추로 돌아간다 (눈에 보이는 모양은 그대로).
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

export function Panel({ kind, label, onClose, children }: { kind: "sheet" | "drawer"; label: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    (box.current!.querySelector<HTMLElement>("[data-first-focus]") ?? box.current!).focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") return onClose();
    if (e.key !== "Tab") return;
    const all = [...box.current!.querySelectorAll("button")];
    const [first, last] = [all[0], all[all.length - 1]];
    const at = document.activeElement;
    if (e.shiftKey ? at === first || at === box.current : at === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };

  return (
    <div className="s6-consents-veil" data-kind={kind} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="s6-consents-panel" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}>
        {children}
      </div>
    </div>
  );
}
