// 가짜 구현 — 예약 · 앱 연결 영역 + 시연 페이지의 예약 승인(확정 · 시간 제안 · 거절). 전달 때 src/mock과 함께 지운다.
// 규칙 원천: consult-app/src/domain/booking.ts (SLOT_TIMES · BOOK_DAYS · daySlots · proposeTime · acceptProposal · DECLINE_REASONS)를 복사해 고침.
// 저장 키: booking.list(내 예약) · booking.others(다른 고객이 잡은 시간) · link.status · link.pending
import { formatSlot } from "../api/clock";
import { canChangeBooking, CANCEL_REASONS, CHANGE_LATE, isOpenBooking as isOpen, isPastBooking, isPendingExpired, pendingExpiresAt, showVisitCheck, slotMs } from "../rules/booking";
import { ApiError } from "../api/errors";
import type { Booking, BookingApi, BookingDay, BookingSlotInput, BookingTarget, LinkApi, LinkStatus, Slot } from "../api/types";
import { addDays, kstDate, kstTime } from "../rules/date";
import { type MockContext } from "./context";

/** 상담 시간: 30분 간격 10:30–19:30 (19칸) */
export const SLOT_TIMES: string[] = Array.from({ length: 19 }, (_, i) => {
  const m = 630 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});
/** 고를 수 있는 날: 오늘부터 7일 */
export const BOOK_DAYS = 7;
/** 오늘은 지금부터 이 분 뒤 시간부터 고를 수 있다 */
const LEAD_MIN = 20;
/** 가짜 구현이 통과시키는 인증번호 (문자는 보내지 않는다) */
export const DEMO_CODE = "123456";
/** 시연 페이지 '거절' 사유 (옛 DECLINE_REASONS 가운데) */
export const DEMO_DECLINE_REASON = "그 시간에는 상담이 어려워요";

type Taken = BookingSlotInput;

const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3);
const phoneDigits = (p: string) => p.replace(/\D/g, "");
const fmtPhone = (p: string) => phoneDigits(p).replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3");
/** 예약이 잡고 있는 시간. 시간 제안 중이면 원래 시간과 제안 시간 둘 다 */
const held = (b: Booking): Taken[] =>
  !isOpen(b) ? [] : b.status === "시간 제안" && b.proposed ? [{ date: b.date, time: b.time }, b.proposed] : [{ date: b.date, time: b.time }];

/** 같은 사람인지 가르는 열쇠: 본인은 하나, 아이는 이름, 다른 분은 휴대폰. 진행 중 예약은 열쇠마다 하나만 */
const targetKey = (b: Pick<Booking, "target" | "name" | "phone">) =>
  b.target === "본인" ? "본인" : b.target === "아이" ? `아이:${b.name.trim()}` : `다른 분:${phoneDigits(b.phone)}`;

/** 대상 입력을 예약에 올릴 이름 · 휴대폰으로 바꾼다 (연결한 사람 = who). 틀리면 ApiError */
function resolveTarget(target: BookingTarget | undefined, who: { name: string; phone: string }): Pick<Booking, "target" | "name" | "phone" | "guardianName"> {
  const t = target ?? { kind: "본인" as const };
  if (t.kind === "본인") return { target: "본인", name: who.name, phone: who.phone };
  if (t.kind === "아이") {
    if (t.name.trim().length < 2) throw new ApiError("invalid-input", "아이 이름을 두 글자 이상 넣어 주세요");
    return { target: "아이", name: t.name.trim(), phone: who.phone, guardianName: who.name };
  }
  if (t.name.trim().length < 2) throw new ApiError("invalid-input", "방문하실 분 이름을 두 글자 이상 넣어 주세요");
  if (!/^01\d{8,9}$/.test(phoneDigits(t.phone))) throw new ApiError("invalid-input", "방문하실 분 휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)");
  if (phoneDigits(t.phone) === phoneDigits(who.phone)) throw new ApiError("invalid-input", "지금 예약자 번호예요 · 본인이면 ‘본인’을 골라 주세요");
  return { target: "다른 분", name: t.name.trim(), phone: fmtPhone(t.phone) };
}

/** 시연용 다른 고객 예약: 날마다 몇 칸을 미리 채워 '마감'이 보이게 한다 */
function demoOthers(today: string): Taken[] {
  return Array.from({ length: BOOK_DAYS }, (_, i) => addDays(today, i)).flatMap((date, i) =>
    [2, 7, 11].map((k) => ({ date, time: SLOT_TIMES[(k + i * 3) % SLOT_TIMES.length] })),
  );
}

export interface BookingDemo {
  /** 가장 최근 '승인 대기' 예약을 확정. 화면에 보일 결과 글을 돌려준다 */
  approveBooking(): string;
  /** 가장 최근 '승인 대기' 예약에 다른 시간을 제안 (같은 날 뒤쪽 빈 시간, 없으면 다음 날 첫 빈 시간) */
  proposeBookingTime(): string;
  /** 가장 최근 '승인 대기' 예약을 거절 */
  declineBooking(): string;
  /** 시계를 가장 나중에 확정된 예약 3시간 전으로 (방문 전 확인 카드를 보려고). 시간만 앞으로 간다 — 이미 그 뒤면 움직이지 않는다 */
  skipToVisitSoon(): string;
}

export function createBookingMock(ctx: MockContext, { seedDemo = false }: { seedDemo?: boolean } = {}) {
  const { store } = ctx;
  const save = (bs: Booking[]) => store.set("booking.list", bs);
  /** 내 예약. 승인 대기인 채로 만료 시각이 지난 것은 '만료'로 바꿔 저장한다 (서버가 시각을 보고 닫는 일 흉내) */
  const list = (): Booking[] => {
    const bs = store.get<Booking[]>("booking.list") ?? [];
    const now = ctx.now();
    if (!bs.some((b) => isPendingExpired(b, now))) return bs;
    const next = bs.map((b): Booking => (isPendingExpired(b, now) ? { ...b, status: "만료" } : b));
    save(next);
    return next;
  };
  const others = (): Taken[] => {
    const saved = store.get<Taken[]>("booking.others");
    if (saved) return saved;
    const seeded = seedDemo ? demoOthers(kstDate(ctx.now())) : [];
    if (seedDemo) store.set("booking.others", seeded);
    return seeded;
  };
  const linked = () => store.get<LinkStatus>("link.status") ?? { linked: false as const };

  function computeDays(exceptId?: string): BookingDay[] {
    const now = ctx.now();
    const today = kstDate(now);
    const cur = minutes(kstTime(now));
    const taken = new Set([...others(), ...list().filter((b) => b.id !== exceptId).flatMap(held)].map((s) => `${s.date} ${s.time}`));
    return Array.from({ length: BOOK_DAYS }, (_, i) => {
      const date = addDays(today, i);
      const slots: Slot[] = SLOT_TIMES.map((time) => ({
        time,
        state: date === today && minutes(time) < cur + LEAD_MIN ? "past" : taken.has(`${date} ${time}`) ? "taken" : "free",
      }));
      return { date, slots };
    });
  }

  function mustBeFree(input: BookingSlotInput, exceptId?: string) {
    const day = computeDays(exceptId).find((d) => d.date === input.date);
    const slot = day?.slots.find((s) => s.time === input.time);
    if (!day || !slot) throw new ApiError("invalid-input", "예약할 수 없는 날짜 · 시간이에요. 오늘부터 7일 안에서 골라 주세요");
    if (slot.state !== "free") throw new ApiError("slot-taken", "그 시간은 이미 찼어요. 다른 시간을 골라 주세요");
  }

  function update(id: string, f: (b: Booking) => Booking): Booking {
    const bs = list();
    const i = bs.findIndex((b) => b.id === id);
    if (i < 0) throw new ApiError("not-found", "예약을 찾을 수 없어요");
    bs[i] = f(bs[i]);
    save(bs);
    return bs[i];
  }

  const booking: BookingApi = {
    days: async (opts) => computeDays(opts?.changing),
    mine: async () => list(),
    request: async (input) => {
      const who = linked();
      if (!who.linked) throw new ApiError("not-linked", "먼저 앱 연결을 해 주세요");
      const who2 = resolveTarget(input.target, who);
      // 진행 중 = 아직 시각이 지나지 않은 예약 (상담을 마친 확정 예약은 다음 상담을 막지 않는다 — 6단계 '다음 상담 예약')
      if (list().some((b) => isOpen(b) && !isPastBooking(b, ctx.now()) && targetKey(b) === targetKey(who2))) throw new ApiError("conflict", "이 분은 이미 진행 중인 예약이 있어요");
      mustBeFree(input);
      const bs = list();
      const b: Booking = {
        id: ctx.newId("b"),
        code: String(1000 + (((bs.length + 1) * 7919) % 9000)),
        date: input.date,
        time: input.time,
        status: "승인 대기",
        ...who2,
        requestedAt: ctx.now().toISOString(),
        expiresAt: pendingExpiresAt(input, ctx.now()),
      };
      save([...bs, b]);
      return b;
    },
    change: async (id, input) => {
      const b = list().find((x) => x.id === id);
      if (!b) throw new ApiError("not-found", "예약을 찾을 수 없어요");
      if (!isOpen(b)) throw new ApiError("conflict", `${b.status} 예약은 바꿀 수 없어요`);
      if (!canChangeBooking(b, ctx.now())) throw new ApiError("conflict", CHANGE_LATE);
      mustBeFree(input, id);
      return update(id, ({ proposed: _p, ...rest }) => ({ ...rest, date: input.date, time: input.time, status: "승인 대기", expiresAt: pendingExpiresAt(input, ctx.now()) }));
    },
    cancel: async (id, reason) => {
      const b = list().find((x) => x.id === id);
      if (!b) throw new ApiError("not-found", "예약을 찾을 수 없어요");
      if (reason && !CANCEL_REASONS.includes(reason)) throw new ApiError("invalid-input", "취소 이유는 목록에서 골라 주세요");
      if (!isOpen(b)) throw new ApiError("conflict", `${b.status} 예약은 취소할 수 없어요`);
      return update(id, ({ proposed: _p, expiresAt: _e, ...rest }) => ({ ...rest, status: "취소", ...(reason ? { cancelReason: reason } : {}) }));
    },
    changeTarget: async (id, target) => {
      const b = list().find((x) => x.id === id);
      if (!b) throw new ApiError("not-found", "예약을 찾을 수 없어요");
      if (!isOpen(b)) throw new ApiError("conflict", `${b.status} 예약은 대상을 바꿀 수 없어요`);
      const who = linked();
      if (!who.linked) throw new ApiError("not-linked", "먼저 앱 연결을 해 주세요");
      const { guardianName: _g, ...rest } = b;
      const next = { ...rest, ...resolveTarget(target, who) };
      if (list().some((x) => x.id !== id && isOpen(x) && !isPastBooking(x, ctx.now()) && targetKey(x) === targetKey(next))) throw new ApiError("conflict", "이 분은 이미 진행 중인 예약이 있어요");
      return update(id, () => next);
    },
    confirmVisit: async (id) => {
      const b = list().find((x) => x.id === id);
      if (!b) throw new ApiError("not-found", "예약을 찾을 수 없어요");
      if (!showVisitCheck(b, ctx.now())) throw new ApiError("conflict", "방문 확인은 예약 4시간 전부터 1시간 전까지 할 수 있어요");
      return update(id, (x) => ({ ...x, visitConfirmed: true }));
    },
    acceptProposal: async (id) =>
      update(id, (b) => {
        if (b.status !== "시간 제안" || !b.proposed) throw new ApiError("conflict", "제안받은 시간이 없는 예약이에요");
        const { proposed, expiresAt: _e, ...rest } = b;
        return { ...rest, ...proposed, status: "확정" };
      }),
  };

  const link: Pick<LinkApi, "status" | "requestCode" | "confirm"> = {
    status: async () => linked(),
    requestCode: async ({ name, phone }) => {
      if (name.trim().length < 2) throw new ApiError("invalid-input", "이름을 두 글자 이상 넣어 주세요");
      if (!/^01\d{8,9}$/.test(phoneDigits(phone))) throw new ApiError("invalid-input", "휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)");
      store.set("link.pending", { name: name.trim(), phone: fmtPhone(phone) });
    },
    confirm: async ({ name, phone, code }) => {
      const pending = store.get<{ name: string; phone: string }>("link.pending");
      if (!pending || pending.name !== name.trim() || pending.phone !== fmtPhone(phone)) throw new ApiError("no-code", "인증번호를 먼저 받아 주세요");
      if (code.trim() !== DEMO_CODE) throw new ApiError("wrong-code", "인증번호가 맞지 않아요. 문자로 받은 6자리를 다시 확인해 주세요");
      const status: LinkStatus = { linked: true, ...pending };
      store.set("link.status", status);
      return status;
    },
  };

  /** 상담실 흉내: 가장 최근 '승인 대기' 예약 하나를 고쳐 알림 카드를 남긴다. f가 글자를 돌려주면 바꾸지 않고 그 글을 보인다 */
  function decide(f: (b: Booking) => { next: Booking; notice: Parameters<MockContext["addNotice"]>[0]; result: string } | string): string {
    const target = [...list()].reverse().find((b) => b.status === "승인 대기");
    if (!target) return "승인 대기 예약이 없어요";
    const decided = f(target);
    if (typeof decided === "string") return decided;
    const { next, notice, result } = decided;
    // 한약사가 답했으니 만료 시각은 더 쓰지 않는다
    update(target.id, () => {
      const { expiresAt: _e, ...rest } = next;
      return rest;
    });
    ctx.addNotice(notice);
    ctx.notify();
    return result;
  }

  const demo: BookingDemo = {
    approveBooking: () =>
      decide((b) => ({
        next: { ...b, status: "확정" },
        notice: { tone: "ok", title: "예약이 확정됐어요", body: `${formatSlot(b)} · 예약번호 ${b.code}` },
        result: `${formatSlot(b)} 확정`,
      })),
    proposeBookingTime: () =>
      decide((b) => {
        const days = computeDays(b.id);
        const sameDay = days.find((d) => d.date === b.date)?.slots.find((s) => s.state === "free" && s.time > b.time);
        const later = days.filter((d) => d.date > b.date).flatMap((d) => d.slots.filter((s) => s.state === "free").map((s) => ({ date: d.date, time: s.time })))[0];
        const proposed = sameDay ? { date: b.date, time: sameDay.time } : later;
        if (!proposed) return "제안할 빈 시간이 없어요";
        return {
          next: { ...b, status: "시간 제안", proposed },
          notice: { tone: "info", title: "한약사가 다른 시간을 제안했어요", body: `${formatSlot(b)} 대신 ${formatSlot(proposed)}은 어떠세요?` },
          result: `${formatSlot(proposed)} 제안`,
        };
      }),
    skipToVisitSoon: () => {
      const target = [...list()].reverse().find((b) => b.status === "확정");
      if (!target) return "승인된 예약이 없어요 (예약 확정을 먼저 눌러 주세요)";
      const goal = slotMs(target) - 3 * 3600e3;
      const now = ctx.now().getTime();
      if (goal <= now) return `${formatSlot(target)} 예약은 이미 3시간 안이에요`;
      store.set("clock.offsetMs", (store.get<number>("clock.offsetMs") ?? 0) + (goal - now));
      ctx.notify();
      return `${formatSlot(target)} 예약 3시간 전으로 넘겼어요`;
    },
    declineBooking: () =>
      decide((b) => ({
        next: { ...b, status: "거절", declineReason: DEMO_DECLINE_REASON },
        notice: { tone: "warn", title: "예약이 어려워요", body: DEMO_DECLINE_REASON },
        result: "거절",
      })),
  };

  return { api: { booking, link }, demo };
}
