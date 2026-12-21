// 가짜 구현 — 예약은 읽기만 (ADR 0003). 시연 [네이버 예약 들어옴]이 이름 · 번호 · 날짜 · 시간으로 확정 예약과 그 예약의 알림톡 링크(/r/예약코드)를 만든다.
// 앱 연결은 링크의 예약 + 이름 · 번호가 맞아야 이어진다(#127). 인증번호는 없다.
import { createMemoryMock } from ".";
import { LINK_PREFIX } from "../rules/link";
import { linked, NOW, rejects } from "./testKit";

const MINJI = { name: "김민지", phone: "010-1234-5678" };
const codeOf = (link: string | null) => link!.slice(LINK_PREFIX.length);

/** 시연: 네이버 예약을 넣고 그 예약의 링크 코드를 돌려준다 */
function book(mock: ReturnType<typeof createMemoryMock>, input: { name?: string; phone?: string; date?: string; time?: string } = {}) {
  const { text, link } = mock.demo.naverBooking({ ...MINJI, date: "2026-12-15", time: "11:00", ...input });
  return { text, link, code: codeOf(link) };
}

describe("예약 (가짜 구현)", () => {
  it("API에는 내 예약 보기 · 예약자 바꾸기만 있다", () => {
    expect(Object.keys(createMemoryMock({ now: NOW }).api.booking).sort()).toEqual(["changeTarget", "mine"]);
  });

  it("[네이버 예약 들어옴] — 이름 · 번호 · 날짜 · 시간으로 확정 예약 하나와 그 예약의 링크(/r/예약코드). 연결 전에는 내 예약에 보이지 않는다", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { text, link, code } = book(mock);
    expect(text).toBe("12월 15일 (화) 11:00 확정 · 김민지");
    expect(link).toMatch(/^\/r\/[a-z0-9]{8}$/);
    expect(code).not.toMatch(/^\d{4}$/);
    expect(await mock.api.booking.mine()).toEqual([]);
  });

  it("[네이버 예약 들어옴] — 이름 · 번호가 틀리면 만들지 않는다. 같은 사람이 진행 중 예약이 있으면 더 만들지 않는다", () => {
    const mock = createMemoryMock({ now: NOW });
    expect(mock.demo.naverBooking({ name: "김", phone: "010-1234-5678", date: "2026-12-15", time: "11:00" })).toEqual({ text: "이름을 두 글자 이상 넣어 주세요", link: null });
    expect(mock.demo.naverBooking({ name: "김민지", phone: "1234", date: "2026-12-15", time: "11:00" })).toEqual({ text: "휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)", link: null });
    book(mock);
    expect(mock.demo.naverBooking({ ...MINJI, date: "2026-12-16", time: "11:00" }).text).toBe("이미 진행 중인 예약이 있어요");
    // 다른 사람은 따로
    expect(mock.demo.naverBooking({ name: "이민수", phone: "010-9999-8888", date: "2026-12-16", time: "11:00" }).text).toMatch(/확정/);
  });

  it("[네이버 예약 들어옴] — 이름 · 번호를 비우면 지금 연결한 사람, 연결 전이면 넣어 달라고 한다", async () => {
    const mock = createMemoryMock({ now: NOW });
    expect(mock.demo.naverBooking({ date: "2026-12-15", time: "11:00" }).text).toBe("이름과 휴대폰 번호를 넣어 주세요");
    await linked(mock.api, mock.demo);
    expect(await mock.api.booking.mine()).toHaveLength(1);
  });

  it("예약자 바꾸기 — 다른 분으로 바꾸면 그분 이름 · 번호, 시간 · 상태는 그대로 · 내 예약에 그대로 남는다", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api, mock.demo);
    const [b] = await mock.api.booking.mine();
    const next = await mock.api.booking.changeTarget(b.id, { kind: "다른 분", name: "이민수", phone: "01099998888" });
    expect(next).toMatchObject({ target: "다른 분", name: "이민수", phone: "01099998888", date: "2026-12-15", time: "11:00", status: "확정" });
    expect(await mock.api.booking.mine()).toMatchObject([{ id: b.id, target: "다른 분" }]);
  });
});

describe("앱 연결 — 알림톡 링크 열기 · 이름 · 번호로 연결 (#127)", () => {
  it("API 연결 영역에 인증번호 보내기 · 확인이 없고 링크 열기 · 연결하기가 있다", () => {
    const keys = Object.keys(createMemoryMock({ now: NOW }).api.link);
    expect(keys).toEqual(expect.arrayContaining(["status", "openLink", "connect"]));
    expect(keys).not.toContain("requestCode");
    expect(keys).not.toContain("confirm");
  });

  it("링크 열기 — 확정된 예약이면 true, 없는 코드는 false (이름 · 번호 · 날짜는 알려 주지 않는다)", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { code } = book(mock);
    expect(await mock.api.link.openLink(code)).toBe(true);
    expect(await mock.api.link.openLink("zzzzzzzz")).toBe(false);
    expect(await mock.api.link.openLink("")).toBe(false);
  });

  it("링크 열기 — 취소된 예약 · 완료된 예약 · 날짜가 지난 예약은 false", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { code } = book(mock);
    const setStatus = (status: string) => mock.store.set("booking.list", mock.store.get<{ status: string }[]>("booking.list")!.map((b) => ({ ...b, status })));
    setStatus("취소");
    expect(await mock.api.link.openLink(code)).toBe(false);
    setStatus("완료");
    expect(await mock.api.link.openLink(code)).toBe(false);
    setStatus("확정");
    expect(await mock.api.link.openLink(code)).toBe(true);
    mock.demo.advanceDays(2); // 12월 16일 — 15일 예약은 지났다
    expect(await mock.api.link.openLink(code)).toBe(false);
  });

  it("연결하기 — 링크의 예약과 이름 · 번호가 맞으면 연결 · 내 예약이 보인다 (번호는 '-' 없이 넣어도 된다 · 저장은 숫자만 #129)", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { code } = book(mock);
    expect(await mock.api.link.connect({ linkCode: code, name: " 김민지 ", phone: "01012345678" })).toEqual({ linked: true, name: "김민지", phone: "01012345678" });
    expect(await mock.api.link.status()).toEqual({ linked: true, name: "김민지", phone: "01012345678" });
    expect(await mock.api.booking.mine()).toMatchObject([{ date: "2026-12-15", time: "11:00", status: "확정", target: "본인", name: "김민지", phone: "01012345678" }]);
  });

  it("연결하기 — 이름이나 번호가 예약과 다르면 no-match(원문 안내 글), 연결하지 않는다", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { code } = book(mock);
    for (const who of [
      { name: "김민수", phone: "010-1234-5678" },
      { name: "김민지", phone: "010-1234-5679" },
    ]) {
      const e = await rejects(mock.api.link.connect({ linkCode: code, ...who }));
      expect(e.code).toBe("no-match");
      expect(e.message).toBe("이름과 번호가 네이버 예약과 같은지 확인해 주세요. 그래도 안 되면 약국에 말씀해 주세요.");
    }
    expect((await mock.api.link.status()).linked).toBe(false);
  });

  it("연결하기 — 링크만 알아도 남의 예약은 볼 수 없다: 다른 사람 예약의 코드 + 내 이름 · 번호는 no-match", async () => {
    const mock = createMemoryMock({ now: NOW });
    const other = book(mock, { name: "이민수", phone: "010-9999-8888" });
    book(mock);
    expect((await rejects(mock.api.link.connect({ linkCode: other.code, ...MINJI }))).code).toBe("no-match");
  });

  it("연결하기 — 없는 코드 · 취소된 예약의 코드는 링크 없이와 같다: 열 수 있는 내 예약이 없으면 no-match (사용자 결정 2026-12-18)", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { code } = book(mock);
    mock.store.set("booking.list", mock.store.get<{ status: string }[]>("booking.list")!.map((b) => ({ ...b, status: "취소" })));
    expect((await rejects(mock.api.link.connect({ linkCode: "zzzzzzzz", ...MINJI }))).code).toBe("no-match");
    expect((await rejects(mock.api.link.connect({ linkCode: code, ...MINJI }))).code).toBe("no-match");
    book(mock, { date: "2026-12-20" }); // 새 예약이 열려 있으면 틀린 코드로 열었어도 이어진다
    expect(await mock.api.link.connect({ linkCode: "zzzzzzzz", ...MINJI })).toMatchObject({ linked: true, name: "김민지" });
  });

  it("연결하기 — 이름 2자 미만 · 번호 모양이 틀리면 invalid-input", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { code } = book(mock);
    expect((await rejects(mock.api.link.connect({ linkCode: code, name: "김", phone: MINJI.phone }))).code).toBe("invalid-input");
    expect((await rejects(mock.api.link.connect({ linkCode: code, name: "김민지", phone: "010-12" }))).code).toBe("invalid-input");
    expect((await rejects(mock.api.link.connect({ linkCode: code, name: "김민지", phone: "020-1234-5678" }))).code).toBe("invalid-input");
  });

  it("링크 없이 처음인 사람 — 열 수 있는 네이버 예약과 이름 · 번호가 맞으면 연결 · 내 예약만 보인다 (사용자 결정 2026-12-18)", async () => {
    const mock = createMemoryMock({ now: NOW });
    book(mock, { name: "이민수", phone: "010-9999-8888" });
    book(mock);
    expect(await mock.api.link.connect({ linkCode: null, name: "이민수", phone: "01099998888" })).toEqual({ linked: true, name: "이민수", phone: "01099998888" });
    expect(await mock.api.booking.mine()).toMatchObject([{ name: "이민수", phone: "01099998888" }]);
  });

  it("링크 없이 처음인 사람 — 예약이 없거나 · 이름이나 번호가 다르거나 · 예약이 취소 · 지났으면 no-match", async () => {
    const mock = createMemoryMock({ now: NOW });
    expect((await rejects(mock.api.link.connect({ linkCode: null, ...MINJI }))).code).toBe("no-match");
    book(mock);
    expect((await rejects(mock.api.link.connect({ linkCode: null, name: "김민수", phone: MINJI.phone }))).code).toBe("no-match");
    expect((await rejects(mock.api.link.connect({ linkCode: null, name: MINJI.name, phone: "010-1234-5679" }))).code).toBe("no-match");
    mock.store.set("booking.list", mock.store.get<{ status: string }[]>("booking.list")!.map((b) => ({ ...b, status: "취소" })));
    expect((await rejects(mock.api.link.connect({ linkCode: null, ...MINJI }))).code).toBe("no-match");
    expect((await mock.api.link.status()).linked).toBe(false);
  });

  it("다시 오는 고객 — 링크 없이도 전에 연결한 이름 · 번호면 다시 연결된다", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api, mock.demo);
    mock.store.set("link.status", { linked: false }); // 다른 기기 · 다시 연결 흉내
    expect(await mock.api.link.connect({ linkCode: null, name: "김민지", phone: "01012345678" })).toMatchObject({ linked: true, name: "김민지" });
    expect((await rejects(mock.api.link.connect({ linkCode: null, name: "김민지", phone: "010-0000-0000" }))).code).toBe("no-match");
  });

  it("다시 오는 고객 — 링크의 예약이 연결 전에 취소 · 지났으면 전에 연결한 이름 · 번호로 이어진다. 처음인 사람은 안 된다", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api, mock.demo);
    mock.store.set("link.status", { linked: false });
    const cancelAll = () => mock.store.set("booking.list", mock.store.get<{ status: string }[]>("booking.list")!.map((b) => ({ ...b, status: "취소" })));
    cancelAll(); // 첫 예약은 끝났다
    const stale = book(mock, { date: "2026-12-20" });
    const stranger = book(mock, { name: "이민수", phone: "010-9999-8888", date: "2026-12-20" });
    cancelAll(); // 두 링크의 예약이 그새 취소됨
    expect(await mock.api.link.connect({ linkCode: stale.code, ...MINJI })).toMatchObject({ linked: true, name: "김민지" });
    mock.store.set("link.status", { linked: false });
    expect((await rejects(mock.api.link.connect({ linkCode: stranger.code, name: "이민수", phone: "010-9999-8888" }))).code).toBe("no-match");
  });

  it("다시 오는 고객 — 다음 예약의 새 링크로도 같은 화면에서 다시 연결한다", async () => {
    const mock = createMemoryMock({ now: NOW });
    await linked(mock.api, mock.demo);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    mock.store.set("link.status", { linked: false });
    const next = book(mock, { date: "2026-12-28" });
    expect(await mock.api.link.openLink(next.code)).toBe(true);
    await mock.api.link.connect({ linkCode: next.code, ...MINJI });
    expect((await mock.api.booking.mine()).map((b) => `${b.date} ${b.status}`)).toEqual(["2026-12-15 완료", "2026-12-28 확정"]);
  });

  it("수령 완료는 연결한 사람의 예약만 '완료'로 — 다른 사람 예약은 그대로 열린다", async () => {
    const mock = createMemoryMock({ now: NOW });
    const other = book(mock, { name: "이민수", phone: "010-9999-8888" });
    await linked(mock.api, mock.demo);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    expect(await mock.api.link.openLink(other.code)).toBe(true);
  });
});
