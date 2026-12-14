// '내 정보'의 앱 동의 칸 (#109): 필수 셋은 켠 채로 잠금, 선택 다섯은 바로 바꾼다 (api.link.updateOptional).
import { useState } from "react";
import { useApi, useApiData } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { AppOptKey } from "../../api/types";
import { Card, Checkbox } from "../../ui";
import { APP_CONS, APP_CONS_RETRACT } from "../../rules/check/consent";
import { ConsentDetail } from "./screens";
import "./check.css";

export function ConsentSettings() {
  const api = useApi();
  const { data, reload } = useApiData(async (a) => ({ consent: await a.link.consent() }));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (!data) return null;
  const { consent } = data;
  if (!consent)
    return (
      <Card title="앱 동의" className="consent-settings" data-testid="consent-settings">
        <p className="check-card-desc">아직 앱 동의를 하지 않았어요. 상담 전 체크를 시작할 때 한 번 받아요.</p>
      </Card>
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

  return (
    <Card title="앱 동의" className="consent-settings" data-testid="consent-settings">
      <p className="check-card-desc">필수 항목은 앱을 쓰는 동안 유지돼요. 선택 항목은 여기서 언제든 바꿀 수 있어요.</p>
      <ul className="check-consent">
        {APP_CONS.map((c) => (
          <li key={c.k} className="check-consent-item">
            {c.req ? (
              <Checkbox label={`[필수] ${c.t}`} description="동의함" checked disabled readOnly />
            ) : (
              <Checkbox label={`[선택] ${c.t}`} description={c.sub} checked={consent.opt[c.k as AppOptKey]} onChange={() => flip(c.k as AppOptKey, c.t)} />
            )}
            <ConsentDetail item={c} />
          </li>
        ))}
      </ul>
      <p className="check-note" role="status">
        {message}
      </p>
      {error && (
        <p className="booking-error" role="alert">
          {error}
        </p>
      )}
      <p className="check-note">{APP_CONS_RETRACT}</p>
    </Card>
  );
}
