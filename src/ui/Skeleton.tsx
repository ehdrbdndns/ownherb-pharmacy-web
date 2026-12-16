import { useEffect, useState } from "react";

export interface SkeletonScreenProps {
  /** 화면 읽기가 읽는 말 */
  label?: string;
  /** 카드 덩어리 수 */
  cards?: number;
}

/** 이만큼(ms) 안에 다 불러오면 덩어리를 아예 그리지 않는다 — 짧은 불러오기마다 회색 덩어리가 번쩍이지 않게 (QA 8) */
export const SKELETON_DELAY_MS = 200;

/**
 * 뼈대 화면 — 불러오는 동안 제목 · 카드 자리를 회색 덩어리로 보여 준다 (설계서 #102 '로딩은 뼈대 화면').
 * 깜빡임 금지라 반짝이거나 숨 쉬는 움직임이 없다. 덩어리는 화면 읽기에서 숨기고 '불러오는 중'만 읽는다.
 * 덩어리는 SKELETON_DELAY_MS 뒤에 나타난다 ('불러오는 중' 알림 자리는 처음부터 있다).
 */
export function SkeletonScreen({ label = "불러오는 중", cards = 2 }: SkeletonScreenProps) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), SKELETON_DELAY_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="ui-skeleton" role="status" aria-busy="true" aria-label={label}>
      {shown && (
        <div aria-hidden="true">
          <div className="ui-skeleton-block ui-skeleton-title" />
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="ui-skeleton-card">
              <div className="ui-skeleton-block ui-skeleton-line" />
              <div className="ui-skeleton-block ui-skeleton-line ui-skeleton-line--short" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
