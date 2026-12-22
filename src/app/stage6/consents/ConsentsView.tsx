// 6단계 동의 내역 (티켓 #142). 원문 raw/assignment/v3/ownherb-pharmacy-v13.37R.html
// 목록 :6394-6399 · :6423 · 저장 · 철회 규칙 :6433-6438 · 자세히 / 바뀐 기록 서랍 :48285-48322 · 철회 창 :48325-48334
// 저장된 동의와 기록은 밖에서 받고, 저장 전 바꾼 것만 화면이 들고 있다. 저장이 끝난 동의 · 기록을 다시 넘겨주는 일은 부르는 쪽 몫.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FootButton, S6Frame, S6Toast } from "..";
import { changeConsent, consentItemsFor, CONSENT_ITEMS, type ConsentChanges, type ConsentItem, type ConsentKey, type Consents } from "../../../rules/stage6/consents";
import { errorMessage } from "../../../api/errors";
import type { ConsentRecord } from "../../../api/stage6";
import { Panel } from "./Panel";
import "./consents.css";
import "./consents.tokens.css";

type Open = { kind: "withdraw" | "detail"; key: ConsentKey } | { kind: "history" };

export interface ConsentsViewProps {
  consents: Consents;
  /** 새것부터. 여섯까지만 보인다 */
  history: ConsentRecord[];
  /** 실패하면 던진다 — 바꾼 것은 그대로 남고 까닭이 뜬다 */
  onSave: (changes: ConsentChanges) => void | Promise<void>;
  /** 들어온 탭(내 정보)으로 */
  onBack: () => void;
  /** 처음부터 이 모습으로 그린다 — 모음에서 상태를 하나씩 볼 때만 */
  start?: { changes?: ConsentChanges; open?: Open; justSaved?: boolean };
}

const TOAST_MS = 2200; // 원문 toast :2855
const itemOf = (key: ConsentKey) => CONSENT_ITEMS.find((x) => x.key === key)!;

export function ConsentsView({ consents, history, onSave, onBack, start }: ConsentsViewProps) {
  const [changes, setChanges] = useState<ConsentChanges>(start?.changes ?? {});
  const [open, setOpen] = useState<Open | null>(start?.open ?? null);
  const [savedCount, setSavedCount] = useState(start?.justSaved ? 1 : 0);
  const [toast, setToast] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 창과 알림은 위 줄 · 아래 단추까지 덮으므로 본문이 아니라 틀에 그린다
  const [frame, setFrame] = useState<Element | null>(null);
  const findFrame = useCallback((el: Element | null) => {
    if (el) setFrame(el.closest(".s6-frame"));
  }, []);

  useEffect(() => {
    if (!savedCount) return;
    setToast(true);
    const t = setTimeout(() => setToast(false), TOAST_MS);
    return () => clearTimeout(t);
  }, [savedCount]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [error]);

  const now = { ...consents, ...changes };
  const count = Object.keys(changes).length;
  const records = history.slice(0, 6);
  const withdrawing = open?.kind === "withdraw";
  const close = () => setOpen(null);
  const flip = (key: ConsentKey) => !saving && (now[key] ? setOpen({ kind: "withdraw", key }) : setChanges(changeConsent(consents, changes, key, true)));
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(changes);
      setChanges({});
      setError(null);
      setSavedCount((n) => n + 1);
    } catch (e) {
      setToast(false);
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <S6Frame
      pad="consents"
      title="정보 동의 관리"
      onBack={onBack}
      foot={
        <FootButton ready={count > 0 && !saving} onClick={save}>
          변경 {count}개 저장
        </FootButton>
      }
    >
      <div className="s6-consents" ref={findFrame} data-withdrawing={withdrawing || undefined}>
        {/* 원문은 평소 숨기는 두 줄이 철회 창이 떠 있는 동안 드러나고 줄도 높아진다 — 고치지 않고 그대로 (:61210) */}
        {withdrawing && (
          <>
            <p className="s6-consents-help">필수 항목은 여기서 철회할 수 없어요. 매장이나 전화로 요청하면 처리해요.</p>
            <p className="s6-consents-hint">
              <b>민감정보</b> = 건강처럼 특별히 조심해 다루는 정보예요
            </p>
          </>
        )}
        <ul>
          {consentItemsFor(consents).map((item) => (
            <Row key={item.key} item={item} on={!!now[item.key]} onFlip={() => flip(item.key)} onMore={() => setOpen({ kind: "detail", key: item.key })} />
          ))}
        </ul>
        <button type="button" className="s6-consents-history" aria-haspopup="dialog" onClick={() => setOpen({ kind: "history" })}>
          바뀐 기록 {records.length}건 보기
        </button>
      </div>
      {frame &&
        createPortal(
          <>
            {toast && <S6Toast>저장했어요 · 통계·알림에 바로 반영돼요</S6Toast>}
            {error && <S6Toast>{error}</S6Toast>}
            {open?.kind === "withdraw" && (
              <WithdrawSheet
                item={itemOf(open.key)}
                onKeep={close}
                onWithdraw={() => {
                  setChanges(changeConsent(consents, changes, open.key, false));
                  close();
                }}
              />
            )}
            {open?.kind === "detail" && <Detail item={itemOf(open.key)} onClose={close} />}
            {open?.kind === "history" && (
              <Drawer title="바뀐 기록" onClose={close}>
                {records.length === 0 && <p>아직 바뀐 기록이 없어요.</p>}
                {records.map((r, i) => (
                  <div key={i} className="s6-consents-record">
                    {r.at && <b>{r.at}</b>}
                    <span>{r.text}</span>
                  </div>
                ))}
              </Drawer>
            )}
          </>,
          frame,
        )}
    </S6Frame>
  );
}

function Row({ item, on, onFlip, onMore }: { item: ConsentItem; on: boolean; onFlip: () => void; onMore: () => void }) {
  return (
    <li>
      <button type="button" className="s6-consents-row" aria-pressed={on} disabled={item.required} onClick={onFlip}>
        <span className="s6-consents-box" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5 9-10" />
          </svg>
        </span>
        <span className="s6-consents-text">
          <b>
            {item.required ? "필수" : "선택"} · {item.title}
          </b>
          {item.isNew && <em>새로 생김</em>}
          {item.sensitive && <em>민감정보</em>}
          {item.summary && <small>{item.summary}</small>}
        </span>
      </button>
      <button type="button" className="s6-consents-more" aria-haspopup="dialog" aria-label={`${item.title} 자세히 보기`} onClick={onMore}>
        자세히
      </button>
    </li>
  );
}

function WithdrawSheet({ item, onKeep, onWithdraw }: { item: ConsentItem; onKeep: () => void; onWithdraw: () => void }) {
  return (
    <Panel kind="sheet" label={`${item.title} 철회`} onClose={onKeep}>
      <b>{item.title} 철회</b>
      <p>{item.off}.</p>
      <div className="s6-consents-actions">
        <button type="button" className="s6-consents-keep" data-first-focus onClick={onKeep}>
          유지할게요
        </button>
        <FootButton ready onClick={onWithdraw}>
          철회하기
        </FootButton>
      </div>
    </Panel>
  );
}

const Detail = ({ item, onClose }: { item: ConsentItem; onClose: () => void }) => (
  <Drawer title={item.title} onClose={onClose}>
    <dl>
      <dt>항목</dt>
      <dd>{item.items}</dd>
      <dt>목적</dt>
      <dd>{item.why}</dd>
      <dt>보관</dt>
      <dd>{item.keep}</dd>
      <dt>동의 안 하면</dt>
      <dd>{item.off}</dd>
    </dl>
  </Drawer>
);

const Drawer = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
  <Panel kind="drawer" label={title} onClose={onClose}>
    <header>
      <h2>{title}</h2>
      <button type="button" className="s6-consents-x" aria-label="닫기" onClick={onClose}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </header>
    <div className="s6-consents-drawer-body">{children}</div>
    <footer>
      <button type="button" className="s6-consents-close" onClick={onClose}>
        닫기
      </button>
    </footer>
  </Panel>
);
