// 아이 체크 · 보호자 동의 화면 (티켓 #112). API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
// 근거: 아이 길 대상 화면 안 '만 14세 미만인가요?'(#130) → 보호자 동의 → 생년월일 N:56973, 보호자 동의 방법 2가지 · 링크 10분 · 최대 3번 N:1855 · N:28186-28230.
import { act, screen, within } from "@testing-library/react";
import { createMemoryMock, type Mock } from "../../mock";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김민지", phone: "010-1234-5678" };
const KIND = { self: "본인", kid: "아이", other: "다른 분" } as const;

/** 앱 연결 · 앱 동의 + 내일 11:00 확정 예약(대상 target)을 미리 채운 가짜 구현 */
function withBooking(target: keyof typeof KIND = "kid"): Mock {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("link.consent", { ver: "v13.15R", req: { age: true, basic: true, sens: true }, opt: {}, at: NOW.toISOString(), updatedAt: NOW.toISOString() });
  mock.store.set("booking.list", [
    { id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: KIND[target], name: target === "kid" ? "김하준" : ME.name, phone: ME.phone, requestedAt: NOW.toISOString() },
  ]);
  return mock;
}

const h1 = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name });
const next = () => screen.getByRole("button", { name: /^다음( · 확인으로)?$/ });

async function demoAgree(user: ReturnType<typeof renderApp>["user"]) {
  const panel = screen.getByTestId("demo-side");
  await user.click(within(panel).getByTestId("demo-guardian-agree"));
}

async function sendRequest(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(screen.getByRole("button", { name: /보호자 없이 하고 있어요/ }));
  await user.type(screen.getByRole("textbox", { name: "보호자 이름" }), "김보호");
  await user.type(screen.getByRole("textbox", { name: "보호자 휴대폰 번호" }), "01022223333");
  await user.click(screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" }));
}

describe("아이 체크 — 보호자 휴대폰으로 동의 요청", () => {
  it("만 14세 미만인가요? → 보호자 동의 요청 → 기다림 → 시연 페이지 '보호자 동의함' → 그 자리에서 이어서 생년월일 · 체크, 답은 아이 대상으로 저장", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });

    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());

    expect(await h1("보호자 동의")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    expect(screen.getByText("보호자 동의를 받아야 다음으로 갈 수 있어요")).toBeInTheDocument();
    await sendRequest(user);

    expect(await screen.findByText("보호자 동의를 기다리는 중이에요")).toBeInTheDocument();
    expect(screen.getByText(/김보호 님 · 010-2222-3333/)).toBeInTheDocument();
    expect(screen.getByText(/14:10까지 · 3번 중 1번/)).toBeInTheDocument();
    expect(next()).toBeDisabled();
    // 동의 전에는 아이 답을 저장하지 않는다 (빈 답 · 화면 자리만 남을 수 있음)
    expect((await api.check.draft())?.under14).toBeUndefined();

    await demoAgree(user);
    expect(await screen.findByText("보호자 동의 완료")).toBeInTheDocument();
    expect(screen.getByText(/김보호 님 휴대폰 · 14:00/)).toBeInTheDocument();
    expect(next()).toBeEnabled();
    await user.click(next());

    // 생년월일은 보호자 동의 뒤에 받는다
    expect(await h1("아이: 생년월일")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20150301");
    expect(screen.getByText("만 11세")).toBeInTheDocument();
    await user.click(next());
    expect(await h1("아이: 성별")).toBeInTheDocument();
    expect(await api.check.draft()).toMatchObject({ target: "kid", under14: true, birth: "20150301" });
  });

  it("다시 보내기는 3번째까지 — 그 뒤에는 단추가 꺼지고 안내가 보인다", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1("보호자 동의");
    await sendRequest(user);
    const again = await screen.findByRole("button", { name: "다시 보내기" });
    await user.click(again);
    expect(await screen.findByText(/3번 중 2번/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByText(/3번 중 3번/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 보내기" })).toBeDisabled();
    expect(screen.getByText("3번 보냈어요 · 그래도 답이 없으면 보호자와 함께 다시 해 주세요")).toBeInTheDocument();
  });

  it("링크 10분이 지나면 만료 안내 — 다시 보내면 다시 기다림", async () => {
    const mock = withBooking("kid");
    const { user, demo, store } = renderApp({ path: "/check", now: NOW, mock });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1("보호자 동의");
    await sendRequest(user);
    await screen.findByText("보호자 동의를 기다리는 중이에요");

    act(() => {
      store.set("clock.offsetMs", 11 * 60e3);
      demo.advanceDays(0); // 다시 불러오게
    });
    expect(await screen.findByText("링크가 닫혔어요 (10분이 지났어요)")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByText(/14:21까지 · 3번 중 2번/)).toBeInTheDocument();
  });

  it("번호 바꾸기: 새 번호로 1번째부터 다시 보낸다", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1("보호자 동의");
    await sendRequest(user);
    await user.click(await screen.findByRole("button", { name: "다시 보내기" }));
    await user.click(screen.getByRole("button", { name: "번호 바꾸기" }));
    const phone = screen.getByRole("textbox", { name: "보호자 휴대폰 번호" });
    await user.clear(phone);
    await user.type(phone, "01044445555");
    await user.click(screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" }));
    expect(await screen.findByText(/010-4444-5555/)).toBeInTheDocument();
    expect(screen.getByText(/3번 중 1번/)).toBeInTheDocument();
  });
});

describe("보호자가 곁에 있으면", () => {
  it("아이 대상은 '보호자가 함께 있어요'가 기본 — 보호자가 직접 동의하면 이어서 진행", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1("보호자 동의");
    expect(screen.getByRole("button", { name: /보호자가 함께 있어요/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "보호자로서 동의해요" }));
    expect(await screen.findByText("보호자 동의 완료")).toBeInTheDocument();
    expect(await api.check.guardian()).toMatchObject({ state: "agreed", how: "here" });
    await user.click(next());
    expect(await h1("아이: 생년월일")).toBeInTheDocument();
  });
});

describe("경로와 상관없이 만 14세 미만이면", () => {
  it("본인 대상이어도 생년월일이 만 14세 미만이면 보호자 동의 화면이 나오고, 기다리다 나갔다 와도 요청은 그대로", async () => {
    const mock = withBooking("self");
    const first = renderApp({ path: "/check", now: NOW, mock });
    const { user } = first;
    await h1("누가 상담받으세요?");
    await user.click(next());
    expect(await h1("생년월일")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20121215"); // 내일이 14세 생일
    expect(screen.getByText(/만 14세 미만이에요/)).toBeInTheDocument();
    await user.click(next());
    expect(await h1("보호자 동의")).toBeInTheDocument();
    await sendRequest(user);
    await screen.findByText("보호자 동의를 기다리는 중이에요");
    expect((await mock.api.check.draft())?.birth ?? "").toBe(""); // 생년월일도 저장하지 않았다

    // 기다리다 앱을 닫고 다시 연다 (새로 고침)
    first.unmount();
    const again = renderApp({ path: "/check", now: NOW, mock });
    expect(await h1("생년월일")).toBeInTheDocument(); // 이어서 하기: 저장한 자리(생년월일)로
    await again.user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20121215");
    await again.user.click(next());
    expect(await screen.findByText("보호자 동의를 기다리는 중이에요")).toBeInTheDocument();
    expect(screen.getByText(/3번 중 1번/)).toBeInTheDocument();

    await demoAgree(again.user);
    expect(await screen.findByText("보호자 동의 완료")).toBeInTheDocument();
    await again.user.click(next());
    expect(await h1("성별")).toBeInTheDocument();
    expect(await mock.api.check.draft()).toMatchObject({ target: "self", birth: "20121215" });
  });

  it("본인 대상 만 14세 미만이면 앱 동의의 '만 14세 이상입니다' 대신 보호자 동의를 근거로 넘어간다", async () => {
    const mock = withBooking("self");
    mock.store.set("link.consent", null); // 앱 동의 전
    const { user, api } = renderApp({ path: "/check", now: NOW, mock });
    await h1("누가 상담받으세요?");
    await user.click(next());
    await h1("생년월일");
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20130301"); // 만 13세
    await user.click(next());
    expect(await h1("보호자 동의")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /보호자가 함께 있어요/ }));
    await user.click(screen.getByRole("button", { name: "보호자로서 동의해요" }));
    await screen.findByText("보호자 동의 완료");
    await user.click(next());

    expect(await h1("동의 설정을 해 주세요")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /만 14세 이상입니다/ })).not.toBeInTheDocument();
    expect(screen.getByText(/앞에서 받은 보호자 동의로 대신해요/)).toBeInTheDocument();
    const agree = screen.getByRole("button", { name: "동의하고 다음" });
    await user.click(screen.getByRole("checkbox", { name: /앱 이용 · 개인정보 수집/ }));
    await user.click(screen.getByRole("checkbox", { name: /건강 관련 민감정보/ }));
    expect(agree).toBeEnabled();
    await user.click(agree);
    expect(await h1("성별")).toBeInTheDocument();
    expect(await api.link.consent()).toMatchObject({ req: { age: false, basic: true, sens: true }, ageByGuardian: true });
  });

  it("보호자 동의 없이 '만 14세 이상' 대신 보호자 근거로 앱 동의를 저장하려 하면 거절", async () => {
    const mock = withBooking("self");
    mock.store.set("link.consent", null);
    const input = { req: { age: false, basic: true, sens: true }, opt: { noti: false, track: false, hq: false, mkt: false, wear: false }, ageByGuardian: true };
    await expect(mock.api.link.saveConsent(input)).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("만 14세 생일 당일이면 보호자 동의 없이 바로 다음", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking("self") });
    await h1("누가 상담받으세요?");
    await user.click(next());
    await h1("생년월일");
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20121214");
    expect(screen.getByText("만 14세")).toBeInTheDocument();
    await user.click(next());
    expect(await h1("성별")).toBeInTheDocument();
  });
});
