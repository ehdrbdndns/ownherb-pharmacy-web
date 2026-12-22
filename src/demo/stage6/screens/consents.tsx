// 6단계 모음 — 동의 내역 (티켓 #142). 상태 이름 = 원문을 잰 이름(stage6-notes/shots). consents-big은 주소에 ?big=1을 붙여 연다.
import { useState } from "react";
import { ConsentsView, type ConsentsViewProps } from "../../../app/stage6/consents/ConsentsView";
import { CONSENT_ITEMS, type ConsentKey, type Consents } from "../../../rules/stage6/consents";
import { demoCustomer as f } from "../fixtures";
import type { GalleryScreen } from "../types";

/** 원문 시연 손님이 받은 동의 · 첫 기록 */
const demoConsents: Consents = { pi: f.consents.pi, health: f.consents.health, noti: f.consents.alerts, kakao: false, track: false, wear: false, mkt: false, hq: false };
const demoHistory = [{ text: "v1.0 동의 (필수 2 · 알림 · AI 미동의) · 네이버 예약" }];
const record = (key: string, on: boolean) => ({ at: "14:32", text: `${CONSENT_ITEMS.find((x) => x.key === key)!.title} · ${on ? "동의" : "철회"} · 카카오 질문 페이지` });

function Demo({ start, hq = false }: { start?: ConsentsViewProps["start"]; hq?: boolean }) {
  const [consents, setConsents] = useState<Consents>({ ...demoConsents, hq });
  const [history, setHistory] = useState<ConsentsViewProps["history"]>(hq ? [record("hq", true), ...demoHistory] : demoHistory);
  return (
    <ConsentsView
      consents={consents}
      history={history}
      start={start}
      onBack={() => {}}
      onSave={(changes) => {
        setConsents({ ...consents, ...changes });
        setHistory([...(Object.keys(changes) as ConsentKey[]).map((k) => record(k, !!changes[k])).reverse(), ...history]);
      }}
    />
  );
}

export default {
  title: "동의 내역",
  states: [
    { id: "consents", name: "처음 모습", element: <Demo /> },
    { id: "consents-changed", name: "선택 하나 켬 · 저장 전", element: <Demo start={{ changes: { hq: true } }} /> },
    { id: "consents-saved", name: "저장한 뒤 · 기록 2건 (알림 글은 2.2초)", element: <Demo hq start={{ justSaved: true }} /> },
    { id: "consents-withdraw", name: "철회 창", element: <Demo start={{ open: { kind: "withdraw", key: "noti" } }} /> },
    { id: "consents-withdrawn", name: "철회하기를 누른 뒤 · 저장 전", element: <Demo start={{ changes: { noti: false } }} /> },
    { id: "consents-detail", name: "자세히 서랍", element: <Demo start={{ open: { kind: "detail", key: "health" } }} /> },
    { id: "consents-history", name: "바뀐 기록 서랍", element: <Demo start={{ open: { kind: "history" } }} /> },
    { id: "consents-big", name: "글자 크게 (?big=1)", element: <Demo /> },
  ],
} satisfies GalleryScreen;
