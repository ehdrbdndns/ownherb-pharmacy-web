// 아이 체크 · 보호자 동의 (티켓 #112 → #135 동의 화면 안으로, 원문 ikMain :28270-28274 · 막힘 안내 ikCan :28262). API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
// 근거: 아이 길 대상 화면 안 '만 14세 미만인가요?'(#130) → 보호자 동의 → 생년월일 N:56973, 보호자 동의 방법 2가지 · 링크 10분 · 최대 3번 N:1855 · N:28164 · N:28186-28230.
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
/** 동의 화면 제목 — 아이는 '아이: ' (원문 화면 덤프 ik-consent) */
const KID_CONSENT = "아이: 정보 이용에 동의해 주세요";
const CONSENT = "정보 이용에 동의해 주세요";
/** [다음] 아래 막힘 안내 */
const hint = () => document.getElementById("check-hint");
const next = () => screen.getByRole("button", { name: /^(다음|확인으로 돌아가기)$/ });

async function demoAgree(user: ReturnType<typeof renderApp>["user"]) {
  const panel = screen.getByTestId("demo-side");
  await user.click(within(panel).getByTestId("demo-guardian-agree"));
}

async function sendRequest(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(screen.getByRole("button", { name: /보호자 없이 왔어요/ }));
  await user.type(screen.getByRole("textbox", { name: "보호자 이름" }), "김보호");
  await user.type(screen.getByRole("textbox", { name: "보호자 휴대폰 번호" }), "01022223333");
  await user.click(screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" }));
}

describe("아이 체크 — 보호자 휴대폰으로 동의 요청", () => {
  it("만 14세 미만인가요? → 보호자 동의 요청 → 기다림 → 시연 페이지 '보호자 동의함' → 그 자리에서 이어서 생년월일 · 체크, 답은 아이 대상으로 저장", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });

    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    // 원문 RELN 칩 ' · 아이 기준' (:3111) — 대상 화면부터 모든 화면에
    expect(screen.getByText("아이 기준")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());

    expect(await h1(KID_CONSENT)).toBeInTheDocument();
    expect(screen.getByText("아이 기준")).toBeInTheDocument();
    expect(screen.getByText("상담과 조제에 필요한 정보만 받아요. 건강 정보는 따로 동의를 받습니다.")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    // 앱 동의는 이미 받음 — 남은 필수는 보호자 동의 하나 (원문 ikCan 기본)
    expect(hint()).toHaveTextContent("필수 동의 1개가 남았어요");
    await user.click(screen.getByRole("button", { name: /보호자 없이 왔어요/ }));
    expect(hint()).toHaveTextContent("보호자 휴대폰으로 동의 요청을 보내 주세요");
    await sendRequest(user);

    await screen.findAllByText("보호자 동의를 기다리는 중이에요");
    expect(hint()).toHaveTextContent("보호자 동의를 기다리는 중이에요");
    // 원문 :28200 한 줄
    expect(screen.getByText("김보호 님 · 010-2222-3333 · 14:00 보냄 · 10분 유효 · 1/3번째")).toBeInTheDocument();
    expect(screen.queryByText("보호자가 동의하면 여기서 이어서 해요.")).toBeNull();
    expect(next()).toBeDisabled();
    // 동의 전에는 아이 답을 저장하지 않는다 (빈 답 · 화면 자리만 남을 수 있음)
    expect((await api.check.draft())?.under14).toBeUndefined();

    await demoAgree(user);
    expect(await screen.findByText("✓ 보호자 동의 완료")).toBeInTheDocument();
    expect(screen.getByText("김보호 님 휴대폰 · 14:00 · 완료 문자를 보냈어요")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의" })).toBeChecked();
    expect(next()).toBeEnabled();
    await user.click(next());

    // 생년월일은 보호자 동의 뒤에 받는다
    expect(await h1("아이: 생년월일")).toBeInTheDocument();
    expect(screen.getByText("아이 기준")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20150301");
    expect(screen.getByText("만 11세 · 소아")).toBeInTheDocument();
    await user.click(next());
    expect(await h1("아이: 아이의 기본정보")).toBeInTheDocument();
    expect(await api.check.draft()).toMatchObject({ target: "kid", under14: true, birth: "20150301" });
  });

  it("다시 보내기는 3번째까지 — 그 뒤에는 단추가 꺼지고 안내가 보인다", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1(KID_CONSENT);
    await sendRequest(user);
    const again = await screen.findByRole("button", { name: "다시 보내기" });
    await user.click(again);
    expect(await screen.findByText(/· 2\/3번째$/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByText(/· 3\/3번째$/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 보내기" })).toBeDisabled();
    expect(screen.getByText("3번 보냈어요 · 그래도 답이 없으면 “보호자와 함께 다시 와 주세요”")).toBeInTheDocument();
  });

  it("링크 10분이 지나면 만료 안내 — 다시 보내면 다시 기다림", async () => {
    const mock = withBooking("kid");
    const { user, demo, store } = renderApp({ path: "/check", now: NOW, mock });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1(KID_CONSENT);
    await sendRequest(user);
    await screen.findAllByText("보호자 동의를 기다리는 중이에요");

    act(() => {
      store.set("clock.offsetMs", 11 * 60e3);
      demo.advanceDays(0); // 다시 불러오게
    });
    expect(await screen.findByText("링크가 닫혔어요 (10분이 지났어요)")).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByText("김보호 님 · 010-2222-3333 · 14:11 보냄 · 10분 유효 · 2/3번째")).toBeInTheDocument();
  });

  it("번호 바꾸기: 새 번호로 1번째부터 다시 보낸다", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1(KID_CONSENT);
    await sendRequest(user);
    await user.click(await screen.findByRole("button", { name: "다시 보내기" }));
    await user.click(screen.getByRole("button", { name: "번호 바꾸기" }));
    const phone = screen.getByRole("textbox", { name: "보호자 휴대폰 번호" });
    await user.clear(phone);
    await user.type(phone, "01044445555");
    await user.click(screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" }));
    expect(await screen.findByText(/010-4444-5555/)).toBeInTheDocument();
    expect(screen.getByText(/· 1\/3번째$/)).toBeInTheDocument();
  });
});

describe("보호자가 곁에 있으면", () => {
  it("원문 문구: [필수] 보호자(법정대리인) 동의 · 동의 방법 두 가지 · 나이 · 보호자 칸 (원문 :28164 · :28194-28207)", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1(KID_CONSENT);
    const guard = screen.getByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의" });
    expect(guard).toHaveAccessibleDescription("만 14세 미만 · 보호자가 동의해야 상담을 이어 가요");
    expect(screen.getByText("만 14세 미만 아동의 개인정보는 법정대리인(보호자) 동의가 필요해요 (개인정보 보호법 제22조의2).")).toBeInTheDocument();
    expect(screen.getByText("보호자가 함께 있으면 여기서 체크하고, 없으면 보호자 휴대폰으로 동의 요청을 보내요.")).toBeInTheDocument();
    expect(screen.getByText("동의 전에는 보호자 이름 · 휴대폰 번호만 받아요. 생년월일은 나이 확인에만 써요.")).toBeInTheDocument();
    const how = screen.getByRole("group", { name: /보호자 동의 방법/ });
    expect(within(how).getByText("만 14세 미만")).toBeInTheDocument();
    expect(within(how).getByRole("button", { name: /보호자가 함께 있어요.*보호자가 여기서 직접 체크/ })).toBeInTheDocument();
    expect(within(how).getByRole("button", { name: /보호자 없이 왔어요.*보호자 휴대폰으로 동의 요청/ })).toBeInTheDocument();
    expect(screen.getByText(/를 보호자가 직접 눌러 주세요\./)).toHaveTextContent("위 [필수] 보호자(법정대리인) 동의를 보호자가 직접 눌러 주세요.");
    await user.click(within(how).getByRole("button", { name: /보호자 없이 왔어요/ }));
    expect(screen.getByRole("textbox", { name: "보호자 이름" })).toHaveAttribute("placeholder", "예: 김보호");
    expect(screen.getByRole("textbox", { name: "보호자 휴대폰 번호" })).toHaveAttribute("placeholder", "010-1234-5678");
    expect(screen.getByText("동의 전에는 보호자 이름 · 휴대폰 번호만 받아요. 링크는 10분 동안 열려요.")).toBeInTheDocument();
  });

  it("아이 대상은 '보호자가 함께 있어요'가 기본 — 보호자가 [필수] 보호자 동의를 직접 누르면 이어서 진행", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1(KID_CONSENT);
    expect(screen.getByRole("button", { name: /보호자가 함께 있어요/ })).toHaveAttribute("aria-pressed", "true");
    const guard = screen.getByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의" });
    await user.click(guard);
    expect(await screen.findByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의", checked: true })).toBeInTheDocument();
    // 사용자 결정(2026-12-21): 누르는 동안은 화면에서만 — 저장은 [다음]에서
    expect((await api.check.guardian()).state).toBe("none");
    await user.click(next());
    expect(await h1("아이: 생년월일")).toBeInTheDocument();
    expect(await api.check.guardian()).toMatchObject({ state: "agreed", how: "here" });
    // 버그 고침(원문에도 있음): 보호자가 이미 동의했으면 '보호자 동의가 먼저 필요해요' · '다음 화면에서 보호자 동의를 받아요'를 보이지 않는다
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20150301");
    expect(screen.getByText("만 11세 · 소아")).toBeInTheDocument();
    expect(screen.queryByText("보호자 동의가 먼저 필요해요")).toBeNull();
    expect(screen.queryByText(/다음 화면에서/)).toBeNull();
  });
});

describe("보호자 동의는 사용자가 켜고 끈다 (사용자 결정 2026-12-21 · 원문 ikAll · ikCs :3138-3139)", () => {
  it("[필수] 보호자 동의 · 전체 동의는 다시 누르면 꺼지고, 꺼져 있으면 [다음]이 막힌다 — 저장은 [다음]을 누를 때", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1(KID_CONSENT);
    const guard = () => screen.getByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의" });
    const all = () => screen.getByRole("checkbox", { name: "전체 동의" });
    await user.click(guard());
    expect(guard()).toBeChecked();
    expect(all()).toBeChecked();
    await user.click(guard());
    expect(guard()).not.toBeChecked();
    expect(all()).not.toBeChecked();
    expect(next()).toBeDisabled();
    await user.click(all());
    expect(guard()).toBeChecked();
    await user.click(all());
    expect(guard()).not.toBeChecked();
    expect((await api.check.guardian()).state).toBe("none");
    await user.click(all());
    await user.click(next());
    expect(await h1("아이: 생년월일")).toBeInTheDocument();
    expect(await api.check.guardian()).toMatchObject({ state: "agreed", how: "here" });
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
    expect(await h1(CONSENT)).toBeInTheDocument();
    expect(hint()).toHaveTextContent("보호자 동의 방법을 골라 주세요");
    await sendRequest(user);
    await screen.findAllByText("보호자 동의를 기다리는 중이에요");
    expect((await mock.api.check.draft())?.birth ?? "").toBe(""); // 생년월일도 저장하지 않았다

    // 기다리다 앱을 닫고 다시 연다 (새로 고침)
    first.unmount();
    const again = renderApp({ path: "/check", now: NOW, mock });
    expect(await h1("생년월일")).toBeInTheDocument(); // 이어서 하기: 저장한 자리(생년월일)로
    await again.user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20121215");
    await again.user.click(next());
    expect((await screen.findAllByText("보호자 동의를 기다리는 중이에요")).length).toBeGreaterThan(0);
    expect(screen.getByText(/· 1\/3번째$/)).toBeInTheDocument();

    await demoAgree(again.user);
    expect(await screen.findByText("✓ 보호자 동의 완료")).toBeInTheDocument();
    await again.user.click(next());
    expect(await h1("기본정보")).toBeInTheDocument();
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
    // 한 화면에서 앱 동의 · 보호자 동의 (#135 원문 :28274)
    expect(await h1(CONSENT)).toBeInTheDocument();
    // 나이를 알면 '만 N세 · 만 14세 미만' (원문 :28207)
    expect(within(screen.getByRole("group", { name: /보호자 동의 방법/ })).getByText("만 13세 · 만 14세 미만")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /만 14세 이상입니다/ })).not.toBeInTheDocument();
    expect(screen.getByText(/확인은 보호자 동의로 대신해요/)).toBeInTheDocument();
    expect(hint()).toHaveTextContent("보호자 동의 방법을 골라 주세요");
    await user.click(screen.getByRole("button", { name: /보호자가 함께 있어요/ }));
    expect(hint()).toHaveTextContent("필수 동의 3개가 남았어요");
    await user.click(screen.getByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의" }));
    await screen.findByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의", checked: true });
    expect(screen.getByText("1 / 3 동의")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /앱 이용 · 개인정보 수집/ }));
    await user.click(screen.getByRole("checkbox", { name: /건강 관련 민감정보/ }));
    expect(next()).toBeEnabled();
    await user.click(next());
    expect(await h1("기본정보")).toBeInTheDocument();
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
    expect(screen.getByText("만 14세 · 청소년")).toBeInTheDocument();
    await user.click(next());
    expect(await h1("기본정보")).toBeInTheDocument();
  });
});

describe("보호자가 동의하지 않음 (원문 g184No · 화면 :28205 · 막힘 :28262, #135)", () => {
  it("휴대폰 요청 → 시연 페이지 '보호자 동의 안 함' → 원문 안내 · [다음] 막힘 → [처음 화면으로]는 처음 화면(누가 상담받으세요?)부터 다시", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    expect(await h1(KID_CONSENT)).toBeInTheDocument();
    await sendRequest(user);
    await screen.findAllByText("보호자 동의를 기다리는 중이에요");

    await user.click(within(screen.getByTestId("demo-side")).getByTestId("demo-guardian-refuse"));
    expect(await screen.findByText("보호자가 동의하지 않았어요")).toBeInTheDocument();
    expect(screen.getByText("문진을 여기서 마쳐요 · 입력한 생년월일 · 보호자 연락처는 지웠어요")).toBeInTheDocument();
    expect(hint()).toHaveTextContent("보호자가 동의하지 않아 문진을 이어 갈 수 없어요");
    expect(next()).toBeDisabled();
    // 거절 뒤에는 다시 보내기 · 번호 바꾸기를 보이지 않는다
    expect(screen.queryByRole("button", { name: "다시 보내기" })).toBeNull();
    // 버그 고침(점검 중 찾음): 거절 뒤 '보호자가 함께 있어요'로 바꿔 직접 체크하려 하면 서버 거절 오류만 났다 → 방법 · 체크 · 전체 동의를 없앤다
    // 버그 고침(원문에도 있음): 나이 표시 · 동의 줄 · 'n / N 동의'처럼 거절 뒤 쓸모없는 것도 보이지 않는다
    expect(screen.queryByRole("button", { name: /보호자가 함께 있어요/ })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByText(/만 14세 미만/)).toBeNull();
    expect(screen.queryByText(/\/ \d+ 동의/)).toBeNull();

    await user.click(screen.getByRole("button", { name: "처음 화면으로" }));
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    expect((await api.check.guardian()).state).toBe("none");
  });

  it("버그 고침(원문에도 있음): 본인 만 13세가 거절당하면 '만 13세 · 만 14세 미만' 나이 표시를 보이지 않는다", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking("self") });
    await h1("누가 상담받으세요?");
    await user.click(next());
    await h1("생년월일");
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20130301");
    await user.click(next());
    expect(await h1(CONSENT)).toBeInTheDocument();
    expect(screen.getByText("만 13세 · 만 14세 미만")).toBeInTheDocument();
    await sendRequest(user);
    await screen.findAllByText("보호자 동의를 기다리는 중이에요");
    await user.click(within(screen.getByTestId("demo-side")).getByTestId("demo-guardian-refuse"));
    expect(await screen.findByText("보호자가 동의하지 않았어요")).toBeInTheDocument();
    expect(screen.queryByText(/만 13세/)).toBeNull();
    expect(screen.getByRole("button", { name: "처음 화면으로" })).toBeEnabled();
  });
});
