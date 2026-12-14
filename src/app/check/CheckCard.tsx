// 홈의 상담 전 체크 카드 (#109): 확정 예약이 있을 때만. 시작 전 · 하던 중 · 보냄('체크를 보냈어요').
// '상담 전 체크' 탭도 같은 상태를 쓴다 (useCheckOpen).
import { Link } from "react-router";
import { useApiData } from "../../api/context";
import type { CheckStatus } from "../../api/types";
import { Card } from "../../ui";
import "./check.css";

export const CHECK_PATH = "/check";

/** 방문 전 '상담 전 체크' 탭을 보일지 — 확정된 예약이 있으면 (보낸 뒤에도 방문 전까지는 그대로, N:1613) */
export function useCheckOpen(): boolean {
  const { data } = useApiData((api) => api.check.status());
  return !!data && data.state !== "no-booking";
}

const sentText = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 9 * 3600e3);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}에 보냈어요`;
};

export function CheckCard() {
  const { data } = useApiData((api) => api.check.status());
  return data ? <CheckCardView status={data} /> : null;
}

function CheckCardView({ status }: { status: CheckStatus }) {
  if (status.state === "no-booking") return null;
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
