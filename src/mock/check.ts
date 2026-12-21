// 가짜 서버 — 사전 문진 보내기 submitCheck (src/api/server.ts) + 본인 인증 결과에 붙일 보낸 체크. 전달 때 src/mock과 함께 지운다.
// 서버 규칙 흉내: 연결한 사람의 아직 오지 않은 확정 예약에만 · 앱 동의(필수 3) · 만 14세 미만이면 보호자 동의 · 보내기 전 체크 순서 규칙으로 다시 검사.
// 이어서 하기 답 · 앱 동의 · 보호자 동의는 휴대폰 안(src/client)에 있다 — 서버는 보낼 때 함께 받는다 (사용자 결정 2026-12-21).
// 저장 키: check.sent(예약 id → 보낸 답 · 때 · 보호자 동의 · 앱 동의) · check.partial(예약 id → 여기까지 보낸 답 · 때)
import { ApiError } from "../api/errors";
import type { ServerApi, ServerCheck } from "../api/server";
import type { AppConsent, Booking, CheckAnswers, GuardianConsent } from "../api/types";
import { nextBookings } from "../rules/booking";
import { ageOf } from "../rules/check/basic";
import { reqDone } from "../rules/check/consent";
import { coreOf } from "../rules/check/core";
import { needsGuardian } from "../rules/check/guardian";
import { healthEff, lifeEff } from "../rules/check/life";
import { submitError } from "../rules/check/order";
import { kstDate } from "../rules/date";
import { type MockContext } from "./context";

interface Sent {
  answers: CheckAnswers;
  sentAt: string;
  guardian?: GuardianConsent;
  consent?: AppConsent;
}

export interface CheckMockDeps {
  /** 서버 세션(연결한 사람)의 예약 */
  bookings(): Booking[];
}

export function createCheckMock(ctx: MockContext, deps: CheckMockDeps) {
  const { store } = ctx;
  const sentAll = () => store.get<Record<string, Sent>>("check.sent") ?? {};
  const partials = () => store.get<Record<string, { answers: CheckAnswers; sentAt: string }>>("check.partial") ?? {};

  /** 그 예약들에 받아 둔 체크 (본인 인증 결과에 붙인다) */
  const checksFor = (ids: string[]): ServerCheck[] =>
    ids.flatMap((id) => {
      const s = sentAll()[id];
      const p = partials()[id];
      return [
        ...(s ? [{ bookingId: id, kind: "sent" as const, sentAt: s.sentAt, answers: s.answers, ...(s.guardian ? { guardian: s.guardian } : {}) }] : []),
        ...(p ? [{ bookingId: id, kind: "partial" as const, sentAt: p.sentAt, answers: p.answers }] : []),
      ];
    });

  const submitCheck: ServerApi["submitCheck"] = async ({ bookingId, answers, consent, guardian, partial }) => {
    if (!(store.get<{ linked: boolean }>("link.status")?.linked ?? false)) throw new ApiError("not-linked", "먼저 앱을 연결해 주세요");
    const b = nextBookings(deps.bookings(), ctx.now()).find((x) => x.id === bookingId && x.status === "확정" && x.target !== "다른 분");
    if (!b) throw new ApiError("not-found", "확정된 예약이 있어야 상담 전 체크를 할 수 있어요");
    if (sentAll()[b.id]) throw new ApiError("conflict", "이미 보낸 체크예요");
    if (!reqDone(consent)) throw new ApiError("conflict", "앱 동의를 먼저 해 주세요");
    const today = kstDate(ctx.now());
    const guardianOk = guardian?.state === "agreed";
    if (needsGuardian(answers, today) && !guardianOk) throw new ApiError("conflict", "보호자 동의 전에는 답을 저장하지 않아요");
    const sentAt = ctx.now().toISOString();
    if (partial) {
      store.set("check.partial", { ...partials(), [b.id]: { answers, sentAt } });
      return { bookingId: b.id, kind: "partial", sentAt, answers };
    }
    const final: CheckAnswers = { ...answers };
    const err = submitError({ answers: final, consented: true, today, guardianOk, guardian });
    if (err) throw new ApiError("invalid-input", err);
    // 서버가 하는 일: 핵심 18문항 · 불편 합계를 계산하고, 하루 시계 · 앞 답으로 채운 생활 · 안전 답까지 합쳐 담는다 (한약사 PC가 읽는 모양)
    const f = { answers: final, age: ageOf(final.birth, today), sex: final.sex, target: final.target };
    final.core = coreOf({ body: final.body, sex: final.sex, age: f.age });
    final.life = lifeEff(f);
    final.health = healthEff(f);
    delete final.lifeOpen;
    const g = needsGuardian(final, today) && guardian ? guardian : undefined;
    const { [b.id]: _part, ...parts } = partials();
    store.set("check.partial", parts);
    store.set("check.sent", { ...sentAll(), [b.id]: { answers: final, sentAt, consent, ...(g ? { guardian: g } : {}) } });
    return { bookingId: b.id, kind: "sent", sentAt, answers: final, ...(g ? { guardian: g } : {}) };
  };

  return { submitCheck, checksFor };
}
