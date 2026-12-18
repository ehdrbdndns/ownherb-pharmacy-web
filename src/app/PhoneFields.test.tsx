// 휴대폰 번호 칸 '-' 자동 (#129) — 앱 연결 · 시연 '네이버 예약' 칸은 원문 fmtPh :18575, 보호자 칸은 원문 phFmt :28188 (src/rules/phone).
// 치는 동안 '-'가 들어가고, 숫자 아닌 글자는 버리고, 11자리에서 멈추고, API에는 숫자만 간다. 커서는 같은 숫자 자리에 남는다.
import { fireEvent, screen, within } from "@testing-library/react";
import { createMemoryMock, type Mock } from "../mock";
import { fromLink } from "../test/onboard";
import { renderApp } from "../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

/** 보호자 동의 화면의 휴대폰 요청 칸까지 */
async function guardianField(mock: Mock) {
  const r = renderApp({ path: "/check", now: NOW, mock });
  await r.user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
  await r.user.click(screen.getByRole("button", { name: /^다음( · 확인으로)?$/ }));
  await screen.findByRole("heading", { level: 1, name: "아이: 정보 이용에 동의해 주세요" });
  await r.user.click(screen.getByRole("button", { name: /보호자 없이 왔어요/ }));
  return { ...r, phone: screen.getByRole("textbox", { name: "보호자 휴대폰 번호" }) as HTMLInputElement };
}

async function connectScreen() {
  const r = fromLink({ now: NOW });
  await r.user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
  const phone = (await screen.findByRole("textbox", { name: "휴대폰 번호" })) as HTMLInputElement;
  return { ...r, phone };
}

describe("앱 연결 — 휴대폰 번호 칸", () => {
  it("숫자만 쳐도 '-'가 들어간다 (8자리부터 3-가운데-4)", async () => {
    const { user, phone } = await connectScreen();
    await user.type(phone, "0101234");
    expect(phone).toHaveValue("0101234");
    await user.type(phone, "567");
    expect(phone).toHaveValue("010-123-4567");
    await user.type(phone, "8");
    expect(phone).toHaveValue("010-1234-5678");
  });

  it("숫자가 아닌 글자는 들어가지 않고 11자리에서 멈춘다", async () => {
    const { user, phone } = await connectScreen();
    await user.type(phone, "01a0-1b2 3");
    expect(phone).toHaveValue("010123");
    await user.type(phone, "4567899999");
    expect(phone).toHaveValue("010-1234-5678");
  });

  it("[확인하고 시작]은 숫자만 보낸다", async () => {
    const { user, phone, mock } = await connectScreen();
    const connect = vi.spyOn(mock.api.link, "connect");
    await user.type(screen.getByRole("textbox", { name: "이름" }), "김지수");
    await user.type(phone, "010-1234-5678");
    await user.click(screen.getByRole("button", { name: "확인하고 시작" }));
    expect(connect).toHaveBeenCalledWith(expect.objectContaining({ name: "김지수", phone: "01012345678" }));
    expect(await mock.api.link.status()).toEqual({ linked: true, name: "김지수", phone: "01012345678" });
  });

  it("가운데에 치거나 지워도 커서는 같은 숫자 자리에 남는다", async () => {
    const { user, phone } = await connectScreen();
    await user.type(phone, "0101234567");
    expect(phone).toHaveValue("010-123-4567");
    // '010-1' 뒤(위치 5)에 9 → 010-1923-4567, 커서는 9 바로 뒤
    await user.type(phone, "9", { initialSelectionStart: 5, initialSelectionEnd: 5 });
    expect(phone).toHaveValue("010-1923-4567");
    expect(phone.selectionStart).toBe(6);
    // 가운데에 글자 → 그대로, 커서도 그대로
    await user.type(phone, "x", { initialSelectionStart: 6, initialSelectionEnd: 6 });
    expect(phone).toHaveValue("010-1923-4567");
    expect(phone.selectionStart).toBe(6);
    // 11자리가 차면 가운데에 쳐도 끝 숫자를 밀어내지 않는다
    await user.type(phone, "5", { initialSelectionStart: 6, initialSelectionEnd: 6 });
    expect(phone).toHaveValue("010-1923-4567");
    expect(phone.selectionStart).toBe(6);
    // 두 번째 '-' 바로 뒤(위치 9)에서 Backspace → 앞 숫자 3이 지워진다
    await user.type(phone, "{Backspace}", { initialSelectionStart: 9, initialSelectionEnd: 9 });
    expect(phone).toHaveValue("010-192-4567");
    expect(phone.selectionStart).toBe(7);
    // 가운데 숫자 지우기 → 커서는 지운 자리
    await user.type(phone, "{Backspace}", { initialSelectionStart: 6, initialSelectionEnd: 6 });
    expect(phone).toHaveValue("010-12-4567");
    expect(phone.selectionStart).toBe(5);
  });

  it("나라 번호(+82)로 붙여 넣거나 자동 채워도 0으로 시작하는 숫자가 된다", async () => {
    const { user, phone } = await connectScreen();
    await user.click(phone);
    await user.paste("+82 10-1234-5678");
    expect(phone).toHaveValue("010-1234-5678");
    // 자동 채움 흉내 — 값이 한 번에 들어온다
    await user.clear(phone);
    fireEvent.input(phone, { target: { value: "82 10-9999-8888" } });
    expect(phone).toHaveValue("010-9999-8888");
  });

  it("글자 조합(IME) 중에는 칸 글을 덮어쓰지 않고, 조합이 끝나면 숫자만 남긴다", async () => {
    const { user, phone } = await connectScreen();
    await user.type(phone, "010");
    fireEvent.compositionStart(phone);
    fireEvent.input(phone, { target: { value: "010ㄱ" }, isComposing: true });
    expect(phone).toHaveValue("010ㄱ");
    fireEvent.input(phone, { target: { value: "010가" }, isComposing: true });
    expect(phone).toHaveValue("010가");
    fireEvent.compositionEnd(phone, { data: "가" });
    expect(phone).toHaveValue("010");
  });
});

/** 앱 연결 · 앱 동의 + 내일 11:00 아이 확정 예약 */
function withKidBooking(): Mock {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, name: "김민지", phone: "01012345678" });
  mock.store.set("link.consent", { ver: "v13.15R", req: { age: true, basic: true, sens: true }, opt: {}, at: NOW.toISOString(), updatedAt: NOW.toISOString() });
  mock.store.set("booking.list", [
    { id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "아이", name: "김하준", phone: "01012345678", requestedAt: NOW.toISOString() },
  ]);
  return mock;
}

describe("보호자 휴대폰 번호 칸", () => {
  it("치는 동안 '-'가 들어가고, 글자 · 12번째 숫자는 버리고, 요청에는 숫자만 간다 · 보낸 번호는 '-'로 보인다", async () => {
    const mock = withKidBooking();
    const { user, phone } = await guardianField(mock);
    await user.type(screen.getByRole("textbox", { name: "보호자 이름" }), "김보호");
    expect(phone).toHaveAttribute("inputmode", "numeric");
    await user.type(phone, "010");
    expect(phone).toHaveValue("010");
    await user.type(phone, "2");
    expect(phone).toHaveValue("010-2");
    await user.type(phone, "a222");
    expect(phone).toHaveValue("010-2222");
    await user.type(phone, "333");
    expect(phone).toHaveValue("010-2222-333");
    await user.type(phone, "39");
    expect(phone).toHaveValue("010-2222-3333");
    const req = vi.spyOn(mock.api.check, "requestGuardian");
    await user.click(screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" }));
    expect(req).toHaveBeenCalledWith({ name: "김보호", phone: "01022223333" });
    expect(await screen.findByText(/김보호 님 · 010-2222-3333/)).toBeInTheDocument();
    expect((await mock.api.check.guardian()).phone).toBe("01022223333");
  });
});

describe("보호자 휴대폰 번호 칸 — 보내기 단추 (원문 :28200 · :28232 이름 2자 · 숫자 10자리 이상)", () => {
  it("9자리면 막히고, 01로 시작하지 않아도 10자리면 눌린다", async () => {
    const { user, phone } = await guardianField(withKidBooking());
    await user.type(screen.getByRole("textbox", { name: "보호자 이름" }), "김보호");
    const send = screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" });
    await user.type(phone, "021234567");
    expect(send).toBeDisabled();
    await user.type(phone, "8");
    expect(phone).toHaveValue("021-2345-678");
    expect(send).toBeEnabled();
  });
});

describe("보호자 휴대폰 번호 칸 — 커서", () => {
  it("4자리에서 '-'가 생겨도 커서는 친 숫자 뒤, '-' 뒤에서 지우면 앞 숫자가 지워진다", async () => {
    const { user, phone } = await guardianField(withKidBooking());
    await user.type(phone, "0102");
    expect(phone).toHaveValue("010-2");
    expect(phone.selectionStart).toBe(5);
    // '010-' 뒤(위치 4)에 9 → 010-92, 커서는 9 뒤
    await user.type(phone, "9", { initialSelectionStart: 4, initialSelectionEnd: 4 });
    expect(phone).toHaveValue("010-92");
    expect(phone.selectionStart).toBe(5);
    // '-' 뒤(위치 4)에서 Backspace → 앞 숫자 0이 지워져 01 92 → 0192
    await user.type(phone, "{Backspace}", { initialSelectionStart: 4, initialSelectionEnd: 4 });
    expect(phone).toHaveValue("019-2");
    expect(phone.selectionStart).toBe(2);
  });
});

describe("시연 페이지 '네이버 예약' 휴대폰 칸 (같은 규칙)", () => {
  it("처음 값도 '-'로 보이고, 치는 동안 '-'가 들어가고, 예약에는 숫자만 남는다", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { user } = renderApp({ path: "/demo", now: NOW, mock });
    const group = await screen.findByRole("group", { name: "네이버 예약" });
    const phone = within(group).getByLabelText("예약자 휴대폰 번호") as HTMLInputElement;
    expect(phone).toHaveValue("010-1234-5678");
    expect(phone).toHaveAttribute("inputmode", "tel");
    await user.clear(phone);
    await user.type(phone, "010o99998888");
    expect(phone).toHaveValue("010-9999-8888");
    await user.click(within(group).getByTestId("demo-naver-booking"));
    expect(mock.store.get<{ phone: string }[]>("booking.list")?.at(-1)?.phone).toBe("01099998888");
  });
});
