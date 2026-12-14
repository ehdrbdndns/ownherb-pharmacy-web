// 홈의 상담 전 체크 카드 (#109): 확정 예약이 있을 때만. 시작 전 · 하던 중 · 보냄('체크를 보냈어요').
// '상담 전 체크' 탭도 같은 상태를 쓴다 (useCheckOpen).
import { Link } from "react-router";
import { useApiData } from "../../api/context";
import type { CheckStatus } from "../../api/types";
import { kstDate, kstTime } from "../../rules/date";
import { Card } from "../../ui";
import "./check.css";

export const CHECK_PATH = "/check";

/** '다른 분' 예약 안내 — 예약자(그분)의 휴대폰에서 체크한다 (GLOSSARY 예약자) */
export const elsewhereText = (name: string) => `${name}님 휴대폰으로 연결해 체크해요. 예약 확정 문자를 받은 그분 휴대폰에서 앱을 연결하면 상담 전 체크를 할 수 있어요.`;

/** 방문 전 '상담 전 체크' 탭을 보일지 — 이 기기에서 체크할 확정 예약이 있으면('다른 분' 예약만이면 안 보임) (보낸 뒤에도 방문 전까지는 그대로, N:1613) */
export function useCheckOpen(): boolean {
  const { data } = useApiData((api) => api.check.status());
  return !!data && data.state !== "no-booking" && data.state !== "elsewhere";
}

const sentText = (iso: string) => {
  const [, m, d] = kstDate(iso).split("-").map(Number);
  return `${m}월 ${d}일 ${kstTime(iso)}에 보냈어요`;
};

export function CheckCard() {
  const { data } = useApiData((api) => api.check.status());
  return data ? <CheckCardView status={data} /> : null;
}

function CheckCardView({ status }: { status: CheckStatus }) {
  if (status.state === "no-booking") return null;
  if (status.state === "elsewhere")
    return (
      <Card title="상담 전 체크" className="check-card" data-testid="check-card">
        <p className="check-card-desc">{elsewhereText(status.name)}</p>
      </Card>
    );
  if (status.state === "sent")
    return (
      <Card title="체크를 보냈어요" className="check-card" data-testid="check-card">
        <p className="check-card-desc">
          <span aria-hidden="true">✓ </span>
          {sentText(status.sentAt)}. 한약사가 상담 전에 미리 살펴봐요.
        </p>
      </Card>
    );
  const going = status.state === "in-progress";
  return (
    <Card title={going ? "상담 전 체크 · 하던 중" : "상담 전 체크"} className="check-card" data-testid="check-card">
      <p className="check-card-desc">
        {going ? "답한 곳까지 저장돼 있어요. 이어서 하면 돼요." : "상담 전에 몸 상태를 알려 주시면 한약사가 미리 살펴봐요. 약 3분이면 끝나요."}
      </p>
      <Link to={CHECK_PATH} className="ui-btn ui-btn--primary ui-btn--block">
        {going ? "이어서 하기" : "체크 시작하기"}
      </Link>
    </Card>
  );
}
