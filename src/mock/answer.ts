// 가짜 구현 — 6단계 '답 보내기'(점검 · 지금 컨디션) · '선택 동의 바꾸기' (티켓 #146). 전달 때 src/mock과 함께 지운다.
// 저장 키: course.answers (보낸 순서) · course.consents (체크를 보낸 뒤 바뀐 선택 동의 — 항목마다 마지막 값)
import { ApiError } from "../api/errors";
import type { CourseAnswer, CourseApi, CourseDocument, LinkStatus, OptionalConsents, SafetyKey } from "../api/types";
import { pregAsk } from "../rules/check/goals";
import { dayNumber } from "../rules/course/schedule";
import { kstDate } from "../rules/date";
import { checkInContext, needsContact, type CheckInAnswer } from "../rules/stage6/checkin";
import { answeredChecks } from "../rules/stage6/progress";
import type { MockContext } from "./context";

/** 점검 답의 내용 전부. 안전 확인은 키 순서와 상관없이 견준다 */
const contentOf = ({ day, scores, overall, safety, missed }: CheckInAnswer) => JSON.stringify([day, scores, overall, Object.entries(safety ?? {}).sort(), missed && [missed.day, missed.scores]]);

/** document = 지금 복약 문서 (수령 완료 전이면 null) */
export function createAnswerMock(ctx: MockContext, document: () => CourseDocument | null): Pick<CourseApi, "answer" | "setConsents"> {
  const { store } = ctx;
  const list = () => store.get<CourseAnswer[]>("course.answers") ?? [];
  const mustCourse = () => {
    const doc = document();
    if (!doc) throw new ApiError("conflict", "약을 받은 뒤에 남길 수 있어요");
    return doc;
  };

  /** 이미 받은 것과 똑같은 점검 답인가 — 저장됐는데 응답을 못 받은 손님이 다시 보낸 것 */
  const alreadySaved = (a: CheckInAnswer) => list().some((x) => x.kind === "check-in" && contentOf(x) === contentOf(a));

  /** 받을 수 있는 점검인가 (이미 답함 · 아직 오지 않음 · 없는 날) → 답이 다 있고 범위 안인가 */
  const verifyCheckIn = (doc: CourseDocument, a: CheckInAnswer, scoresOk: (xs: unknown) => boolean) => {
    const checkDays = doc.checks.map((c) => c.day);
    if (!checkDays.includes(a.day)) throw new ApiError("invalid-input", "점검 날이 아니에요");
    if (a.day > dayNumber(doc.startDate, kstDate(ctx.now()))) throw new ApiError("conflict", "아직 점검 날이 아니에요");
    if (answeredChecks(list()).some((c) => c.day === a.day)) throw new ApiError("conflict", "이미 답한 점검이에요");
    if (a.missed && a.missed.day !== checkInContext(a.day, checkDays, list()).missed) throw new ApiError("conflict", "바로 앞에 놓친 점검만 함께 채울 수 있어요");
    const asked: SafetyKey[] = ["new", "dia", "med", ...(pregAsk(doc.age, doc.sex) ? (["pg"] as const) : [])];
    if (!["better", "same", "worse"].includes(a.overall) || !asked.every((k) => typeof a.safety?.[k] === "boolean") || (a.missed && !scoresOk(a.missed.scores)))
      throw new ApiError("invalid-input", "답하지 않은 문항이 있어요");
  };

  return {
    answer: async (a) => {
      const doc = mustCourse();
      if (a.kind === "check-in" && alreadySaved(a)) return { contact: needsContact(a) };
      const scoresOk = (xs: unknown) => Array.isArray(xs) && xs.length === doc.discomforts.length && xs.every((v) => Number.isInteger(v) && v >= 0 && v <= 10);
      if (a.kind === "check-in") verifyCheckIn(doc, a, scoresOk);
      if (!scoresOk(a.scores)) throw new ApiError("invalid-input", "답하지 않은 문항이 있어요");
      store.set("course.answers", [...list(), a]);
      return { contact: a.kind === "check-in" && needsContact(a) };
    },
    setConsents: async (changes) => {
      // 시연에서는 연결하지 않고도 [수령 완료]를 누를 수 있다
      if (!store.get<LinkStatus>("link.status")?.linked && !document()) throw new ApiError("not-linked", "먼저 앱을 연결해 주세요");
      store.set("course.consents", { ...store.get<OptionalConsents>("course.consents"), ...changes });
    },
  };
}
