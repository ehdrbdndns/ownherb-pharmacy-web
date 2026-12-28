// 6단계 모음 — 복용 시간 알림. 상태 이름 = 원문을 잰 이름. alarm-*-big은 주소에 ?big=1을 붙여 연다.
import { useState } from "react";
import type { AlarmSettings, Dosing, IntakeRecord } from "../../../api/stage6";
import { AlarmView, type AlarmViewProps } from "../../../app/stage6/alarm/AlarmView";
import { S6Shell } from "../../../app/stage6";
import { DEFAULT_ALARM } from "../../../rules/stage6/alarm";
import { demoCustomer as f, dosings } from "../fixtures";
import type { GalleryScreen } from "../types";

const guardian = { name: "김○○", relation: "딸", phone: "01000007710", agreedAt: "2026-09-20T10:00:00+09:00" };
/** 원문 시연 손님: 처음부터 켜져 있고 보호자가 있다 */
const ON: AlarmSettings = { ...DEFAULT_ALARM, on: true, guardian };
/** 14일치 기록, 답 없음 둘 */
const records = (d: Dosing): IntakeRecord[] =>
  Array.from({ length: 14 }, (_, i) => i + 1).flatMap((day) => d.slots.map(({ slot }) => ({ day, slot, result: (day === 6 && slot === "저녁") || (day === 11 && slot === "아침") ? ("no-answer" as const) : ("taken" as const) })));

type P = { alarm?: Partial<AlarmSettings>; dosing?: Dosing | null; done?: boolean; first?: boolean; start?: AlarmViewProps["start"] };
function Alarm({ alarm: a, dosing = f.dosing, done, first, start }: P) {
  const [alarm, set] = useState<AlarmSettings>({ ...ON, ...a });
  return (
    <AlarmView
      name={f.customer.name}
      store={f.store}
      dosing={dosing}
      alarm={alarm}
      intake={first || !dosing ? [] : records(dosing)}
      startDate={done ? f.startDate : first ? "2026-09-24" : "2026-09-20"}
      supplyDays={f.supplyDays}
      today={done ? f.today : first ? 1 : 5}
      now={new Date(start?.chat ? "2027-01-08T14:32:00+09:00" : f.now) /* 원문을 견줄 때 대화방에 찍히는 날 */}
      onChange={(c) => set((old) => ({ ...old, ...c }))}
      onBack={() => {}}
      start={start}
    />
  );
}
const pc = (p: P) => (
  <S6Shell>
    <Alarm {...p} />
  </S6Shell>
);
const GUARD = { to: "guardian" } as const;
const FIRST = { alarm: { on: false, guardian: null }, first: true } satisfies P;

export default {
  title: "복용 시간 알림",
  states: [
    { id: "alarm-first", name: "처음 — 꺼짐 · 보호자 없음 · 기록 없음", element: <Alarm {...FIRST} /> },
    { id: "alarm-on", name: "약을 다 드심", element: <Alarm done /> },
    { id: "alarm-off", name: "꺼짐", element: <Alarm done alarm={{ on: false }} /> },
    { id: "alarm-taking", name: "드시는 중", element: <Alarm /> },
    { id: "alarm-adjusted", name: "아침을 20분 늦춤", element: <Alarm alarm={{ manual: { 아침: "07:50" } }} /> },
    { id: "alarm-three", name: "하루 세 번", element: <Alarm dosing={dosings.three} /> },
    { id: "alarm-four", name: "하루 네 번", element: <Alarm dosing={dosings.four} /> },
    { id: "alarm-meals", name: "식사 · 잠 시각", element: <Alarm start={{ mode: "meals" }} /> },
    { id: "alarm-meals-four", name: "식사 · 잠 시각 (네 번)", element: <Alarm dosing={dosings.four} start={{ mode: "meals" }} /> },
    { id: "alarm-meals-moved", name: "아침 식사를 30분 당김", element: <Alarm alarm={{ meals: { ...ON.meals, breakfast: "07:30" } }} /> },
    { id: "alarm-guard", name: "보호자가 받음", element: <Alarm alarm={GUARD} /> },
    { id: "alarm-no-guard", name: "보호자 등록 전", element: <Alarm alarm={{ guardian: null }} /> },
    { id: "alarm-chat", name: "카카오톡으로 오는 모양", element: <Alarm start={{ chat: true }} /> },
    { id: "alarm-chat-guard", name: "카카오톡으로 오는 모양 (보호자께)", element: <Alarm alarm={GUARD} start={{ chat: true }} /> },
    { id: "alarm-guardian-new", name: "보호자 등록", element: <Alarm alarm={{ guardian: null }} start={{ mode: "guardian" }} /> },
    { id: "alarm-guardian-edit", name: "보호자 바꾸기 · 지우기", element: <Alarm alarm={GUARD} start={{ mode: "guardian" }} /> },
    { id: "alarm-no-dosing", name: "복용법이 아직 없음 — 켤 수 없다", element: <Alarm dosing={null} /> },
    { id: "alarm-taking-big", name: "글자 크게 (?big=1)", element: <Alarm /> },
    { id: "alarm-meals-big", name: "글자 크게 · 식사 시각 (?big=1)", element: <Alarm start={{ mode: "meals" }} /> },
    { id: "alarm-taking-pc", name: "PC", wide: true, element: pc({}) },
    { id: "alarm-meals-pc", name: "PC · 식사 시각", wide: true, element: pc({ start: { mode: "meals" } }) },
    { id: "alarm-guardian-pc", name: "PC · 보호자 등록", wide: true, element: pc({ alarm: { guardian: null }, start: { mode: "guardian" } }) },
    { id: "alarm-chat-pc", name: "PC · 카카오톡으로 오는 모양", wide: true, element: pc({ start: { chat: true } }) },
  ],
} satisfies GalleryScreen;
