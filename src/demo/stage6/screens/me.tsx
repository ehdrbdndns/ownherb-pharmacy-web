// 6단계 모음 — 내 정보 (티켓 #142). 상태 이름 = 원문을 잰 이름(stage6-notes/shots). me-big*은 주소에 ?big=1을 붙여 연다.
import { useState } from "react";
import { MeView } from "../../../app/stage6/me/MeView";
import { setTextSize } from "../../../design/textSize";
import { demoCustomer as f } from "../fixtures";
import type { GalleryScreen } from "../types";

function Me({ alerts = f.consents.alerts, healthApp = false, big = false, ask = false }: { alerts?: boolean; healthApp?: boolean; big?: boolean; ask?: boolean }) {
  const [v, set] = useState({ alerts, healthApp, bigText: big, ask });
  return (
    <MeView
      name={f.customer.name}
      phoneLast4={f.customer.phoneLast4}
      age={f.age}
      store={f.store}
      pharmacist={f.pharmacist}
      firstVisit={f.firstVisit}
      alerts={v.alerts}
      bigText={v.bigText}
      healthApp={v.healthApp}
      onAlerts={(x) => set({ ...v, alerts: x })}
      onHealthApp={(x) => set({ ...v, healthApp: x })}
      onBigText={(x) => {
        set({ ...v, bigText: x });
        setTextSize(x ? "large" : "normal");
      }}
      onOpenConsents={() => {}}
      onConfirmConsents={v.ask ? () => set({ ...v, ask: false }) : undefined}
    />
  );
}

export default {
  title: "내 정보",
  states: [
    { id: "me-default", name: "처음 모습", element: <Me /> },
    { id: "me-consent-card", name: "동의 확인 칸 있음", element: <Me ask /> },
    { id: "me-toggles-flipped", name: "알림 끔 · 건강 앱 켬", element: <Me alerts={false} healthApp /> },
    { id: "me-big", name: "글자 크게 (?big=1)", element: <Me big /> },
    { id: "me-big-consent-card", name: "글자 크게 · 동의 확인 칸 (?big=1)", element: <Me big ask /> },
  ],
} satisfies GalleryScreen;
