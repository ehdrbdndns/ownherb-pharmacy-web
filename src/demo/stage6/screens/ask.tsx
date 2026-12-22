// 6단계 모음 — 질문 쓰기 · 접수 (티켓 #140). 상태 이름 = 원문을 잰 이름. 글자 크게: ask-big-1 = ask-1?big=1, ask-big-2 = ask-2-filled?big=1.
import { AskedView } from "../../../app/stage6/ask/AskedView";
import { AskView, type AskViewProps } from "../../../app/stage6/ask/AskView";
import { currentScores } from "../../../rules/stage6/progress";
import { demoCustomer as d } from "../fixtures";
import type { GalleryScreen } from "../types";

const scores = currentScores(d.discomforts, d.answers);
const discomforts = d.discomforts.map(({ name }, i) => ({ name, score: scores[i] }));
const ask = (p: Partial<AskViewProps> = {}) => <AskView discomforts={discomforts} onBack={() => {}} onSend={() => {}} {...p} />;
const EXAMPLE = "식전·식후 언제 먹나요?";

export default {
  title: "질문 보내기",
  states: [
    { id: "ask-1", name: "1단계 · 고르기 전", element: ask() },
    { id: "ask-1-picked", name: "1단계 · 고름", element: ask({ defaultCategory: "how" }) },
    { id: "ask-2-empty-question-kept", name: "1단계 · 글을 쓰고 돌아옴", element: ask({ defaultCategory: "how", defaultText: EXAMPLE }) },
    { id: "ask-2", name: "2단계 · 빈칸", element: ask({ defaultStep: 2, defaultCategory: "how" }) },
    { id: "ask-2-filled", name: "2단계 · 예문 고름", element: ask({ defaultStep: 2, defaultCategory: "how", defaultText: EXAMPLE }) },
    { id: "ask-2-side", name: "2단계 · 불편·부작용", element: ask({ defaultStep: 2, defaultCategory: "side" }) },
    { id: "ask-2-photo", name: "2단계 · 사진 켬", element: ask({ defaultStep: 2, defaultCategory: "how", defaultPhoto: true }) },
    { id: "ask-sent", name: "접수", element: <AskedView askedAt={d.now} cat="how" onHome={() => {}} /> },
    { id: "ask-sent-side", name: "접수 · 불편·부작용", element: <AskedView askedAt={d.now} cat="side" onHome={() => {}} /> },
  ],
} satisfies GalleryScreen;
