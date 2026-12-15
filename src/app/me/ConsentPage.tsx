// /me/consent — 앱 동의 화면 (내 정보의 '앱 동의' 한 줄에서 들어온다).
// 위에 필수 셋을 '필수 · 동의함' 글로 묶어 짧게(바꿀 수 없다), 아래 선택 다섯은 켜고 끄는 스위치(api.link.updateOptional — 동작은 그대로).
// 줄마다 이름 한 줄 · 짧은 설명 한 줄. 줄(또는 ›)을 누르면 아래로 법정 고지(항목 · 기간 · 동의하지 않으면 · 근거)가 펼쳐진다 — 고지 문구는 rules/check/consent.ts 그대로.
import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useApi, useApiData } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { AppOptKey } from "../../api/types";
import { APP_CONS, APP_CONS_RETRACT, type AppConsItem } from "../../rules/check/consent";
import { SkeletonScreen, Switch } from "../../ui";
import { ConsentDetailTable } from "../check/screens";
import "../check/check.css";
import "./me.css";

export const CONSENT_PATH = "/me/consent";

/** 동의 한 줄: 왼쪽 = 이름 (+ 짧은 설명) + › (누르면 자세히), 오른쪽 = 스위치(선택) 또는 아무것도 없음(필수) */
function ConsentLine({ item, open, onToggle, control, showDesc }: { item: AppConsItem; open: boolean; onToggle: () => void; control?: ReactNode; showDesc: boolean }) {
  const id = useId();
  const nameId = `${id}-name`;
  const descId = `${id}-desc`;
  const detailId = `${id}-detail`;
  return (
    <li className="consent-line" data-testid={`consent-${item.k}`}>
      <div className="consent-line-head">
        <button type="button" className="consent-expander" aria-expanded={open} aria-controls={open ? detailId : undefined} aria-labelledby={nameId} aria-describedby={showDesc && item.brief ? descId : undefined} onClick={onToggle}>
          <span className="consent-text">
            <span id={nameId} className="consent-name">
              {item.t}
            </span>
            {showDesc && item.brief && (
              <span id={descId} className="consent-desc">
                {item.brief}
              </span>
            )}
          </span>
          <span className="consent-chevron" aria-hidden="true">
            ›
          </span>
        </button>
        {control}
      </div>
      {open && (
        <div id={detailId} className="check-detail consent-detail">
          <ConsentDetailTable item={item} />
        </div>
      )}
    </li>
  );
}

export function ConsentPage() {
  const api = useApi();
  const { data, reload } = useApiData(async (a) => ({ consent: await a.link.consent() }));
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const back = (
    <Link to="/me" className="ui-btn ui-btn--quiet consent-back">
      ‹ 내 정보
    </Link>
  );
  if (!data) return <SkeletonScreen label="앱 동의를 불러오는 중" />;
  const { consent } = data;
  if (!consent)
    return (
      <section className="consent">
        {back}
        <h1>앱 동의</h1>
        <p className="consent-note">아직 앱 동의를 하지 않았어요. 앱을 연결할 때 한 번 받아요.</p>
      </section>
    );

  const flip = async (k: AppOptKey, t: string) => {
    setError("");
    try {
      const next = !consent.opt[k];
      await api.link.updateOptional({ [k]: next });
      setMessage(`${t}: ${next ? "동의로" : "동의 안 함으로"} 바꿨어요`);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const toggle = (k: string) => setOpenKey((cur) => (cur === k ? null : k));

  return (
    <section className="consent">
      {back}
      <h1>앱 동의</h1>

      <section className="consent-group" aria-labelledby="consent-req-h">
        <h2 id="consent-req-h" className="consent-h">
          필수 · 동의함
        </h2>
        <p className="consent-note">앱을 쓰는 동안 유지돼요. 바꿀 수 없어요.</p>
        <ul className="consent-list">
          {APP_CONS.filter((c) => c.req).map((c) => (
            <ConsentLine key={c.k} item={c} open={openKey === c.k} onToggle={() => toggle(c.k)} showDesc={false} />
          ))}
        </ul>
      </section>

      <section className="consent-group" aria-labelledby="consent-opt-h">
        <h2 id="consent-opt-h" className="consent-h">
          선택
        </h2>
        <ul className="consent-list">
          {APP_CONS.filter((c) => !c.req).map((c) => (
            <ConsentLine
              key={c.k}
              item={c}
              open={openKey === c.k}
              onToggle={() => toggle(c.k)}
              showDesc
              control={<Switch checked={consent.opt[c.k as AppOptKey]} onChange={() => flip(c.k as AppOptKey, c.t)} aria-label={c.t} />}
            />
          ))}
        </ul>
      </section>

      <p className="check-note" role="status">
        {message}
      </p>
      {error && (
        <p className="booking-error" role="alert">
          {error}
        </p>
      )}
      <p className="check-note">{APP_CONS_RETRACT}</p>
    </section>
  );
}
