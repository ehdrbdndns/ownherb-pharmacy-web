// 6단계 모음 — 지금 컨디션 (티켓 #143). id = 원문을 잰 상태 이름. condition-big은 ?big=1로 연다.
import { Condition, ConditionDone } from "../../../app/stage6/condition";
import { demoCustomer, variants, type Stage6Fixture } from "../fixtures";
import type { GalleryScreen } from "../types";

const none = () => {};
const open = (f: Stage6Fixture, start?: number[]) => <Condition discomforts={f.discomforts} onSend={async () => {}} onHome={none} onProgress={none} start={start} />;

export default {
  title: "지금 컨디션",
  states: [
    { id: "condition-empty", name: "고르기 전 · 기록하기 막힘", element: open(demoCustomer) },
    { id: "condition-picked", name: "모두 고름", element: open(demoCustomer, [5, 1]) },
    { id: "condition-four", name: "불편 넷", element: open(variants.four) },
    { id: "condition-done", name: "기록 뒤", element: <ConditionDone discomforts={demoCustomer.discomforts} scores={[5, 1]} onHome={none} onProgress={none} /> },
    { id: "condition-big", name: "글자 크게 (?big=1로)", element: open(demoCustomer, [5, 1]) },
  ],
} satisfies GalleryScreen;
