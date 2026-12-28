// 카카오톡으로 오는 모양 미리 보기 (원문 .f36-kk · kakaoBubble :62972-62978). 실제 글은 서버의 알림톡 템플릿이다.
// 사용자 결정(2026-12-28): 여기서 누른 단추는 기록하지 않는다 (원문은 시연용이라 기록한다).
import { useEffect, useRef } from "react";
import type { AlarmGuardian, CourseStore } from "../../../api/stage6";
import { kakaoMessage, kakaoSender, type AlarmRow } from "../../../rules/stage6/alarm";
import image from "../../brand/kakao-dose-time.png";

export function ChatPreview({ name, guardian, row, store, date, onClose, onPress }: { name: string; guardian: AlarmGuardian | null; row: AlarmRow; store: CourseStore; date: string; onClose: () => void; onPress: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    box.current!.querySelector("button")!.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);
  const sender = kakaoSender(store);
  const [y, m, d] = date.split("-").map(Number);

  return (
    <div
      ref={box}
      className="s6-chat"
      role="dialog"
      aria-modal="true"
      aria-label="카카오톡으로 오는 모양 미리 보기"
      onKeyDown={(e) => {
        if (e.key === "Escape") return onClose();
        if (e.key !== "Tab") return;
        const all = [...box.current!.querySelectorAll("button")];
        const next = all[(all.indexOf(document.activeElement as HTMLButtonElement) + (e.shiftKey ? -1 : 1) + all.length) % all.length];
        e.preventDefault();
        next.focus();
      }}
    >
      <div className="s6-chat-top">
        <button type="button" aria-label="닫기" onClick={onClose}>
          ‹
        </button>
        <b>{sender}</b>
      </div>
      <div className="s6-chat-body">
        <small>
          {y}년 {m}월 {d}일
        </small>
        <div className="s6-chat-bubble">
          <div>알림톡 도착</div>
          <img src={image} alt="약 드실 시간이에요" />
          <p>{kakaoMessage({ name, guardian, row, sender }).join("\n\n")}</p>
          <div className="s6-chat-buttons">
            <button type="button" onClick={onPress}>
              먹었어요 기록하기
            </button>
            <button type="button" onClick={onPress}>
              10분 뒤 다시 알림
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
