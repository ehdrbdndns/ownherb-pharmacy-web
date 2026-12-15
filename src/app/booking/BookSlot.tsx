// '상담 예약하기' 칸 (이슈 #124): 예약 없는 홈 · 상담 탭에 둔다. 누르면 날짜 · 시간 고르기(/book).
// 홈의 '상담 전 체크하기' 칸(check/CheckSlot.tsx)과 같은 모양 · 같은 번짐(.home-check.glow-box), 칸 전체가 단추. 보조 설명 줄은 없다 (2026-12-15 사용자).
import { Link } from "react-router";
import { bookPath } from "./flow";
import "../check/check.css";

export function BookSlot() {
  return (
    <Link to={bookPath()} className="home-check home-check--center glow-box" data-testid="book-slot">
      <span className="home-check-title">상담 예약하기</span>
    </Link>
  );
}
