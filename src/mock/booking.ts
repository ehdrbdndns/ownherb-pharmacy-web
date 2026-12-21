// 가짜 구현 — 예약 · 앱 연결 영역 + 시연 페이지의 [네이버 예약 들어옴]. 전달 때 src/mock과 함께 지운다.
// 예약은 네이버 예약으로만 들어온다(ADR 0003): 고객 웹은 읽기만 하고, 시연 페이지가 들어온 예약과 그 예약의 알림톡 링크(/r/예약코드)를 흉내 낸다.
// 앱 연결(#127): 링크의 예약과 이름 · 번호가 맞아야 이어진다. 인증번호는 없다. 링크 없이(또는 링크의 예약이 그새 취소 · 지남)는 전에 연결한 이름 · 번호이거나
//   열 수 있는 네이버 예약(확정 · 날짜가 지나지 않음)의 예약자와 이름 · 번호가 같으면 이어진다 (사용자 결정 2026-12-18).
// 저장 키: booking.list(약국에 들어온 네이버 예약 전부 — 예약마다 예약자 owner · 알림톡 링크 예약코드 linkCode를 몰래 둔다) · link.status · link.accounts(연결한 적 있는 이름 · 번호)
import { formatSlot } from "../api/clock";
import { isOpenBooking as isOpen, isPastBooking } from "../rules/booking";
import { kstDate } from "../rules/date";
import { CONNECT_HELP, linkPath, phoneOk } from "../rules/link";
// 휴대폰은 숫자만 저장 · 비교한다 (#129) — '-'는 화면이 보일 때 넣는다
import { phoneDigits } from "../rules/phone";
import { ApiError } from "../api/errors";
import type { Booking, BookingApi, BookingSlotInput, BookingTarget, LinkApi, LinkStatus } from "../api/types";
import { type MockContext } from "./context";

/** 보호자 동의 저장 키 (가짜 상담 전 체크 mock/check.ts와 같은 저장소 — 대상을 바꾸면 그 예약 것을 지운다) */
const GUARDIAN_KEY = "check.guardian";

/** 가짜 서버가 예약에 몰래 붙여 두는 것: 예약자(네이버 예약에 올라온 이름 · 번호 — 예약자 바꾸기로 바뀌지 않음)와 알림톡 링크 예약코드(방문 예약번호 code와 다르다). 화면에는 나가지 않는다 */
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
  if (!/^01\d{8,9}$/.test(t.phone.replace(/\D/g, ""))) throw new ApiError("invalid-input", "방문하실 분 휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)");
  if (phoneDigits(t.phone) === phoneDigits(who.phone)) throw new ApiError("invalid-input", "지금 예약자 번호예요 · 본인이면 ‘본인’을 골라 주세요");
  return { target: "다른 분", name: t.name.trim(), phone: phoneDigits(t.phone) };
}

export interface BookingDemo {
  /**
   * 네이버 예약이 들어와 약국이 확인했다 — 그 이름 · 번호(비우면 지금 연결한 사람)의 확정 예약과 알림톡 링크(/r/예약코드)를 만든다.
   * 화면에 보일 결과 글(text)과 그 예약의 링크(link, 못 만들었으면 null)를 돌려준다
   */
  naverBooking(input: BookingSlotInput & { name?: string; phone?: string }): { text: string; link: string | null };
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
      const changed = update(id, () => next);
      // 상담받을 사람이 바뀌었으니 앞 대상의 보호자 요청 · 동의를 지운다 — 같은 아이로 돌아와도 새로 받는다 (#130). 이어서 하기 답은 두고, 되돌릴 칸은 화면이 정한다(rules/check/target forTarget)
      const { [id]: _old, ...guardians } = store.get<Record<string, unknown>>(GUARDIAN_KEY) ?? {};
      store.set(GUARDIAN_KEY, guardians);
      return changed;
    },
  };

  const checkShape = (name: string, phone: string) => {
    if (name.trim().length < 2) throw new ApiError("invalid-input", "이름을 두 글자 이상 넣어 주세요");
    if (!phoneOk(phone)) throw new ApiError("invalid-input", "휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)");
  };
  const same = (a: { name: string; phone: string }, name: string, phone: string) => a.name.trim() === name.trim() && phoneDigits(a.phone) === phoneDigits(phone);
  /** 열 수 있는 링크의 예약 (없으면 undefined) */
  const linkOf = (linkCode: string) => (linkCode ? all().find((b) => b.linkCode === linkCode && openable(b, ctx.now())) : undefined);

  const link: Pick<LinkApi, "status" | "openLink" | "connect"> = {
    status: async () => linked(),
    openLink: async (linkCode) => !!linkOf(linkCode),
    connect: async ({ linkCode, name, phone }) => {
      checkShape(name, phone);
      const accounts = store.get<{ name: string; phone: string }[]>("link.accounts") ?? [];
      // 열 수 있는 링크면 그 예약의 예약자와 견준다. 링크가 없거나 그새 취소 · 지났으면 다시 오는 고객(전에 연결한 이름 · 번호)이거나
      // 열 수 있는 네이버 예약의 예약자와 이름 · 번호가 같으면 이어진다 — 알림톡 링크 없이도 (사용자 결정 2026-12-18)
      const booking = linkCode ? linkOf(linkCode) : undefined;
      const ok = booking
        ? !!booking.owner && same(booking.owner, name, phone)
        : accounts.some((a) => same(a, name, phone)) || all().some((b) => !!b.owner && openable(b, ctx.now()) && same(b.owner, name, phone));
      if (!ok) throw new ApiError("no-match", CONNECT_HELP);
      const status: LinkStatus = { linked: true, name: name.trim(), phone: phoneDigits(phone) };
      if (!accounts.some((a) => same(a, name, phone))) store.set("link.accounts", [...accounts, { name: status.name, phone: status.phone }]);
      store.set("link.status", status);
      return status;
    },
  };

  /** 알림톡 링크 예약코드: 소문자 · 숫자 8자 (4자리 방문 예약번호와 따로 — 링크로 예약을 짐작하기 어렵게) */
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
      const fail = (text: string) => ({ text, link: null });
      if (!who) return fail("이름과 휴대폰 번호를 넣어 주세요");
      if (who.name.length < 2) return fail("이름을 두 글자 이상 넣어 주세요");
      if (!phoneOk(who.phone)) return fail("휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return fail("날짜 · 시간을 확인해 주세요");
      const bs = all();
      // 같은 사람(예약자 휴대폰)의 진행 중 본인 예약은 하나만. 예약자가 없는 예약은 연결한 사람 것
      const ownerPhone = (b: Stored) => b.owner?.phone ?? (me.linked ? me.phone : "");
      if (bs.some((b) => isOpen(b) && !isPastBooking(b, ctx.now()) && b.target === "본인" && phoneDigits(ownerPhone(b)) === phoneDigits(who.phone))) return fail("이미 진행 중인 예약이 있어요");
      const owner = { name: who.name, phone: phoneDigits(who.phone) };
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
      ctx.notify();
      return { text: `${formatSlot(b)} 확정 · ${owner.name}`, link: linkPath(b.linkCode!) };
    },
    allBookings: () => all().map(strip),
  };

  return { api: { booking, link }, demo };
}
