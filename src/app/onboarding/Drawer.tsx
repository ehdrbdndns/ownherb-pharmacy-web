// 서랍: 휴대폰은 아래에서 올라오는 판, PC(1024px 이상)는 오른쪽 판. 원문 DS.drawer(side bottom · '닫기' 단추)를 옮김.
// 열리면 제목으로 초점, Esc · [닫기] · 바깥(어둡게 덮은 곳)을 누르면 닫고 연 단추로 초점을 돌려준다.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "../../ui";

export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    headingRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      // 초점이 판 밖으로 나가지 않게 (Tab · Shift+Tab 돌기)
      if (e.key === "Tab" && panelRef.current) {
        const items = [...panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), [tabindex='-1']")];
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, []);

  return (
    <div className="drawer-layer">
      <div className="drawer-scrim" aria-hidden="true" onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby={id} ref={panelRef}>
        <h2 id={id} className="drawer-title" tabIndex={-1} ref={headingRef}>
          {title}
        </h2>
        <div className="drawer-body">{children}</div>
        <div className="drawer-foot">
          <Button variant="secondary" block onClick={onClose}>
            닫기
          </Button>
        </div>
      </div>
    </div>
  );
}
