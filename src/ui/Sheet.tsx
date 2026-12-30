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
  /** 주면 서랍 꼴 (원문 DS.drawer): 제목 줄에 ✕ · 가운데만 스크롤 · 이 단추는 바닥에 붙음 · 아래에서 미끄러져 올라옴 */
  foot?: ReactNode;
}

export function Sheet({ title, text, onClose, children, foot }: SheetProps) {
  const id = useId();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  const lead = text && (
    <p id={`${id}-d`} className="ui-sheet-text">
      {text}
    </p>
  );
  if (foot)
    return (
      <div className="ui-sheet ui-sheet--drawer" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="ui-sheet-box" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={text ? `${id}-d` : undefined}>
          <header className="ui-sheet-head">
            <h2 id={`${id}-t`} className="ui-sheet-title">
              {title}
            </h2>
            <button type="button" className="ui-sheet-x" aria-label="닫기" onClick={onClose}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          <div className="ui-sheet-body">
            {lead}
            {children}
          </div>
          <div className="ui-sheet-foot">{foot}</div>
        </div>
      </div>
    );
  return (
    <div className="ui-sheet" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ui-sheet-box" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={text ? `${id}-d` : undefined}>
        <h2 id={`${id}-t`} className="ui-sheet-title">
          {title}
        </h2>
        {lead}
        {children}
      </div>
    </div>
  );
}
