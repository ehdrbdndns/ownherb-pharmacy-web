// 아이 체크 · 보호자 동의 (티켓 #112 → #135 동의 화면 안으로, 원문 ikMain :28270-28274 · 막힘 안내 ikCan :28262). API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
// 근거: 아이 길 대상 화면 안 '만 14세 미만인가요?'(#130) → 보호자 동의 → 생년월일 N:56973, [필수] 보호자 동의 N:1855 · N:28164.
// 사용자 결정(2026-12-21): 보호자 휴대폰 문자 동의(N:28186-28230)는 뺐다 — 보호자가 곁에서 직접 누른다.
import { screen } from "@testing-library/react";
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

describe("보호자가 곁에 있으면", () => {
  it("원문 문구: [필수] 보호자(법정대리인) 동의 · 나이 · 보호자가 직접 누르라는 안내 — 보호자 휴대폰 요청 칸은 없다 (원문 :28164 · :28207)", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    // 원문 RELN 칩 ' · 아이 기준' (:3111) — 대상 화면부터 모든 화면에
    expect(screen.getByText("아이 기준")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1(KID_CONSENT);
    expect(screen.getByText("상담과 조제에 필요한 정보만 받아요. 건강 정보는 따로 동의를 받습니다.")).toBeInTheDocument();
    // 앱 동의는 이미 받음 — 남은 필수는 보호자 동의 하나 (원문 ikCan 기본)
    expect(next()).toBeDisabled();
    expect(hint()).toHaveTextContent("필수 동의 1개가 남았어요");
    const guard = screen.getByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의" });
    expect(guard).toHaveAccessibleDescription("만 14세 미만 · 보호자가 동의해야 상담을 이어 가요");
    expect(screen.getByText("만 14세 미만 아동의 개인정보는 법정대리인(보호자) 동의가 필요해요 (개인정보 보호법 제22조의2).")).toBeInTheDocument();
    expect(screen.getByText("보호자가 곁에서 여기서 직접 체크해요.")).toBeInTheDocument();
    expect(screen.getByText("만 14세 미만")).toBeInTheDocument();
    expect(screen.getByText(/를 보호자가 직접 눌러 주세요\./)).toHaveTextContent("위 [필수] 보호자(법정대리인) 동의를 보호자가 직접 눌러 주세요. 보호자 없이 왔다면 보호자와 함께 다시 해 주세요.");
    expect(screen.queryByRole("button", { name: /보호자 없이 왔어요/ })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "보호자 휴대폰 번호" })).toBeNull();
  });

  it("보호자가 [필수] 보호자 동의를 직접 누르면 이어서 진행 → 생년월일 · 답은 아이 대상으로 저장", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking("kid") });
    await user.click(await screen.findByRole("button", { name: /예 · 만 14세 미만/ }));
    await user.click(next());
    await h1(KID_CONSENT);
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
    await user.click(next());
    expect(await h1("아이: 아이의 기본정보")).toBeInTheDocument();
    expect(await api.check.draft()).toMatchObject({ target: "kid", under14: true, birth: "20150301" });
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
  it("본인 대상이어도 생년월일이 만 14세 미만이면 보호자 동의가 나온다 · 동의 전에는 생년월일도 저장하지 않는다", async () => {
    const mock = withBooking("self");
    const { user } = renderApp({ path: "/check", now: NOW, mock });
    await h1("누가 상담받으세요?");
    await user.click(next());
    expect(await h1("생년월일")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "20121215"); // 내일이 14세 생일
    expect(screen.getByText(/만 14세 미만이에요/)).toBeInTheDocument();
    await user.click(next());
    expect(await h1(CONSENT)).toBeInTheDocument();
    expect(hint()).toHaveTextContent("필수 동의 1개가 남았어요");
    expect((await mock.api.check.draft())?.birth ?? "").toBe(""); // 생년월일도 저장하지 않았다
    await user.click(screen.getByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의" }));
    await user.click(next());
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
    expect(screen.getByText("만 13세 · 만 14세 미만")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /만 14세 이상입니다/ })).not.toBeInTheDocument();
    expect(screen.getByText(/확인은 보호자 동의로 대신해요/)).toBeInTheDocument();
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
