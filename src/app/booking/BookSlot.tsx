// '상담 예약하기' 칸 (이슈 #124): 예약 없는 홈 · 상담 탭에 둔다. 누르면 네이버 예약(새 탭 · ADR 0003).
// 홈의 '상담 전 체크하기' 칸(check/CheckSlot.tsx)과 같은 모양 · 같은 번짐(.home-check.glow-box), 칸 전체가 단추. 보조 설명 줄은 없다 (2026-12-15 사용자).
import { NaverLink } from "../NaverLink";
import "../check/check.css";

export function BookSlot() {
  return (
    <NaverLink className="home-check home-check--center glow-box" testid="book-slot">
      <span className="home-check-title">상담 예약하기</span>
    </NaverLink>
  );
}
