export interface SkeletonScreenProps {
  /** 화면 읽기가 읽는 말 */
  label?: string;
  /** 카드 덩어리 수 */
  cards?: number;
}

/**
 * 뼈대 화면 — 불러오는 동안 제목 · 카드 자리를 회색 덩어리로 보여 준다 (설계서 #102 '로딩은 뼈대 화면').
 * 깜빡임 금지라 반짝이거나 숨 쉬는 움직임이 없다. 덩어리는 화면 읽기에서 숨기고 '불러오는 중'만 읽는다.
 */
export function SkeletonScreen({ label = "불러오는 중", cards = 2 }: SkeletonScreenProps) {
  return (
    <div className="ui-skeleton" role="status" aria-busy="true" aria-label={label}>
      <div aria-hidden="true">
        <div className="ui-skeleton-block ui-skeleton-title" />
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="ui-skeleton-card">
            <div className="ui-skeleton-block ui-skeleton-line" />
            <div className="ui-skeleton-block ui-skeleton-line ui-skeleton-line--short" />
          </div>
        ))}
      </div>
    </div>
  );
}
