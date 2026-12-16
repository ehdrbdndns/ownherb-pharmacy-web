// 가짜 구현 — 예약 · 앱 연결 영역 + 시연 페이지의 [네이버 예약 들어옴]. 전달 때 src/mock과 함께 지운다.
// 예약은 네이버 예약으로만 들어온다(ADR 0003): 고객 웹은 읽기만 하고, 시연 페이지가 들어온 예약을 흉내 낸다.
// 저장 키: booking.list(내 예약) · link.status · link.pending
import { formatSlot } from "../api/clock";
import { isOpenBooking as isOpen, isPastBooking } from "../rules/booking";
import { ApiError } from "../api/errors";
import type { Booking, BookingApi, BookingSlotInput, BookingTarget, LinkApi, LinkStatus } from "../api/types";
import { type MockContext } from "./context";

/** 가짜 구현이 통과시키는 인증번호 (문자는 보내지 않는다) */
export const DEMO_CODE = "123456";

const phoneDigits = (p: string) => p.replace(/\D/g, "");
const fmtPhone = (p: string) => phoneDigits(p).replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3");

/** 같은 사람인지 가르는 열쇠: 본인은 하나, 아이는 이름, 다른 분은 휴대폰. 진행 중 예약은 열쇠마다 하나만 */
const targetKey = (b: Pick<Booking, "target" | "name" | "phone">) =>
  b.target === "본인" ? "본인" : b.target === "아이" ? `아이:${b.name.trim()}` : `다른 분:${phoneDigits(b.phone)}`;

/** 그 대상에 진행 중 예약이 이미 있을 때 안내 — 본인이면 '이 분은'을 붙이지 않는다 */
const alreadyBooked = (b: Pick<Booking, "target">) => (b.target === "본인" ? "이미 진행 중인 예약이 있어요" : "이 분은 이미 진행 중인 예약이 있어요");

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

export interface BookingDemo {
  /** 네이버 예약이 들어와 약국이 확인했다 — 지금 연결한 사람(본인)의 확정 예약을 만든다. 화면에 보일 결과 글을 돌려준다 */
  naverBooking(input: BookingSlotInput): string;
}

export function createBookingMock(ctx: MockContext) {
  const { store } = ctx;
  const save = (bs: Booking[]) => store.set("booking.list", bs);
  const list = (): Booking[] => store.get<Booking[]>("booking.list") ?? [];
  const linked = () => store.get<LinkStatus>("link.status") ?? { linked: false as const };

  function update(id: string, f: (b: Booking) => Booking): Booking {
    const bs = list();
    const i = bs.findIndex((b) => b.id === id);
    if (i < 0) throw new ApiError("not-found", "예약을 찾을 수 없어요");
    bs[i] = f(bs[i]);
    save(bs);
    return bs[i];
  }

  const booking: BookingApi = {
    mine: async () => list(),
    changeTarget: async (id, target) => {
      const b = list().find((x) => x.id === id);
      if (!b) throw new ApiError("not-found", "예약을 찾을 수 없어요");
      if (!isOpen(b)) throw new ApiError("conflict", `${b.status} 예약은 대상을 바꿀 수 없어요`);
      const who = linked();
      if (!who.linked) throw new ApiError("not-linked", "먼저 앱을 연결해 주세요");
      const { guardianName: _g, ...rest } = b;
      const next = { ...rest, ...resolveTarget(target, who) };
      if (list().some((x) => x.id !== id && isOpen(x) && !isPastBooking(x, ctx.now()) && targetKey(x) === targetKey(next))) throw new ApiError("conflict", alreadyBooked(next));
      return update(id, () => next);
    },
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

  const demo: BookingDemo = {
    naverBooking: ({ date, time }) => {
      const who = linked();
      if (!who.linked) return "먼저 앱을 연결해 주세요";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return "날짜 · 시간을 확인해 주세요";
      const bs = list();
      if (bs.some((b) => isOpen(b) && !isPastBooking(b, ctx.now()) && b.target === "본인")) return "이미 진행 중인 예약이 있어요";
      const b: Booking = {
        id: ctx.newId("b"),
        code: String(1000 + (((bs.length + 1) * 7919) % 9000)),
        date,
        time,
        status: "확정",
        target: "본인",
        name: who.name,
        phone: who.phone,
        requestedAt: ctx.now().toISOString(),
      };
      save([...bs, b]);
      ctx.notify();
      return `${formatSlot(b)} 확정`;
    },
  };

  return { api: { booking, link }, demo };
}
