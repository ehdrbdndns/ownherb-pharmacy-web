// 6단계 모음 — 내 경과 (티켓 #141). id = 원문을 잰 상태 이름. progress-big · progress-big-four는 ?big=1로 연다. 맨 아래 넷은 원문에 짝이 없는 상태.
import type { CourseAnswer } from "../../../api/stage6";
import { ProgressView } from "../../../app/stage6/progress/ProgressView";
import { demoCustomer, variants, type Stage6Fixture } from "../fixtures";
import type { GalleryScreen } from "../types";

const none = () => {};
const view = ({ discomforts, answers, checkDays, supplyDays, today, notes }: Stage6Fixture) => <ProgressView {...{ discomforts, answers, checkDays, supplyDays, today, notes }} onBack={none} onReserve={none} />;

const newOnly: Stage6Fixture = { ...variants.noAnswer, discomforts: demoCustomer.discomforts.slice(1) };
/** 점수 10 — 그래프에서 두 자리 숫자가 한 줄로 서는지 (#147). 점검 점수는 원문이 상담 날 점수에서 하나씩 내린 값 */
const ten: Stage6Fixture = {
  ...variants.twoPre,
  discomforts: variants.twoPre.discomforts.map((d, i) => (i ? { ...d, consult: 10 } : d)),
  answers: variants.twoPre.answers.map((a, i) => ({ ...a, scores: [a.scores[0], 9 - i] })),
};
const filled: CourseAnswer = { kind: "check-in", day: 7, scores: [9, 4], overall: "worse", onTime: "mostly", safety: { new: false, dia: false, med: false }, missed: { day: 3, scores: [8, 2] } };

export default {
  title: "내 경과",
  states: [
    { id: "progress-default", name: "다 드신 뒤 · 점검 셋 모두 답함", element: view(demoCustomer) },
    { id: "progress-no-answer", name: "점검 답 없음 (2일째)", element: view(variants.noAnswer) },
    { id: "progress-partial", name: "일부 답함 · 다음 · 아직 (5일째)", element: view(variants.taking) },
    { id: "progress-missed", name: "7일째를 놓침 (9일째)", element: view(variants.missed) },
    { id: "progress-one", name: "불편 하나", element: view(variants.one) },
    { id: "progress-two-pre", name: "둘 다 상담 전 점수 있음", element: view(variants.twoPre) },
    { id: "progress-ten", name: "상담 날 점수 10", element: view(ten) },
    { id: "progress-three", name: "불편 셋", element: view(variants.three) },
    { id: "progress-four", name: "불편 넷", element: view(variants.four) },
    { id: "progress-before", name: "상담 전", element: view({ ...demoCustomer, discomforts: [], answers: [] }) },
    { id: "progress-big", name: "글자 크게 (?big=1로)", element: view(demoCustomer) },
    { id: "progress-big-four", name: "글자 크게 · 불편 넷 (?big=1로)", element: view(variants.four) },
    { id: "progress-check-today", name: "오늘(7일째)이 점검 날 · 아직 안 답함 (원문을 잰 그림 없음)", element: view(variants.checkToday) },
    { id: "progress-new-only", name: "상담에서 새로 정한 불편 하나 (원문에 짝 없음)", element: view(newOnly) },
    { id: "progress-missed-all", name: "다 드신 뒤 · 점검을 모두 놓침 (원문에 짝 없음)", element: view({ ...demoCustomer, answers: [] }) },
    { id: "progress-filled-worse", name: "놓친 점검을 채움 · 불편해졌어요 (원문에 짝 없음)", element: view({ ...demoCustomer, today: 8, answers: [filled], notes: {} }) },
  ],
} satisfies GalleryScreen;
