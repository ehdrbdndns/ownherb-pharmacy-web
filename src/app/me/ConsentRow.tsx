// 내 정보의 '앱 동의' 한 줄 (#109 → 흔한 앱 모양): 이름 · 짧은 상태(선택 n / 5) · ›. 누르면 /me/consent.
import { Link } from "react-router";
import { useApiData } from "../../api/context";
import { APP_OPT } from "../../rules/check/consent";
import { CONSENT_PATH } from "./ConsentPage";

export function ConsentRow() {
  const { data } = useApiData(async (a) => ({ consent: await a.link.consent() }));
  if (!data) return null;
  const { consent } = data;
  const status = consent ? `선택 ${APP_OPT.filter((k) => consent.opt[k]).length} / ${APP_OPT.length}` : "아직 안 했어요";
  return (
    <Link to={CONSENT_PATH} className="me-row" data-testid="consent-row">
      <span className="me-row-name">앱 동의</span>
      <span className="me-row-status">{status}</span>
      <span className="me-row-chevron" aria-hidden="true">
        ›
      </span>
    </Link>
  );
}
