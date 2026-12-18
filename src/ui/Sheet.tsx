// 아래에서 올라오는 확인 칸 (원문 화면 안 확인 칸 f3-sv · 서랍 DS.drawer — #135). 체크의 '여기까지 보낼까요?' · '자녀분 상담으로 바꿀까요?' · 선택 동의 서랍이 함께 쓴다.
// 열리면 첫 단추(autoFocus를 준 것)로 초점, Esc는 닫기(onClose). 바탕을 눌러도 닫힌다.
import { useEffect, useId, type ReactNode } from "react";

export interface SheetProps {
  title: string;
  /** 제목 아래 설명 한 줄 */
  text?: ReactNode;
  onClose: () => void;
  /** 단추 · 내용 */
  children: ReactNode;
}

export function Sheet({ title, text, onClose, children }: SheetProps) {
  const id = useId();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="ui-sheet" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ui-sheet-box" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={text ? `${id}-d` : undefined}>
        <h2 id={`${id}-t`} className="ui-sheet-title">
          {title}
        </h2>
        {text && (
          <p id={`${id}-d`} className="ui-sheet-text">
            {text}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
