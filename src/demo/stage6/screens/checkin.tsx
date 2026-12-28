// 6단계 모음 — 중간 점검 (티켓 #143). id = 원문을 잰 상태 이름. checkin-big-* 는 ?big=1로 연다.
// 원문의 checkin-after-finish-3(손님에게 없는 14일째를 묻는 화면)은 옮기지 않는다 (설계서 #137: 점검 날은 서버 일정).
import type { OnTime, Overall } from "../../../api/stage6";
import { CheckIn, CheckInAlertsOff, CheckInDone, type CheckInProps } from "../../../app/stage6/checkin";
import { pregAsk } from "../../../rules/check/goals";
import { checkInContext, needsContact } from "../../../rules/stage6/checkin";
import { demoCustomer, dosings, variants, type Stage6Fixture } from "../fixtures";
import type { GalleryScreen } from "../types";

const none = () => {};
/** 원문을 잴 때의 지난 답: 3일째에 8 · 3 (고정 자료의 지어낸 점수와 다르다 — fixture.json checkinPrevious) */
const answered3 = (f: Stage6Fixture, scores: number[]): Stage6Fixture => ({ ...f, answers: [{ kind: "check-in", day: 3, scores, overall: "same", onTime: "mostly", safety: { new: false, dia: false, med: false } }] });
const seven = answered3(demoCustomer, [8, 3]);
const finished: Stage6Fixture = { ...seven, answers: [...seven.answers, { kind: "check-in", day: 7, scores: [7, 2], overall: "better", onTime: "mostly", safety: { new: false, dia: false, med: false } }] };

const open = (f: Stage6Fixture, start?: CheckInProps["start"], day = 7, stage: CheckInProps["stage"] = "중간 점검") => (
  <CheckIn day={day} stage={stage} discomforts={f.discomforts} {...checkInContext(day, f.checkDays, f.answers)} dosing={f.dosing} askPregnancy={pregAsk(f.age, f.sex)} onSend={async (a) => ({ contact: needsContact(a) })} onHome={none} start={start} />
);
/** 원문을 잴 때 쓴 시연 손님은 임신 질문이 안 나왔다 → 견주는 상태는 대상이 아닌 나이로 */
const old = { ...seven, age: 56 };
const scores = [7, 2];
/** 안전 확인까지 온 답 */
const told = { scores, overall: "better", onTime: "mostly" } as const;
const NO = { new: false, dia: false, med: false };
const onTime = (v: OnTime | null = null): CheckInProps["start"] => ({ step: 3, draft: { scores, overall: "better", onTime: v } });
const done = (overall: Overall, contact = false, f: Stage6Fixture = seven, s = scores) => <CheckInDone day={7} stage="중간 점검" discomforts={f.discomforts} scores={s} overall={overall} contact={contact} onHome={none} />;

export default {
  title: "중간 점검",
  states: [
    { id: "checkin-score-1", name: "첫 불편 · 다음 막힘", element: open(seven) },
    { id: "checkin-second-day7-missed-none", name: "놓친 점검 없음 (첫 불편과 같음)", element: open(seven) },
    { id: "checkin-score-1-picked", name: "첫 불편 · 고름", element: open(seven, { step: 0, draft: { scores: [7, null] } }) },
    { id: "checkin-score-2", name: "둘째 불편", element: open(seven, { step: 1, draft: { scores: [7, null] } }) },
    { id: "checkin-score-2-picked", name: "둘째 불편 · 고름", element: open(seven, { step: 1, draft: { scores } }) },
    { id: "checkin-one", name: "불편 하나 (4단계)", element: open(answered3(variants.one, [8])) },
    { id: "checkin-first", name: "첫 점검 (상담 날 점수)", element: open({ ...demoCustomer, answers: [] }, undefined, 3, "첫 반응") },
    { id: "checkin-after-finish", name: "다 드신 뒤", element: open(finished, undefined, 21, "다 드신 뒤") },
    { id: "checkin-missed-fill-1", name: "놓친 3일째 채우기", element: open({ ...demoCustomer, answers: [] }, { step: 2, draft: { scores } }) },
    { id: "checkin-overall", name: "전반 답", element: open(seven, { step: 2, draft: { scores } }) },
    { id: "checkin-overall-picked", name: "편해졌어요", element: open(seven, { step: 2, draft: { scores, overall: "better" } }) },
    { id: "checkin-overall-picked-y", name: "비슷해요", element: open(seven, { step: 2, draft: { scores, overall: "same" } }) },
    { id: "checkin-overall-picked-r", name: "불편해졌어요", element: open(seven, { step: 2, draft: { scores, overall: "worse" } }) },
    { id: "checkin-timing", name: "정한 때에 드셨나", element: open(seven, onTime()) },
    { id: "checkin-timing-picked", name: "대체로 그랬어요", element: open(seven, onTime("mostly")) },
    { id: "checkin-timing-picked-y", name: "가끔 달랐어요", element: open(seven, onTime("sometimes-off")) },
    { id: "checkin-timing-picked-r", name: "자주 달랐어요", element: open(seven, onTime("often-off")) },
    { id: "checkin-timing-four", name: "정한 때 · 하루 네 번", element: open({ ...seven, dosing: dosings.four }, onTime()) },
    { id: "checkin-timing-no-dosing", name: "정한 복용법 없음", element: open({ ...seven, dosing: null }, onTime()) },
    { id: "checkin-safety", name: "안전 확인 · 보내기 막힘", element: open(old, { step: 4, draft: { ...told } }) },
    { id: "checkin-safety-all-no", name: "모두 아니요", element: open(old, { step: 4, draft: { ...told, safety: NO } }) },
    { id: "checkin-safety-yes", name: "'예' 하나", element: open(old, { step: 4, draft: { ...told, safety: { ...NO, new: true } } }) },
    { id: "checkin-safety-age-39", name: "39세 여성: 임신 질문 있음 (원문은 안 나옴)", element: open({ ...seven, age: 39 }, { step: 4, draft: { ...told } }) },
    { id: "checkin-done", name: "보낸 뒤 · 편해졌어요", element: done("better") },
    { id: "checkin-done-same", name: "보낸 뒤 · 비슷해요", element: done("same") },
    { id: "checkin-done-contact", name: "연락 필요 · 불편해졌어요", element: done("worse", true) },
    { id: "checkin-done-safety-yes", name: "연락 필요 · 안전 확인 '예'", element: done("better", true) },
    { id: "checkin-done-four", name: "보낸 뒤 · 불편 넷 (스크롤)", element: done("better", false, variants.four, [7, 2, 7, 4]) },
    { id: "checkin-alerts-off", name: "점검 알림 끔", element: <CheckInAlertsOff day={7} stage="중간 점검" onHome={none} onCondition={none} /> },
    { id: "checkin-big-score", name: "글자 크게 · 0~10 (?big=1로)", element: open(seven) },
    { id: "checkin-big-safety", name: "글자 크게 · 안전 확인 (?big=1로)", element: open(old, { step: 4, draft: { ...told } }) },
    { id: "checkin-big-done", name: "글자 크게 · 보낸 뒤 (?big=1로)", element: done("better") },
  ],
} satisfies GalleryScreen;
