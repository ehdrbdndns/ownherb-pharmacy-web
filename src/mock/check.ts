// 가짜 구현 — 상담 전 체크(이어서 하기 · 보내기 · 상태) + 앱 동의(link에 더함). 전달 때 src/mock과 함께 지운다.
// 서버 규칙 흉내: 확정된 예약이 있어야 체크 · 앱 동의 전에는 답을 저장하지 않음(생년월일 N:28116) · 보내기 전 체크 순서 규칙으로 검사.
// 저장 키: link.consent(앱 동의) · check.drafts(예약 id → 이어서 하기 답) · check.sent(예약 id → 보낸 답 · 때)
import { nextBookings } from "../api/bookingRules";
import { ApiError } from "../api/errors";
import type { AppConsent, Booking, CheckAnswers, CheckApi, CheckStatus, LinkApi, LinkStatus } from "../api/types";
import { APP_CONS_VERSION, APP_OPT, APP_REQ, reqDone } from "../rules/check/consent";
import { ageOf } from "../rules/check/basic";
import { coreOf } from "../rules/check/core";
import { healthEff, lifeEff } from "../rules/check/life";
import { submitError, syncPri } from "../rules/check/order";
import { kstDate, type MockContext } from "./context";

interface Sent {
  answers: CheckAnswers;
  sentAt: string;
}

export interface CheckMockDeps {
  bookings(): Promise<Booking[]>;
  linkStatus(): Promise<LinkStatus>;
}

export function createCheckMock(ctx: MockContext, deps: CheckMockDeps) {
  const { store } = ctx;
  const consentOf = () => store.get<AppConsent>("link.consent") ?? null;
  const drafts = () => store.get<Record<string, CheckAnswers>>("check.drafts") ?? {};
  const sentAll = () => store.get<Record<string, Sent>>("check.sent") ?? {};
  /** 체크할 예약: 아직 오지 않은 확정 예약 가운데 가장 가까운 것 (방문 전에만 체크) */
  const confirmed = async () => nextBookings(await deps.bookings(), ctx.now()).find((b) => b.status === "확정") ?? null;
  const mustBooking = async () => {
    const b = await confirmed();
    if (!b) throw new ApiError("not-found", "확정된 예약이 있어야 상담 전 체크를 할 수 있어요");
    return b;
  };

  const check: CheckApi = {
    status: async (): Promise<CheckStatus> => {
      const b = await confirmed();
      if (!b) return { state: "no-booking" };
      const sent = sentAll()[b.id];
      if (sent) return { state: "sent", bookingId: b.id, ...sent };
      return { state: drafts()[b.id] ? "in-progress" : "ready", bookingId: b.id };
    },
    draft: async () => {
      const b = await confirmed();
      return (b && drafts()[b.id]) || null;
    },
    saveDraft: async (answers) => {
      const b = await mustBooking();
      if (!reqDone(consentOf())) throw new ApiError("conflict", "앱 동의 전에는 답을 저장하지 않아요");
      if (sentAll()[b.id]) throw new ApiError("conflict", "이미 보낸 체크예요");
      store.set("check.drafts", { ...drafts(), [b.id]: answers });
    },
    submit: async (answers) => {
      const b = await mustBooking();
      const consented = reqDone(consentOf());
      if (!consented) throw new ApiError("conflict", "앱 동의를 먼저 해 주세요");
      const final: CheckAnswers = { ...answers, pri: syncPri(answers) };
      delete final.at;
      const err = submitError({ answers: final, consented, today: kstDate(ctx.now()) });
      if (err) throw new ApiError("invalid-input", err);
      // 서버가 하는 일: 핵심 18문항 · 불편 합계를 계산하고, 하루 시계 · 앞 답으로 채운 생활 · 안전 답까지 합쳐 담는다 (한약사 PC가 읽는 모양)
      const f = { answers: final, age: ageOf(final.birth, kstDate(ctx.now())), sex: final.sex, target: final.target };
      final.core = coreOf({ body: final.body, sex: final.sex, age: f.age });
      final.life = lifeEff(f);
      final.health = healthEff(f);
      delete final.lifeOpen;
      const { [b.id]: _done, ...rest } = drafts();
      store.set("check.drafts", rest);
      store.set("check.sent", { ...sentAll(), [b.id]: { answers: final, sentAt: ctx.now().toISOString() } });
    },
  };

  const link: Pick<LinkApi, "consent" | "saveConsent" | "updateOptional"> = {
    consent: async () => consentOf(),
    saveConsent: async (input) => {
      if (!(await deps.linkStatus()).linked) throw new ApiError("not-linked", "먼저 앱 연결을 해 주세요");
      if (!reqDone(input)) throw new ApiError("invalid-input", "필수 동의 세 가지를 해 주세요");
      const now = ctx.now().toISOString();
      const old = consentOf();
      const c: AppConsent = {
        ver: APP_CONS_VERSION,
        req: Object.fromEntries(APP_REQ.map((k) => [k, input.req[k] === true])) as AppConsent["req"],
        opt: Object.fromEntries(APP_OPT.map((k) => [k, input.opt[k] === true])) as AppConsent["opt"],
        at: old?.at ?? now,
        updatedAt: now,
      };
      store.set("link.consent", c);
      return c;
    },
    updateOptional: async (opt) => {
      const old = consentOf();
      if (!old) throw new ApiError("not-found", "아직 앱 동의를 하지 않았어요");
      const c: AppConsent = { ...old, opt: { ...old.opt, ...opt }, updatedAt: ctx.now().toISOString() };
      store.set("link.consent", c);
      return c;
    },
  };

  return { api: { check, link } };
}
