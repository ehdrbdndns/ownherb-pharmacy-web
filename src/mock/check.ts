// 가짜 구현 — 상담 전 체크(이어서 하기 · 보내기 · 상태) + 앱 동의(link에 더함). 전달 때 src/mock과 함께 지운다.
// 서버 규칙 흉내: 확정된 예약이 있어야 체크 · 앱 동의 전에는 답을 저장하지 않음(생년월일 N:28116) · 보내기 전 체크 순서 규칙으로 검사.
// 저장 키: link.consent(앱 동의) · check.drafts(예약 id → 이어서 하기 답) · check.sent(예약 id → 보낸 답 · 때)
//          · check.guardian(예약 id → 보호자 동의 #112). 만 14세 미만 답은 보호자 동의 전에는 저장하지 않음(N:1855)
import { nextBookings } from "../rules/booking";
import { ApiError } from "../api/errors";
import type { AppConsent, Booking, CheckAnswers, CheckApi, ExtraId, CheckStatus, CheckTarget, GuardianConsent, LinkApi, LinkStatus } from "../api/types";
import { GUARDIAN_LINK_MIN, GUARDIAN_MAX_SEND, guardianInputError, needsGuardian } from "../rules/check/guardian";
import { phoneDigits } from "../rules/phone";
import { birthState } from "../rules/check/basic";
import { APP_CONS_VERSION, APP_OPT, APP_REQ, reqDone, reqMissText } from "../rules/check/consent";
import { ageOf } from "../rules/check/basic";
import { coreOf } from "../rules/check/core";
import { extraList, goalChk, pregEff } from "../rules/check/goals";
import { healthEff, lifeEff } from "../rules/check/life";
import { submitError, syncPri } from "../rules/check/order";
import { kstDate } from "../rules/date";
import { type MockContext } from "./context";

interface Sent {
  answers: CheckAnswers;
  sentAt: string;
  guardian?: GuardianConsent;
}

/** 보호자 동의 저장 모양 (상태 waiting · expired는 읽을 때 시각으로 정한다) */
type StoredGuardian = Omit<GuardianConsent, "state">;

/** 예약 대상 → 체크 대상 */
const TARGET: Record<Booking["target"], CheckTarget> = { 본인: "self", 아이: "kid", "다른 분": "other" };

/** 시연 페이지 — 보호자 대신 휴대폰 링크에서 [동의]를 누른다 (#112) */
export interface GuardianDemo {
  agreeGuardian(): string;
  /** 보호자가 휴대폰 링크에서 [동의하지 않음]을 누른다 (원문 g184No :28227) */
  refuseGuardian(): string;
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
  /** 여기까지 보낸 답 (예약 id → 답 · 보낸 때) */
  const partials = () => store.get<Record<string, { answers: CheckAnswers; sentAt: string }>>("check.partial") ?? {};
  const upcomingConfirmed = async () => nextBookings(await deps.bookings(), ctx.now()).filter((b) => b.status === "확정");
  /**
   * 체크할 예약: 아직 오지 않은 확정 예약 가운데 가장 가까운 것 (방문 전에만 체크).
   * '다른 분' 예약은 예약자(그분)의 휴대폰에서 체크하므로 이 연결에서는 고르지 않는다 (GLOSSARY 예약자)
   */
  const confirmed = async () => (await upcomingConfirmed()).find((b) => b.target !== "다른 분") ?? null;
  /** 남은 확정 예약이 '다른 분' 예약뿐이면 그 예약 */
  const elsewhere = async () => (await upcomingConfirmed()).find((b) => b.target === "다른 분") ?? null;
  const elsewhereText = (b: Booking) => `${b.name} 님 휴대폰으로 연결해 체크해요`;
  const mustBooking = async () => {
    const b = await confirmed();
    if (b) return b;
    const other = await elsewhere();
    if (other) throw new ApiError("conflict", elsewhereText(other));
    throw new ApiError("not-found", "확정된 예약이 있어야 상담 전 체크를 할 수 있어요");
  };

  // ── 보호자 동의 (#112) ──
  const guardians = () => store.get<Record<string, StoredGuardian>>("check.guardian") ?? {};
  const putGuardian = (id: string, g: StoredGuardian) => store.set("check.guardian", { ...guardians(), [id]: g });
  const viewGuardian = (g: StoredGuardian | undefined): GuardianConsent => {
    if (!g) return { state: "none", sentCount: 0 };
    if (g.agreedAt) return { ...g, state: "agreed" };
    if (g.refusedAt) return { ...g, state: "refused" };
    const open = g.expiresAt != null && ctx.now().getTime() < Date.parse(g.expiresAt);
    return { ...g, state: open ? "waiting" : "expired" };
  };
  const send = (g: Omit<StoredGuardian, "sentAt" | "expiresAt">): StoredGuardian => {
    const now = ctx.now();
    return { ...g, sentAt: now.toISOString(), expiresAt: new Date(now.getTime() + GUARDIAN_LINK_MIN * 60e3).toISOString() };
  };
  const notAgreed = (g: StoredGuardian | undefined) => {
    if (g?.agreedAt) throw new ApiError("conflict", "이미 보호자 동의를 받았어요");
    if (g?.refusedAt) throw new ApiError("conflict", "보호자가 동의하지 않았어요 · 처음 화면에서 다시 시작해 주세요");
  };
  const resend = (id: string, g: StoredGuardian) => {
    if (g.sentCount >= GUARDIAN_MAX_SEND) throw new ApiError("conflict", `${GUARDIAN_MAX_SEND}번 보냈어요 · 보호자와 함께 다시 해 주세요`);
    const next = send({ ...g, sentCount: g.sentCount + 1 });
    putGuardian(id, next);
    return viewGuardian(next);
  };
  /** 만 14세 미만 답인데 보호자 동의가 없으면 저장 · 보내기 거절 */
  const mustGuardian = (b: Booking, answers: CheckAnswers) => {
    if (needsGuardian(answers, kstDate(ctx.now())) && !guardians()[b.id]?.agreedAt)
      throw new ApiError("conflict", "보호자 동의 전에는 답을 저장하지 않아요");
  };

  const check: CheckApi = {
    status: async (): Promise<CheckStatus> => {
      const b = await confirmed();
      if (!b) {
        const other = await elsewhere();
        return other ? { state: "elsewhere", bookingId: other.id, name: other.name } : { state: "no-booking" };
      }
      const sent = sentAll()[b.id];
      if (sent) return { state: "sent", bookingId: b.id, ...sent };
      const part = partials()[b.id];
      return { state: drafts()[b.id] ? "in-progress" : "ready", bookingId: b.id, target: TARGET[b.target], ...(part ? { partial: { sentAt: part.sentAt, at: part.answers.at ?? "" } } : {}) };
    },
    guardian: async () => {
      const b = await mustBooking();
      return viewGuardian(guardians()[b.id]);
    },
    requestGuardian: async (input) => {
      const b = await mustBooking();
      // 보호자 번호가 연결한 번호와 같으면 막는다 (#130)
      const who = await deps.linkStatus();
      const err = guardianInputError(input.name, input.phone, who.linked ? who.phone : undefined);
      if (err) throw new ApiError("invalid-input", err);
      const old = guardians()[b.id];
      notAgreed(old);
      const phone = phoneDigits(input.phone); // 저장 · 비교는 숫자만 (#129)
      // 같은 번호면 다시 보내기 (횟수 이어짐) · 번호가 바뀌면 먼저 보낸 링크는 닫히고 1번째부터 (원문 '번호 바꾸기' N:28224)
      if (old?.how === "phone" && phoneDigits(old.phone) === phone) return resend(b.id, { ...old, name: input.name.trim() });
      const g = send({ how: "phone", name: input.name.trim(), phone, sentCount: 1 });
      putGuardian(b.id, g);
      return viewGuardian(g);
    },
    resendGuardian: async () => {
      const b = await mustBooking();
      const old = guardians()[b.id];
      notAgreed(old);
      if (!old || old.how !== "phone") throw new ApiError("not-found", "먼저 보호자 휴대폰으로 동의 요청을 보내 주세요");
      return resend(b.id, old);
    },
    agreeGuardianHere: async () => {
      const b = await mustBooking();
      notAgreed(guardians()[b.id]);
      const g: StoredGuardian = { how: "here", sentCount: 0, agreedAt: ctx.now().toISOString() };
      putGuardian(b.id, g);
      return viewGuardian(g);
    },
    restartCheck: async () => {
      // 보호자 거절 뒤 [처음 화면으로] (원문 ikReset :28205) — 이 예약의 보호자 동의 기록 · 이어서 하기 답만 지운다. 예약 · 앱 동의는 그대로
      const b = await mustBooking();
      const { [b.id]: _g, ...gs } = guardians();
      store.set("check.guardian", gs);
      const { [b.id]: _d, ...ds } = drafts();
      store.set("check.drafts", ds);
      const { [b.id]: _p, ...ps } = partials();
      store.set("check.partial", ps);
    },
    draft: async () => {
      const b = await confirmed();
      return (b && drafts()[b.id]) || null;
    },
    sendPartial: async (answers) => {
      // 원문 saveNow: 중간까지 보낸 답(partial56 · partStep56) — 한약사 PC가 '중간 저장하고 왔어요 · 빈 곳만 상담하며'로 읽는다 (:20344)
      await check.saveDraft(answers);
      const b = await mustBooking();
      const { ret: _r, ...sentAnswers } = answers;
      store.set("check.partial", { ...partials(), [b.id]: { answers: sentAnswers, sentAt: ctx.now().toISOString() } });
    },
    saveDraft: async (answers) => {
      const b = await mustBooking();
      if (!reqDone(consentOf())) throw new ApiError("conflict", "앱 동의 전에는 답을 저장하지 않아요");
      if (sentAll()[b.id]) throw new ApiError("conflict", "이미 보낸 체크예요");
      mustGuardian(b, answers);
      // 넣다 만 생년월일은 저장하지 않는다 — 나이를 모르는 채로 아이 생년월일 일부가 남지 않게 (#112)
      const birth = birthState(answers.birth, kstDate(ctx.now())) === "ok" ? answers.birth : "";
      store.set("check.drafts", { ...drafts(), [b.id]: { ...answers, birth, target: TARGET[b.target] } });
    },
    submit: async (answers) => {
      const b = await mustBooking();
      const consented = reqDone(consentOf());
      if (!consented) throw new ApiError("conflict", "앱 동의를 먼저 해 주세요");
      // 묻지 않는 임신 답(임신 중 '예'일 때 준비 중)은 빼고 담는다 — 옛 이어서 하기 답 포함 (#133)
      const final: CheckAnswers = { ...answers, target: TARGET[b.target], priority: syncPri(answers), preg: pregEff(answers.preg) };
      delete final.at;
      delete final.ret;
      // 분야를 바꿔도 앞 분야 칸 · 추가 안전 확인 답은 남겨 두므로(원문 :3148, #134) 보낼 때는 지금 분야 것만
      final.chk = goalChk(final);
      const asked = new Set(extraList(final).map((x) => x.id));
      final.extra = Object.fromEntries(Object.entries(final.extra).filter(([id]) => asked.has(id as ExtraId)));
      mustGuardian(b, final);
      const g = guardians()[b.id];
      const today = kstDate(ctx.now());
      const err = submitError({ answers: final, consented, today, guardianOk: !!g?.agreedAt, guardian: g ? viewGuardian(g) : undefined });
      if (err) throw new ApiError("invalid-input", err);
      // 서버가 하는 일: 핵심 18문항 · 불편 합계를 계산하고, 하루 시계 · 앞 답으로 채운 생활 · 안전 답까지 합쳐 담는다 (한약사 PC가 읽는 모양)
      const f = { answers: final, age: ageOf(final.birth, kstDate(ctx.now())), sex: final.sex, target: final.target };
      final.core = coreOf({ body: final.body, sex: final.sex, age: f.age });
      final.life = lifeEff(f);
      final.health = healthEff(f);
      delete final.lifeOpen;
      const guardian = needsGuardian(final, today) && g ? viewGuardian(g) : undefined;
      const { [b.id]: _done, ...rest } = drafts();
      store.set("check.drafts", rest);
      const { [b.id]: _part, ...parts } = partials();
      store.set("check.partial", parts);
      store.set("check.sent", { ...sentAll(), [b.id]: { answers: final, sentAt: ctx.now().toISOString(), ...(guardian ? { guardian } : {}) } });
    },
  };

  const link: Pick<LinkApi, "consent" | "saveConsent" | "updateOptional"> = {
    consent: async () => consentOf(),
    saveConsent: async (input) => {
      if (!(await deps.linkStatus()).linked) throw new ApiError("not-linked", "먼저 앱을 연결해 주세요");
      const byGuardian = input.req.age !== true && input.ageByGuardian === true;
      if (!reqDone(input)) throw new ApiError("invalid-input", reqMissText(false));
      if (byGuardian) {
        const b = await confirmed();
        if (!b || !guardians()[b.id]?.agreedAt) throw new ApiError("invalid-input", "보호자 동의를 먼저 받아 주세요");
      }
      const now = ctx.now().toISOString();
      const old = consentOf();
      const c: AppConsent = {
        ver: APP_CONS_VERSION,
        req: Object.fromEntries(APP_REQ.map((k) => [k, input.req[k] === true])) as AppConsent["req"],
        opt: Object.fromEntries(APP_OPT.map((k) => [k, input.opt[k] === true])) as AppConsent["opt"],
        ...(byGuardian ? { ageByGuardian: true as const } : {}),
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

  /** 가장 나중에 보낸 휴대폰 요청의 예약 id (시연 페이지는 화면과 따로 동작해 예약 목록을 기다리지 않는다) */
  const latestPhone = () =>
    Object.entries(guardians())
      .filter(([, x]) => x.how === "phone" && x.sentAt)
      .sort(([, x], [, y]) => y.sentAt!.localeCompare(x.sentAt!))
      .map(([id]) => id)[0];
  const demo: GuardianDemo = {
    agreeGuardian: () => {
      const b = latestPhone();
      const g = b ? viewGuardian(guardians()[b]) : null;
      if (!b || !g) return "기다리는 보호자 동의 요청이 없어요";
      if (g.state === "agreed") return "이미 보호자 동의를 받았어요";
      if (g.state === "refused") return "보호자가 동의하지 않았어요";
      if (g.state === "expired") return `링크가 닫혔어요 (${GUARDIAN_LINK_MIN}분이 지났어요) · 다시 보내 주세요`;
      const { state: _s, ...stored } = g;
      putGuardian(b, { ...stored, agreedAt: ctx.now().toISOString() });
      ctx.notify();
      return "보호자가 휴대폰에서 동의했어요";
    },
    refuseGuardian: () => {
      const b = latestPhone();
      const g = b ? viewGuardian(guardians()[b]) : null;
      if (!b || !g || g.state !== "waiting") return g?.state === "expired" ? `링크가 닫혔어요 (${GUARDIAN_LINK_MIN}분이 지났어요) · 다시 보내 주세요` : "기다리는 보호자 동의 요청이 없어요";
      // 원문 g184No: 문진을 멈추고 생년월일 · 보호자 연락처를 지운다
      const { state: _s, name: _n, phone: _p, ...stored } = g;
      putGuardian(b, { ...stored, refusedAt: ctx.now().toISOString() });
      const d = drafts()[b];
      if (d) store.set("check.drafts", { ...drafts(), [b]: { ...d, birth: "" } });
      ctx.notify();
      return "보호자가 휴대폰에서 동의하지 않았어요";
    },
  };

  return { api: { check, link }, demo };
}
