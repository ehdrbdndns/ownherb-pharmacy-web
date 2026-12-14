// 화면 안 알림 카드 목록 (예약 확정 · 시간 제안 · 거절 … 서버가 보내는 알림). [확인했어요]로 닫는다.
import { useApi } from "../api/context";
import type { NoticeCard } from "../api/types";
import { Button, Notice } from "../ui";

export function NoticeList({ notices, onChanged }: { notices: NoticeCard[]; onChanged: () => void }) {
  const api = useApi();
  if (!notices.length) return null;
  return (
    <section className="notice-list" aria-label="알림">
      {notices.map((n) => (
        <Notice
          key={n.id}
          tone={n.tone}
          title={n.title}
          action={
            <Button
              variant="quiet"
              onClick={async () => {
                await api.notices.dismiss(n.id);
                onChanged();
              }}
            >
              확인했어요
            </Button>
          }
        >
          {n.body && <p>{n.body}</p>}
        </Notice>
      ))}
    </section>
  );
}
