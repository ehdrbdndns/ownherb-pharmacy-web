// 6단계 모음 — 홈 (티켓 #139). id = 원문을 잰 상태 이름. 글자 크게(home-big · home-big-four)는 home-default · home-four 에 ?big=1.
// home-check-open · -sent · -locked · home-booking-later 는 원문에 없는 상태(설계서 #137 '원문과 다른 곳')라 짝이 없다.
import type { CheckSlotState } from "../../../app/check/CheckSlot";
import { HomeView } from "../../../app/stage6/home/HomeView";
import { S6Shell } from "../../../app/stage6/Frame";
import { demoCustomer, variants, type Stage6Fixture } from "../fixtures";
import type { GalleryScreen } from "../types";

const none = () => {};
const Home = ({ f, check = { kind: "none" } }: { f: Stage6Fixture; check?: CheckSlotState }) => (
  <HomeView {...f} name={f.customer.name} storeName={f.store.name} todayDate={f.now.slice(0, 10)} check={check} onAnswer={none} onStartCheck={none} />
);

const [day3] = demoCustomer.answers;
/** 8일째: 7일째에 '불편해졌어요' · 9 · 4 */
const worse: Stage6Fixture = { ...demoCustomer, today: 8, answers: [day3, { kind: "check-in", day: 7, scores: [9, 4], overall: "worse", onTime: "mostly", safety: { new: false, dia: false, med: false } }] };
const afterCondition: Stage6Fixture = { ...demoCustomer, answers: [...demoCustomer.answers, { kind: "condition", scores: [5, 1] }] };

export default {
  title: "홈",
  states: [
    { id: "home-default", name: "다 드심 · 점검 모두 답함 · 예약 있음", element: <Home f={demoCustomer} /> },
    { id: "home-no-booking", name: "예약 없음", element: <Home f={variants.noBooking} /> },
    { id: "home-taking", name: "복용 5일째", element: <Home f={variants.taking} /> },
    { id: "home-check-today", name: "오늘이 점검 날", element: <Home f={variants.checkToday} /> },
    { id: "home-missed-check", name: "놓친 점검 있음", element: <Home f={variants.missed} /> },
    { id: "home-no-answer", name: "점검 답 없음 · 상담 날 기준", element: <Home f={variants.noAnswer} /> },
    { id: "home-worse", name: "불편해졌어요", element: <Home f={worse} /> },
    { id: "home-after-condition", name: "지금 컨디션을 남긴 뒤", element: <Home f={afterCondition} /> },
    { id: "home-one", name: "불편 하나", element: <Home f={variants.one} /> },
    { id: "home-three", name: "불편 셋", element: <Home f={variants.three} /> },
    { id: "home-four", name: "불편 넷", element: <Home f={variants.four} /> },
    { id: "home-finished-check-left", name: "다 드심 · 점검이 남음", element: <Home f={variants.finishedCheckLeft} /> },
    { id: "home-check-open", name: "체크 열림", element: <Home f={demoCustomer} check={{ kind: "open", going: false }} /> },
    { id: "home-check-going", name: "체크 하던 중", element: <Home f={demoCustomer} check={{ kind: "open", going: true }} /> },
    { id: "home-check-sent", name: "체크 보냄", element: <Home f={demoCustomer} check={{ kind: "sent", sentAt: "2026-09-23T10:00:00+09:00" }} /> },
    { id: "home-check-locked", name: "체크 잠김 (다른 분 예약)", element: <Home f={demoCustomer} check={{ kind: "locked", why: "예약 확정 문자를 받은 이○○ 님 휴대폰에서 앱을 연결하면 상담 전 체크를 할 수 있어요." }} /> },
    { id: "home-booking-later", name: "오늘이 아닌 예약 · 체크 열림", element: <Home f={{ ...demoCustomer, booking: { date: "2026-10-08", time: "11:30", kind: "재방문" } }} check={{ kind: "open", going: false }} /> },
    // PC 배치 (사용자 결정 2026-12-23) — 1024 이상 창에서. 원문에 없는 화면이라 견주지 않는다
    { id: "home-pc", name: "PC · 다 드심 · 예약 있음", wide: true, element: <S6Shell><Home f={demoCustomer} /></S6Shell> },
    { id: "home-pc-taking", name: "PC · 복용 5일째 · 체크 열림", wide: true, element: <S6Shell><Home f={variants.taking} check={{ kind: "open", going: false }} /></S6Shell> },
    { id: "home-pc-no-booking", name: "PC · 다 드심 · 예약 없음", wide: true, element: <S6Shell><Home f={variants.noBooking} /></S6Shell> },
    { id: "home-pc-taking-no-booking", name: "PC · 복용 5일째 · 예약 없음", wide: true, element: <S6Shell><Home f={{ ...variants.taking, booking: null }} /></S6Shell> },
    { id: "home-pc-check-locked", name: "PC · 체크 잠김", wide: true, element: <S6Shell><Home f={variants.taking} check={{ kind: "locked", why: "예약 확정 문자를 받은 이○○ 님 휴대폰에서 앱을 연결하면 상담 전 체크를 할 수 있어요." }} /></S6Shell> },
  ],
} satisfies GalleryScreen;
