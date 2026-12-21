// 휴대폰 번호 칸 '-' 자동 (#129) — 앱 연결 · 시연 '네이버 예약' 칸은 원문 fmtPh :18575 (src/rules/phone). 보호자 번호 칸은 문자 동의와 함께 뺐다 (사용자 결정 2026-12-21).
// 치는 동안 '-'가 들어가고, 숫자 아닌 글자는 버리고, 11자리에서 멈추고, API에는 숫자만 간다. 커서는 같은 숫자 자리에 남는다.
import { fireEvent, screen, within } from "@testing-library/react";
import { createMemoryMock } from "../mock";
import { fromLink } from "../test/onboard";
import { renderApp } from "../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

/** 보호자 동의 화면의 휴대폰 요청 칸까지 */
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
