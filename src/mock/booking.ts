// 가짜 구현 — 예약 · 앱 연결 영역 + 시연 페이지의 [네이버 예약 들어옴]. 전달 때 src/mock과 함께 지운다.
// 예약은 네이버 예약으로만 들어온다(ADR 0003): 고객 웹은 읽기만 하고, 시연 페이지가 들어온 예약과 그 예약의 알림톡 링크(/r/예약코드)를 흉내 낸다.
// 앱 연결(#127): 링크의 예약과 이름 · 번호가 맞아야 이어진다. 인증번호는 없다. 링크 없이는 전에 연결한 이름 · 번호만(다시 오는 고객).
// 저장 키: booking.list(약국에 들어온 네이버 예약 전부 — 예약마다 예약자 owner · 링크 코드 linkCode를 몰래 둔다) · link.status · link.accounts(연결한 적 있는 이름 · 번호)
import { formatSlot } from "../api/clock";
import { isOpenBooking as isOpen, isPastBooking } from "../rules/booking";
import { kstDate } from "../rules/date";
import { ApiError } from "../api/errors";
import type { Booking, BookingApi, BookingSlotInput, BookingTarget, LinkApi, LinkStatus } from "../api/types";
import { type MockContext } from "./context";

const phoneDigits = (p: string) => p.replace(/\D/g, "");
const fmtPhone = (p: string) => phoneDigits(p).replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3");
/** 원문 ap73Login 번호 모양 (raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18594) */
const PHONE_OK = /^01[016789]\d{7,8}$/;

/** 맞지 않을 때 글 = 원문 이름 · 번호 화면 안내 카드 (raw/assignment/v3/ownherb-pharmacy-v13.15R.html:18600) */
export const NO_MATCH = "이름 · 번호가 네이버 예약과 같은지 확인해 주세요. 그래도 안 되면 약국에 말씀해 주세요.";

/** 가짜 서버가 예약에 몰래 붙여 두는 것: 예약자(네이버 예약에 올라온 이름 · 번호 — 예약자 바꾸기로 바뀌지 않음)와 알림톡 링크 코드. 화면에는 나가지 않는다 */
type Stored = Booking & { owner?: { name: string; phone: string }; linkCode?: string };

/** 이 예약이 그 사람(휴대폰) 것인가. 예약자가 없는 예약(시험이 저장소에 바로 넣은 것)은 연결한 사람 것으로 본다 */
export const ownedBy = (b: Stored, phone: string) => !b.owner || phoneDigits(b.owner.phone) === phoneDigits(phone);

const strip = ({ owner: _o, linkCode: _l, ...b }: Stored): Booking => b;

/** 링크를 열 수 있는 예약: 확정이고 날짜가 오늘이나 뒤 (홈 '상담까지 n일'과 같은 잣대 — rules/booking homeStage) */
const openable = (b: Stored, now: Date) => isOpen(b) && b.date >= kstDate(now);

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
  /**
   * 네이버 예약이 들어와 약국이 확인했다 — 그 이름 · 번호(비우면 지금 연결한 사람)의 확정 예약과 알림톡 링크(/r/예약코드)를 만든다.
   * 화면에 보일 결과 글을 돌려준다. 링크는 latestLink()
   */
  naverBooking(input: BookingSlotInput & { name?: string; phone?: string }): string;
  /** 마지막으로 만든 예약의 알림톡 링크 '/r/예약코드' (없으면 null) */
  latestLink(): string | null;
  /** 약국에 들어온 예약 전부 (연결 전에도 지금 상태에 보이게) */
  allBookings(): Booking[];
}

export function createBookingMock(ctx: MockContext) {
  const { store } = ctx;
  const all = (): Stored[] => store.get<Stored[]>("booking.list") ?? [];
  const saveAll = (bs: Stored[]) => store.set("booking.list", bs);
  const linked = () => store.get<LinkStatus>("link.status") ?? { linked: false as const };
  /** 연결한 사람의 예약 (연결 전이면 없음) */
  const list = (): Stored[] => {
    const who = linked();
    return who.linked ? all().filter((b) => ownedBy(b, who.phone)) : [];
  };

  function update(id: string, f: (b: Stored) => Stored): Booking {
    const bs = all();
    const i = bs.findIndex((b) => b.id === id);
    if (i < 0) throw new ApiError("not-found", "예약을 찾을 수 없어요");
    bs[i] = f(bs[i]);
    saveAll(bs);
    return strip(bs[i]);
  }

  const booking: BookingApi = {
    mine: async () => list().map(strip),
    changeTarget: async (id, target) => {
      const b = list().find((x) => x.id === id);
      if (!b) throw new ApiError("not-found", "예약을 찾을 수 없어요");
      if (!isOpen(b)) throw new ApiError("conflict", `${b.status} 예약은 대상을 바꿀 수 없어요`);
      const who = linked();
      if (!who.linked) throw new ApiError("not-linked", "먼저 앱을 연결해 주세요");
      const { guardianName: _g, ...rest } = b;
      const next: Stored = { ...rest, ...resolveTarget(target, who) };
      if (list().some((x) => x.id !== id && isOpen(x) && !isPastBooking(x, ctx.now()) && targetKey(x) === targetKey(next))) throw new ApiError("conflict", alreadyBooked(next));
      return update(id, () => next);
    },
  };

  const checkShape = (name: string, phone: string) => {
    if (name.trim().length < 2) throw new ApiError("invalid-input", "이름을 두 글자 이상 넣어 주세요");
    if (!PHONE_OK.test(phoneDigits(phone))) throw new ApiError("invalid-input", "휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)");
  };
  const same = (a: { name: string; phone: string }, name: string, phone: string) => a.name.trim() === name.trim() && phoneDigits(a.phone) === phoneDigits(phone);

  const link: Pick<LinkApi, "status" | "openLink" | "connect"> = {
    status: async () => linked(),
    openLink: async (code) => !!code && all().some((b) => b.linkCode === code && openable(b, ctx.now())),
    connect: async ({ code, name, phone }) => {
      checkShape(name, phone);
      const accounts = store.get<{ name: string; phone: string }[]>("link.accounts") ?? [];
      const ok =
        code === null
          ? accounts.some((a) => same(a, name, phone))
          : all().some((b) => b.linkCode === code && openable(b, ctx.now()) && !!b.owner && same(b.owner, name, phone));
      if (!ok) throw new ApiError("no-match", NO_MATCH);
      const status: LinkStatus = { linked: true, name: name.trim(), phone: fmtPhone(phone) };
      if (!accounts.some((a) => same(a, name, phone))) store.set("link.accounts", [...accounts, { name: status.name, phone: status.phone }]);
      store.set("link.status", status);
      return status;
    },
  };

  /** 알림톡 링크 코드: 소문자 · 숫자 8자 (4자리 방문 예약번호와 따로 — 링크로 예약을 짐작하기 어렵게) */
  const newLinkCode = () => {
    const used = new Set(all().map((b) => b.linkCode));
    for (;;) {
      const c = Array.from({ length: 8 }, () => "abcdefghijkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 32)]).join("");
      if (!used.has(c)) return c;
    }
  };

  const demo: BookingDemo = {
    naverBooking: ({ date, time, name, phone }) => {
      const me = linked();
      const who = name?.trim() || phone?.trim() ? { name: name?.trim() ?? "", phone: phone ?? "" } : me.linked ? { name: me.name, phone: me.phone } : null;
      if (!who) return "이름과 휴대폰 번호를 넣어 주세요";
      if (who.name.length < 2) return "이름을 두 글자 이상 넣어 주세요";
      if (!PHONE_OK.test(phoneDigits(who.phone))) return "휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return "날짜 · 시간을 확인해 주세요";
      const bs = all();
      // 같은 사람(예약자 휴대폰)의 진행 중 본인 예약은 하나만. 예약자가 없는 예약은 연결한 사람 것
      const ownerPhone = (b: Stored) => b.owner?.phone ?? (me.linked ? me.phone : "");
      if (bs.some((b) => isOpen(b) && !isPastBooking(b, ctx.now()) && b.target === "본인" && phoneDigits(ownerPhone(b)) === phoneDigits(who.phone))) return "이미 진행 중인 예약이 있어요";
      const owner = { name: who.name, phone: fmtPhone(who.phone) };
      const b: Stored = {
        id: ctx.newId("b"),
        code: String(1000 + (((bs.length + 1) * 7919) % 9000)),
        date,
        time,
        status: "확정",
        target: "본인",
        name: owner.name,
        phone: owner.phone,
        requestedAt: ctx.now().toISOString(),
        owner,
        linkCode: newLinkCode(),
      };
      saveAll([...bs, b]);
      store.set("booking.latestLink", `/r/${b.linkCode}`);
      ctx.notify();
      return `${formatSlot(b)} 확정 · ${owner.name}`;
    },
    latestLink: () => store.get<string>("booking.latestLink") ?? null,
    allBookings: () => all().map(strip),
  };

  return { api: { booking, link }, demo };
}
