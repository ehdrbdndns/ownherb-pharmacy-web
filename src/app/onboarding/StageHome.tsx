// 2단계 홈 (이슈 #120 → #123 → #124 → #126): 앱 연결 뒤, 복약 문서가 생기기 전까지. 어느 단계인지는 rules/booking.ts homeStage. 틀은 탭 넷(Frame · tabs.ts).
//   예약 없음(처음 · 취소 뒤) → NoBookingHome: 같은 틀에 '아직 예약이 없어요' + '상담 예약하기' 칸(네이버 예약으로, #124 · ADR 0003).
//   원문 A 2단계 홈 모양 그대로, 가운데 정렬: 작은 OWNHERB(로고 링크) → OOO 님 → 큰 명조 제목 → 아주 큰 시각
//   → '첫 상담 · 현대백화점 판교점' → 밑줄 링크 '네이버 예약에서 바꾸기 · 취소' → '상담 전 체크하기' 칸 → 맨 아래 작은 안내
//   confirmed → '오늘 상담이 있어요' · '상담까지 n일'. 예약은 네이버 예약으로만 받아(ADR 0003) 확정된 예약만 읽는다 — 확정 전 단계는 없다.
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18621~18625 (ap73 홈) · B-8 모양 :58061~58087 · 문구 :58319~58321
// 원문과 다른 점: '상담 전' 꼬리표 · 날짜 줄 · 알림 카드 · 머리 로고 줄은 원문 A처럼 뺐다.
//   조제 보류 카드는 원문 2단계 홈에 없어 넣지 않는다 (2026-12-16 사용자 — 6단계 홈에만 있다). 방문 전 확인 카드는 어디에도 두지 않는다 (2026-12-16 사용자).
//   위아래: 원문은 머리는 위, 체크 칸 · 안내는 화면 아래로 민다(.ap151 margin-top:auto N:58064). 우리는 예약 없는 홈처럼 한 묶음으로 가운데에 모은다 (사용자 결정 2026-12-18).
import type { Booking } from "../../api/types";
import { daysUntil, homeStage } from "../../rules/booking";
import { BookSlot } from "../booking/BookSlot";
import { CheckSlot } from "../check/CheckSlot";
import { Logo } from "../Logo";
import { NAVER_CHANGE_TEXT, NaverLink } from "../NaverLink";
import "./onboarding.css";

export const STAGE_PLACE = "첫 상담 · 현대백화점 판교점";
// 원문 :18625의 '숨쉬기 어렵거나 가슴이 아프면 바로 119에 연락하세요.'는 뺀다 (사용자 결정 2026-12-18)
export const SAFETY_NOTE = "진단이 아닌 상담 참고용이에요.";

function title(booking: Booking, now: Date) {
  const n = daysUntil(booking, now);
  return n <= 0 ? "오늘 상담이 있어요" : `상담까지 ${n}일`;
}

/** name = 연결한 사람 이름 (예약이 아이 · 다른 분 것이어도 인사는 앱 쓰는 사람에게 — NoBookingHome과 같다) */
export function StageHome({ name, bookings, now }: { name: string; bookings: Booking[]; now: Date }) {
  const stage = homeStage(bookings, now);
  if (stage.kind !== "confirmed") return null;
  const { booking } = stage;

  return (
    // 머리 · 체크 칸 · 안내를 한 묶음으로 화면 가운데에 — 예약 없는 홈과 같다 (사용자 결정 2026-12-18, 원문 .ap151 margin-top:auto와 다름)
    <div className="stage stage--center" data-testid="stage-home">
      <header className="stage-hero glow-host" data-testid="stage-confirmed">
        <Logo short className="stage-wm" />
        <p className="stage-name">{name} 님</p>
        <h1 className="glow">{title(booking, now)}</h1>
        <p className="stage-when">{booking.time}</p>
        {/* '상담까지 n일'이 날짜를 말한다 */}
        <p className="stage-place">{STAGE_PLACE}</p>
        {/* 원문 :18624처럼 늘 보인다 (바꾸기 · 취소 가능 여부는 네이버 예약이 정한다) */}
        <NaverLink className="stage-change">{NAVER_CHANGE_TEXT}</NaverLink>
      </header>
      <CheckSlot where="confirmed" />
      <p className="stage-note stage-safety">{SAFETY_NOTE}</p>
    </div>
  );
}

/**
 * 예약 없는 홈 (#124): 연결 · 동의 뒤 예약이 없을 때 · 예약이 취소된 뒤.
 * 2단계 홈과 같은 틀(단, 묶음을 화면 가운데에 — 2026-12-16 사용자 '전처럼 중간이 이쁘다'): 작은 OWNHERB → OOO 님 → 큰 명조 '아직 예약이 없어요' → '상담 예약하기' 칸(네이버 예약) → 안내.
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
