import { useId, type ReactNode } from "react";

export type NoticeTone = "info" | "ok" | "warn" | "danger";

/** 종류마다 아이콘 + 글. 색만으로 종류를 전하지 않는다 (설계서 #102 사용자 이야기 64). */
const TONE: Record<NoticeTone, { word: string; icon: string }> = {
  info: { word: "알림", icon: "i" },
  ok: { word: "완료", icon: "✓" },
  warn: { word: "주의", icon: "!" },
  danger: { word: "중요", icon: "!!" },
};

export interface NoticeProps {
  tone?: NoticeTone;
  title: string;
  children?: ReactNode;
  /** 할 일 단추 (Button) */
  action?: ReactNode;
  className?: string;
}

/** 안내 칸 — 그 화면의 사실 하나(거절 · 만료 까닭 · 경보 …). 왼쪽 굵은 선 + 아이콘 + 종류 글 + 제목. 서버가 보내는 '알림 카드 목록'은 없다 (#123). */
export function Notice({ tone = "info", title, children, action, className }: NoticeProps) {
  const id = useId();
  const t = TONE[tone];
  return (
    <article className={["ui-notice", `ui-notice--${tone}`, className].filter(Boolean).join(" ")} aria-labelledby={id}>
      <span className="ui-notice-icon" aria-hidden="true">
        {t.icon}
      </span>
      <div className="ui-notice-body">
        <h3 id={id} className="ui-notice-title">
          <span className="ui-notice-tone">{t.word}</span>
          <span className="ui-visually-hidden">:</span> {title}
        </h3>
        {children && <div className="ui-notice-text">{children}</div>}
        {action && <div className="ui-notice-action">{action}</div>}
      </div>
    </article>
  );
}
