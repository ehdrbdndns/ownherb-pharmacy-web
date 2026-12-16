// 2단계 홈 (이슈 #120 → #123 → #124 → #126): 앱 연결 뒤, 복약 문서가 생기기 전까지. 어느 단계인지는 rules/booking.ts homeStage. 틀은 탭 넷(Frame · tabs.ts).
//   예약 없음(처음 · 취소 뒤) → NoBookingHome: 같은 틀에 '아직 예약이 없어요' + '상담 예약하기' 칸(네이버 예약으로, #124 · ADR 0003).
//   원문 A 2단계 홈 모양 그대로, 가운데 정렬: 작은 OWNHERB(로고 링크) → OOO 님 → 큰 명조 제목 → 아주 큰 시각
//   → '첫 상담 · 현대백화점 판교점' → 밑줄 링크 '네이버 예약에서 바꾸기 · 취소' → '상담 전 체크하기' 칸 → 맨 아래 작은 안내(119)
//   approved → '오늘 상담이 있어요' · '상담까지 n일'. 예약은 네이버 예약으로만 받으니(ADR 0003) 승인 전 단계는 없다.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18621~18625 (ap73 홈) · B-8 모양 :58061~58087 · 문구 :58319~58321
// 원문과 다른 점: '상담 전' 꼬리표 · 날짜 줄 · 알림 카드 · 머리 로고 줄은 원문 A처럼 뺐다.
//   조제 보류 카드는 원문 2단계 홈에 없어 넣지 않는다 (2026-12-16 사용자 — 6단계 홈에만 있다). 방문 전 확인 카드는 어디에도 두지 않는다 (2026-12-16 사용자).
//   위아래: 원문처럼 머리는 위, 체크 칸 · 119 안내는 화면 아래로 민다 (원문 .ap151 margin-top:auto N:58067).
import type { Booking } from "../../api/types";
import { daysUntil, homeStage, nextBookings } from "../../rules/booking";
import { BookSlot } from "../booking/BookSlot";
import { CheckSlot } from "../check/CheckSlot";
import { Logo } from "../Logo";
import { NaverLink } from "../NaverLink";
import "./onboarding.css";

export const STAGE_PLACE = "첫 상담 · 현대백화점 판교점";
export const SAFETY_NOTE = "진단이 아닌 상담 참고용이에요. 숨쉬기 어렵거나 가슴이 아프면 바로 119에 연락하세요.";
/** 예약 바꾸기 · 취소 링크 글 (원문 :18624) — 네이버 예약으로 보낸다 */
export const NAVER_CHANGE_TEXT = "네이버 예약에서 바꾸기 · 취소";

function title(booking: Booking, now: Date) {
  const n = daysUntil(booking, now);
  return n <= 0 ? "오늘 상담이 있어요" : `상담까지 ${n}일`;
}

/** name = 연결한 사람 이름 (예약이 아이 · 다른 분 것이어도 인사는 앱 쓰는 사람에게 — NoBookingHome과 같다) */
export function StageHome({ name, bookings, now }: { name: string; bookings: Booking[]; now: Date }) {
  const stage = homeStage(bookings, now);
  if (stage.kind !== "approved") return null;
  const { booking } = stage;
  const canChange = nextBookings(bookings, now).length > 0; // 상담 시각이 지난 오늘(약 받기 전)에는 바꿀 예약이 없다

  return (
    <div className="stage" data-testid="stage-home">
      <header className="stage-hero glow-host" data-testid="stage-approved">
        <Logo short className="stage-wm" />
        <p className="stage-name">{name} 님</p>
        <h1 className="glow">{title(booking, now)}</h1>
        <p className="stage-when">{booking.time}</p>
        {/* '상담까지 n일'이 날짜를 말한다 */}
        <p className="stage-place">{STAGE_PLACE}</p>
        {canChange && <NaverLink className="stage-change">{NAVER_CHANGE_TEXT}</NaverLink>}
      </header>
      <CheckSlot where="approved" />
      <p className="stage-note stage-safety">{SAFETY_NOTE}</p>
    </div>
  );
}

/**
 * 예약 없는 홈 (#124): 연결 · 동의 뒤 예약이 없을 때 · 예약이 취소된 뒤.
 * 2단계 홈과 같은 틀(단, 묶음을 화면 가운데에 — 2026-12-16 사용자 '전처럼 중간이 이쁘다'): 작은 OWNHERB → OOO 님 → 큰 명조 '아직 예약이 없어요' → '상담 예약하기' 칸(네이버 예약) → 119 안내.
 */
export function NoBookingHome({ name }: { name: string }) {
  return (
    <div className="stage stage--center" data-testid="stage-home">
      <header className="stage-hero glow-host" data-testid="stage-none">
        <Logo short className="stage-wm" />
        <p className="stage-name">{name} 님</p>
        <h1 className="glow">아직 예약이 없어요</h1>
      </header>
      <BookSlot />
      <p className="stage-note stage-safety">{SAFETY_NOTE}</p>
    </div>
  );
}
