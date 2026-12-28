// 6단계 모음 — 상담 (티켓 #140). 상태 이름 = 원문을 잰 이름. 글자 크게는 ?big=1 (consult-default · consult-taking).
import { S6Shell } from "../../../app/stage6";
import { ConsultView, type ConsultViewProps } from "../../../app/stage6/consult/ConsultView";
import { demoCustomer as d, dosings } from "../fixtures";
import type { GalleryScreen } from "../types";

/** 원문 시연 손님은 다 드셨다 */
/** 원문 시연 손님의 조제일 · 답한 날 (v13.69R) */
const rx = { ...d.prescription, date: "2026-12-11" };
const asked = { ...d.questions[0], askedOn: "1/4", answer: { ...d.questions[0].answer!, at: "1/4 16:12" } };
const view = (p: Partial<ConsultViewProps> = {}) => (
  <ConsultView prescription={rx} supplyDays={d.supplyDays} dosing={d.dosing} finished pharmacist={d.pharmacist} question={asked} store={d.store} onAsk={() => {}} {...p} />
);
const taking = (p: Partial<ConsultViewProps> = {}) => view({ finished: false, ...p });
const hwan = { ...rx, form: "환" as const };

export default {
  title: "상담",
  states: [
    { id: "consult-default", name: "다 드심 · 복용법 접힘 · 답변 완료", element: view() },
    { id: "consult-fold-open", name: "다 드심 · 복용법 펼침", element: view({ defaultDoseOpen: true }) },
    { id: "consult-herbs-open", name: "약재 펼침", element: view({ defaultHerbsOpen: true }) },
    { id: "consult-question-waiting", name: "답변 대기", element: view({ question: { id: "Q02", askedOn: "9/20", text: "하루 한 번 빼먹었어요. 두 번 먹어도 되나요?" } }) },
    { id: "consult-no-question", name: "문의 없음", element: view({ question: null }) },
    { id: "consult-not-tang", name: "탕 아님 (환)", element: view({ prescription: hwan, dosing: dosings.hwan }) },
    { id: "consult-taking", name: "드시는 중 · 하루 두 번", element: taking() },
    { id: "consult-one", name: "하루 한 번", element: taking({ dosing: dosings.one }) },
    { id: "consult-three", name: "하루 세 번", element: taking({ dosing: dosings.three }) },
    { id: "consult-four", name: "하루 네 번", element: taking({ dosing: dosings.four }) },
    { id: "consult-taking-not-tang", name: "드시는 중 · 환", element: taking({ prescription: hwan, dosing: dosings.hwan }) },
    { id: "consult-no-dosing", name: "정한 복용법 없음", element: taking({ dosing: null }) },
    { id: "consult-before", name: "받은 처방 없음", element: view({ prescription: null, dosing: null, finished: false, question: null }) },
    { id: "consult-pc", name: "PC · 하루 네 번", wide: true, element: <S6Shell>{taking({ dosing: dosings.four })}</S6Shell> },
    { id: "consult-pc-finished", name: "PC · 다 드심", wide: true, element: <S6Shell>{view()}</S6Shell> },
  ],
} satisfies GalleryScreen;
