// 6단계 모음 — 상담 (티켓 #140). 상태 이름 = 원문을 잰 이름. 글자 크게: consult-big = consult-default?big=1, consult-big-herbs-open = consult-herbs-open?big=1.
import { ConsultView, type ConsultViewProps } from "../../../app/stage6/consult/ConsultView";
import { demoCustomer as d } from "../fixtures";
import type { GalleryScreen } from "../types";

const view = (p: Partial<ConsultViewProps> = {}) => (
  <ConsultView prescription={d.prescription} supplyDays={d.supplyDays} dose={{ times: "하루 2번", when: "아침 · 저녁 식후 30분" }} pharmacist={d.pharmacist} question={{ ...d.questions[0], askedOn: "9/20" }} store={d.store} onAsk={() => {}} {...p} />
);

export default {
  title: "상담",
  states: [
    { id: "consult-default", name: "탕 · 약재 접힘 · 답변 완료", element: view() },
    { id: "consult-herbs-open", name: "약재 펼침", element: view({ defaultHerbsOpen: true }) },
    { id: "consult-question-waiting", name: "답변 대기", element: view({ question: { id: "Q02", askedOn: "9/20", text: "하루 한 번 빼먹었어요. 두 번 먹어도 되나요?" } }) },
    { id: "consult-no-question", name: "문의 없음", element: view({ question: null }) },
    { id: "consult-not-tang", name: "탕 아님 (환)", element: view({ prescription: { ...d.prescription, form: "환" } }) },
    { id: "consult-before", name: "받은 처방 없음", element: view({ prescription: null, question: null }) },
  ],
} satisfies GalleryScreen;
