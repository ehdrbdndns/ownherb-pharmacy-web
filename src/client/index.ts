// 휴대폰 안 고객 웹 층 — 화면이 부르는 API 묶음(PharmacyApi) 가운데 2단계까지(예약 · 앱 연결 · 상담 전 체크)를 맡는다. 전달 뒤에도 남는다.
// 사용자 결정(2026-12-21): 서버에는 셋만 묻는다(src/api/server.ts) — 본인 인증 connect · 사전 문진 보내기 submitCheck · 상담 받을 사람 바꾸기 changeTarget.
//   이어서 하기 답 · 앱 동의 · 보호자 동의 · 연결 상태는 이 휴대폰 저장소에 두고, 체크를 보낼 때 함께 보낸다.
//   예약 · 보낸 체크는 서버 것을 쓴다: 연결한 이름 · 번호로 connect를 다시 불러 최신을 받는다.
// 6단계(복약 중) course는 서버 CourseApi를 그대로 넘긴다.
// 저장 키: link.status(연결한 이름 · 번호) · link.consent(앱 동의) · link.consentDue(그 동의가 아직 서버에 안 갔나) · check.drafts(예약 id → 이어서 하기 답) · check.guardian(예약 id → 보호자 동의) · link.course(동의 내역 — courseConsent.ts)
import { ApiError } from "../api/errors";
import type { Server, ServerCheck, SubmitCheckInput } from "../api/server";
import type { AppConsent, Booking, CheckAnswers, CheckApi, CheckStatus, CheckTarget, ExtraId, GuardianConsent, LinkStatus, PharmacyApi } from "../api/types";
import { nextBookings } from "../rules/booking";
import { birthState } from "../rules/check/basic";
import { APP_CONS_VERSION, APP_OPT, APP_REQ, reqDone, reqMissText } from "../rules/check/consent";
import { extraList, goalChk, pregEff } from "../rules/check/goals";
import { GUARDIAN_AGE, needsGuardian } from "../rules/check/guardian";
import { submitError, syncPri } from "../rules/check/order";
import { kstDate } from "../rules/date";
import { createCourseConsent, optionalOf } from "./courseConsent";
import type { KeyStore } from "./store";

export { browserStore, memoryStore, type KeyStore } from "./store";

/** 예약 대상 → 체크 대상 */
const TARGET: Record<Booking["target"], CheckTarget> = { 본인: "self", 아이: "kid", "다른 분": "other" };

/** 서버(src/api/server.ts의 셋 + 6단계 CourseApi) 위에 화면이 부르는 API 묶음을 만든다. store = 이 휴대폰 저장소 · now = 시계 */
export function createClient({ server, course }: Server, store: KeyStore, now: () => Date): PharmacyApi {
  const linked = () => store.get<LinkStatus>("link.status") ?? { linked: false as const };
  const consentOf = () => store.get<AppConsent>("link.consent") ?? null;
  const drafts = () => store.get<Record<string, CheckAnswers>>("check.drafts") ?? {};
  const guardians = () => store.get<Record<string, GuardianConsent>>("check.guardian") ?? {};
  const putGuardian = (id: string, g: GuardianConsent) => store.set("check.guardian", { ...guardians(), [id]: g });
  const dropKey = <T,>(key: string, id: string) => {
    const { [id]: _drop, ...rest } = store.get<Record<string, T>>(key) ?? {};
    store.set(key, rest);
  };

  /** 서버의 최신 예약 · 보낸 체크 — 연결한 이름 · 번호로 다시 본인 인증한다 (연결 전이면 없음) */
  const sync = async (): Promise<{ bookings: Booking[]; checks: ServerCheck[] }> => {
    const me = linked();
    if (!me.linked) return { bookings: [], checks: [] };
    const r = await server.connect({ linkCode: null, name: me.name, phone: me.phone });
    return { bookings: r.bookings, checks: r.checks };
  };
  const checkOf = (checks: ServerCheck[], id: string, kind: ServerCheck["kind"]) => checks.find((c) => c.bookingId === id && c.kind === kind);

  /** 체크할 예약: 아직 오지 않은 확정 예약 가운데 가장 가까운 것. '다른 분' 예약은 그분 휴대폰에서 체크한다 (GLOSSARY 예약자) */
  const upcoming = (bookings: Booking[]) => nextBookings(bookings, now()).filter((b) => b.status === "확정");
  const confirmedOf = (bookings: Booking[]) => upcoming(bookings).find((b) => b.target !== "다른 분") ?? null;
  const elsewhereOf = (bookings: Booking[]) => upcoming(bookings).find((b) => b.target === "다른 분") ?? null;
  const mustBooking = async () => {
    const s = await sync();
    const b = confirmedOf(s.bookings);
    if (b) return { b, checks: s.checks };
    const other = elsewhereOf(s.bookings);
    if (other) throw new ApiError("conflict", `${other.name} 님 휴대폰으로 연결해 체크해요`);
    throw new ApiError("not-found", "확정된 예약이 있어야 상담 전 체크를 할 수 있어요");
  };
  const guardianOf = (id: string): GuardianConsent => guardians()[id] ?? { state: "none" };
  /** 만 14세 미만 답인데 보호자 동의가 없으면 저장 · 보내기 거절 */
  const mustGuardian = (b: Booking, answers: CheckAnswers) => {
    if (needsGuardian(answers, kstDate(now())) && guardianOf(b.id).state !== "agreed") throw new ApiError("conflict", "보호자 동의 전에는 답을 저장하지 않아요");
  };
  const mustConsent = () => {
    const c = consentOf();
    if (!c || !reqDone(c)) throw new ApiError("conflict", "앱 동의 전에는 답을 저장하지 않아요");
    return c;
  };

  /** 체크를 보낸다. 앱 동의가 함께 가므로 따로 보낼 것이 없어진다 */
  const submitCheck = async (input: SubmitCheckInput) => {
    await server.submitCheck(input);
    store.set("link.consentDue", null);
  };
  /**
   * 체크를 보내지 않고 약을 받은 손님의 선택 동의는 서버에 간 적이 없다 → 약을 받은 뒤 앱을 처음 열 때 한 번 보낸다 (사용자가 맡겨 정함(2026-12-23)).
   * 못 보냈으면 화면은 그대로 열고 다음에 열 때 다시 보낸다
   */
  const sendDueConsent = async () => {
    const c = consentOf();
    if (!c || !store.get<boolean>("link.consentDue")) return;
    try {
      await course.changeSettings({ consents: c.opt });
      store.set("link.consentDue", null);
    } catch {
      // 다음에 열 때 다시
    }
  };

  const saveDraft = async (answers: CheckAnswers) => {
    const { b, checks } = await mustBooking();
    mustConsent();
    if (checkOf(checks, b.id, "sent")) throw new ApiError("conflict", "이미 보낸 체크예요");
    mustGuardian(b, answers);
    // 넣다 만 생년월일은 저장하지 않는다 — 나이를 모르는 채로 아이 생년월일 일부가 남지 않게 (#112)
    const birth = birthState(answers.birth, kstDate(now())) === "ok" ? answers.birth : "";
    store.set("check.drafts", { ...drafts(), [b.id]: { ...answers, birth, target: TARGET[b.target] } });
    return b;
  };

  const check: CheckApi = {
    status: async (): Promise<CheckStatus> => {
      const { bookings, checks } = await sync();
      const b = confirmedOf(bookings);
      if (!b) {
        const other = elsewhereOf(bookings);
        return other ? { state: "elsewhere", bookingId: other.id, name: other.name } : { state: "no-booking" };
      }
      const sent = checkOf(checks, b.id, "sent");
      if (sent) return { state: "sent", bookingId: b.id, sentAt: sent.sentAt, answers: sent.answers, ...(sent.guardian ? { guardian: sent.guardian } : {}) };
      const part = checkOf(checks, b.id, "partial");
      return { state: drafts()[b.id] ? "in-progress" : "ready", bookingId: b.id, target: TARGET[b.target], ...(part ? { partial: { sentAt: part.sentAt, at: part.answers.at ?? "" } } : {}) };
    },
    draft: async () => {
      const b = confirmedOf((await sync()).bookings);
      return (b && drafts()[b.id]) || null;
    },
    saveDraft: async (answers) => {
      await saveDraft(answers);
    },
    sendPartial: async (answers) => {
      // 원문 saveNow: 중간까지 보낸 답(partial56 · partStep56) — 한약사 PC가 '중간 저장하고 왔어요 · 빈 곳만 상담하며'로 읽는다 (:20344)
      const b = await saveDraft(answers);
      const { ret: _r, ...sentAnswers } = answers;
      const g = guardianOf(b.id);
      await submitCheck({ bookingId: b.id, answers: sentAnswers, consent: mustConsent(), partial: true, ...(g.state === "agreed" ? { guardian: g } : {}) });
    },
    submit: async (answers) => {
      const { b } = await mustBooking();
      const consent = consentOf();
      const consented = reqDone(consent);
      if (!consent || !consented) throw new ApiError("conflict", "앱 동의를 먼저 해 주세요");
      // 묻지 않는 임신 답(임신 중 '예'일 때 준비 중)은 빼고 담는다 — 옛 이어서 하기 답 포함 (#133)
      const final: CheckAnswers = { ...answers, target: TARGET[b.target], priority: syncPri(answers), preg: pregEff(answers.preg) };
      delete final.at;
      delete final.ret;
      // 분야를 바꿔도 앞 분야 칸 · 추가 안전 확인 답은 남겨 두므로(원문 :3148, #134) 보낼 때는 지금 분야 것만
      final.chk = goalChk(final);
      const asked = new Set(extraList(final).map((x) => x.id));
      final.extra = Object.fromEntries(Object.entries(final.extra).filter(([id]) => asked.has(id as ExtraId)));
      mustGuardian(b, final);
      const g = guardianOf(b.id);
      const today = kstDate(now());
      const err = submitError({ answers: final, consented, today, guardianOk: g.state === "agreed", guardian: g });
      if (err) throw new ApiError("invalid-input", err);
      const need = needsGuardian(final, today);
      await submitCheck({ bookingId: b.id, answers: final, consent, ...(need ? { guardian: g } : {}) });
      dropKey("check.drafts", b.id);
    },
    guardian: async () => guardianOf((await mustBooking()).b.id),
    agreeGuardianHere: async () => {
      const { b } = await mustBooking();
      if (guardianOf(b.id).state === "agreed") throw new ApiError("conflict", "이미 보호자 동의를 받았어요");
      const g: GuardianConsent = { state: "agreed", how: "here", agreedAt: now().toISOString() };
      putGuardian(b.id, g);
      return g;
    },
  };

  const courseConsent = createCourseConsent(store, now);

  return {
    booking: {
      mine: async () => (await sync()).bookings,
      changeTarget: async (id, target) => {
        if (!linked().linked) throw new ApiError("not-linked", "먼저 앱을 연결해 주세요");
        const b = await server.changeTarget(id, target);
        // 상담받을 사람이 바뀌었으니 앞 대상의 보호자 동의를 지운다 — 같은 아이로 돌아와도 새로 받는다 (#130). 이어서 하기 답은 두고, 되돌릴 칸은 화면이 정한다
        dropKey("check.guardian", id);
        return b;
      },
    },
    link: {
      status: async () => linked(),
      connect: async (input) => {
        const r = await server.connect(input);
        const status: LinkStatus = { linked: true, name: r.name, phone: r.phone };
        store.set("link.status", status);
        return status;
      },
      consent: async () => consentOf(),
      saveConsent: async (input) => {
        if (!linked().linked) throw new ApiError("not-linked", "먼저 앱을 연결해 주세요");
        const byGuardian = input.req.age !== true && input.ageByGuardian === true;
        if (!reqDone(input)) throw new ApiError("invalid-input", reqMissText(false));
        if (byGuardian) {
          const b = confirmedOf((await sync()).bookings);
          if (!b || guardianOf(b.id).state !== "agreed") throw new ApiError("invalid-input", "보호자 동의를 먼저 받아 주세요");
        }
        const at = now().toISOString();
        const old = consentOf();
        const c: AppConsent = {
          ver: APP_CONS_VERSION,
          req: Object.fromEntries(APP_REQ.map((k) => [k, input.req[k] === true])) as AppConsent["req"],
          opt: Object.fromEntries(APP_OPT.map((k) => [k, input.opt[k] === true])) as AppConsent["opt"],
          ...(byGuardian ? { ageByGuardian: true as const } : {}),
          at: old?.at ?? at,
          updatedAt: at,
        };
        store.set("link.consent", c);
        store.set("link.consentDue", true);
        return c;
      },
      updateOptional: async (opt) => {
        const old = consentOf();
        if (!old) throw new ApiError("not-found", "아직 앱 동의를 하지 않았어요");
        // 사용자 결정(2026-12-23): 이미 체크를 보냈으면 그때 함께 간 동의가 낡으므로 서버에 먼저 알린다. 아직이면 체크와 함께 간다
        if ((await sync()).checks.length) await course.changeSettings({ consents: opt });
        const c: AppConsent = { ...old, opt: { ...old.opt, ...opt }, updatedAt: now().toISOString() };
        store.set("link.consent", c);
        return c;
      },
      courseConsents: async ({ name, forChild, age }) => {
        await sendDueConsent();
        if (!forChild || age === null || age >= GUARDIAN_AGE) return courseConsent.read(undefined);
        // 그 아이의 예약에 받아 둔 보호자 동의 — 이 휴대폰의 것, 또는 다른 기기에서 체크와 함께 보낸 것
        const { bookings, checks } = await sync();
        const mine = bookings.filter((b) => b.target === "아이" && b.name === name);
        return courseConsent.read(mine.some((b) => guardianOf(b.id).state === "agreed" || checks.some((c) => c.bookingId === b.id && c.guardian?.state === "agreed")));
      },
      saveCourseConsents: async (changes, from) => {
        // 서버에 먼저 알린다. 실패하면 휴대폰에도 남기지 않는다 — 화면과 실제(알림톡 · 본사 제공 · 광고)가 어긋나지 않게 (#146)
        // 사용자 결정(2026-12-23): 점검 알림만이 아니라 선택 동의를 모두 알린다
        const optional = optionalOf(changes);
        if (Object.keys(optional).length) await course.changeSettings({ consents: optional });
        courseConsent.save(changes, from);
      },
      confirmConsents: async () => courseConsent.confirm(),
    },
    check,
    course,
  };
}
