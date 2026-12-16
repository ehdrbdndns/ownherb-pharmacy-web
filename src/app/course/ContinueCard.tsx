// 이어서 받기 카드 (티켓 #117) — 약이 끝나기 3일 전 ~ 다 드신 뒤 14일 (규칙: src/rules/course/continueRules.ts).
// 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:1724-1725 (카드 · 수신 의사) · :59775-59810 (카드 글 · 받을게요 / 괜찮아요).
// 원문 단추 '맞춤 한약 이어서 받기'는 옛 다시 받기 흐름으로 가지만, 우리는 '맞춤 한약 이어서 받기'(GLOSSARY 맞춤 한약)로 웹 예약에 간다 (설계서 #102).
import { Link } from "react-router";
import { useApi } from "../../api/context";
import type { ContinueMarketing } from "../../api/types";
import type { ContinueWindow } from "../../rules/course/continueRules";
import { Button, Card } from "../../ui";
import { bookPath } from "../booking/flow";

function headline(w: ContinueWindow): string {
  if (w.kind === "after") return `다 드신 뒤 ${w.days}일`; // 홈 고리 · '복약이 끝났어요'와 같은 말 (원문 '다 드신 지 n일째'를 맞춤)
  return w.left === 0 ? "오늘 약이 끝나요" : `약이 ${w.left}일 뒤에 끝나요`;
}

/** 광고 수신(선택) 따로 묻기 — 기본은 안 받음, 안 받아도 이어 받기는 그대로. 다 드신 뒤(after)에는 '다 드시기 전에'를 뺀다 */
function MarketingAsk({ marketing, after, onChanged }: { marketing: ContinueMarketing; after: boolean; onChanged: () => void }) {
  const when = after ? "" : "다 드시기 전에 ";
  const api = useApi();
  if (marketing === "decline") return null;
  if (marketing === "agree") {
    return <p className="course-continue-ok">{when}앱 알림으로 이어 받는 방법을 보내 드려요 · '내 정보'에서 언제든 끌 수 있어요</p>;
  }
  const pick = async (agree: boolean) => {
    await api.course.setContinueMarketing(agree);
    onChanged();
  };
  return (
    <div className="course-continue-ask">
      <p className="course-continue-ask-title">
        {when}앱 알림으로 안내받기 <span className="course-continue-tag">(광고 · 선택)</span>
      </p>
      <p className="course-muted">
        이름 · 휴대폰 번호 · 관심 분야를 쓰고, 철회할 때까지 보관해요 (2년마다 다시 확인). 동의하지 않아도 이어 받기는 그대로 쓸 수 있어요.
      </p>
      <div className="ui-row">
        <Button variant="secondary" onClick={() => pick(true)}>
          받을게요
        </Button>
        <Button variant="quiet" onClick={() => pick(false)}>
          괜찮아요
        </Button>
      </div>
    </div>
  );
}

export function ContinueCard({
  window,
  marketing,
  hasBooking,
  onChanged,
}: {
  window: ContinueWindow;
  marketing: ContinueMarketing;
  /** 다음 상담 예약이 이미 있으면 예약 단추 대신 안내 글 */
  hasBooking: boolean;
  onChanged: () => void;
}) {
  return (
    <Card title="이어서 드시고 싶으세요?" className="course-continue" data-testid="continue-card">
      <p className="course-continue-head">{headline(window)}</p>
      <p>맞춤 한약을 이어서 받으려면 상담 예약을 먼저 잡아 주세요. 몸이 달라졌거나 불편했던 점이 있으면 한약사 상담이 먼저예요.</p>
      {hasBooking ? (
        <p className="course-muted">다음 상담 예약이 있어요. 예약 카드에서 시간을 확인해 주세요.</p>
      ) : (
        <Link to={bookPath()} className="ui-btn ui-btn--primary ui-btn--block">
          맞춤 한약 이어서 받기
        </Link>
      )}
      <MarketingAsk marketing={marketing} after={window.kind === "after"} onChanged={onChanged} />
    </Card>
  );
}
