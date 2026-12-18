// 체크 대상 고르기 '누가 상담받으세요?' (#130). API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
// 근거(원문 raw/assignment/v3/ownherb-pharmacy-v13.15R.html): 제목 · 도움말 :24067 · 카드 셋 :24100-24103 · :24083 · 아이 칸 :24096-24099
// · 다른 분 칸 :24087-24091 (ph3 :24050 · 잣대 :23984) · 아래 단추 합침 :35040-35053 · 만 14세 미만 :56990 · :57002 · 보낸 뒤 :23952-23957
import { screen, within } from "@testing-library/react";
import { createMemoryMock, type Mock } from "../../mock";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김민지", phone: "01012345678" };

/** 앱 연결 · 앱 동의 + 내일 11:00 본인 확정 예약 */
function withBooking(): Mock {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("link.consent", { ver: "v13.15R", req: { age: true, basic: true, sens: true }, opt: {}, at: NOW.toISOString(), updatedAt: NOW.toISOString() });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", ...ME, requestedAt: NOW.toISOString() }]);
  return mock;
}

const h1 = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name });
const card = (name: RegExp) => screen.getByRole("button", { name });

describe("누가 상담받으세요? — 원문 문구 · 배치", () => {
  it("체크 맨 앞: 제목 · 도움말 · 카드 셋(제목 + 설명), 본인이 골라져 있고 [다음]이 열려 있다", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking() });
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    expect(screen.getByText("상담받으실 분이 직접 와서, 그분 입장에서 답해요.")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", expect.stringMatching(/^질문 1 \//));
    expect(card(/^본인/)).toHaveAccessibleName(/본인.*상담받을 사람이 저예요/);
    expect(card(/휴대폰 없는 아이예요/)).toHaveAccessibleName(/보호자와 함께 와요 · 보호자 번호로 진행해요/);
    expect(card(/다른 분이 방문할 거예요/)).toHaveAccessibleName(/가족 · 지인이 상담받아요 · 그분 휴대폰으로 사전 체크를 보내 드려요/);
    expect(card(/^본인/)).toHaveAttribute("aria-pressed", "true");
    const next = screen.getByRole("button", { name: "다음" });
    expect(next).toBeEnabled();
    await user.click(next);
    expect(await h1("생년월일")).toBeInTheDocument();
  });
});

describe("휴대폰 없는 아이", () => {
  it("아이 이름 칸 → [아이 이름으로 시작하기] → 예약이 아이로 · 같은 화면에서 '만 14세 미만인가요?' → 예 → 보호자 동의 → 아이 생년월일", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking() });
    await h1("누가 상담받으세요?");
    await user.click(card(/휴대폰 없는 아이예요/));
    expect(card(/휴대폰 없는 아이예요/)).toHaveAttribute("aria-pressed", "true");
    const name = screen.getByRole("textbox", { name: "아이 이름" });
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute("placeholder", "예: 김하준");
    expect(screen.getByText(/휴대폰은 보호자 번호\(010-\*\*\*\*-5678\) 그대로 써요/)).toHaveTextContent(
      "휴대폰은 보호자 번호(010-****-5678) 그대로 써요 · 따로 보내지 않아요 · 아이 입장에서 답해 주세요 · 만 14세 미만이면 다음 화면에서 보호자 동의를 받아요",
    );
    // 칸 안 단추는 아래 [다음] 자리로 합쳐진다 (G-ik2)
    const start = screen.getByRole("button", { name: "아이 이름으로 시작하기" });
    expect(start).toBeDisabled();
    expect(screen.getByText("아이 이름을 넣어 주세요")).toBeInTheDocument();
    await user.type(name, "김하준");
    expect(start).toBeEnabled();
    await user.click(start);

    // 알림 (원문 :24134 toast)
    expect(await screen.findByText("김○○ 님 상담으로 진행해요")).toHaveAttribute("role", "status");
    expect(await screen.findByText(/님 상담으로 진행해요 · 보호자 김○○ 님 휴대폰 · 아이 입장에서 답해 주세요/)).toBeInTheDocument();
    expect(screen.getByText("김○○", { selector: "b" })).toBeInTheDocument();
    expect((await api.booking.mine())[0]).toMatchObject({ target: "아이", name: "김하준", guardianName: "김민지", phone: ME.phone });
    expect(screen.queryByRole("textbox", { name: "아이 이름" })).toBeNull();

    // 아이 확정 뒤 같은 화면에 '만 14세 미만인가요?' (원문 :56990)
    const u14 = screen.getByRole("group", { name: /아이가 만 14세 미만인가요\?/ });
    expect(within(u14).getByText("생년월일은 보호자 동의를 받은 뒤에 넣어요")).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "다음" });
    expect(next).toBeDisabled();
    expect(screen.getByText("아이가 만 14세 미만인지 골라 주세요")).toBeInTheDocument();
    await user.click(within(u14).getByRole("button", { name: "예 · 만 14세 미만" }));
    await user.click(next);

    expect(await h1("아이: 정보 이용에 동의해 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의" }));
    await screen.findByRole("checkbox", { name: "[필수] 보호자(법정대리인) 동의", checked: true });
    await user.click(screen.getByRole("button", { name: "다음" }));
    expect(await h1("아이: 생년월일")).toBeInTheDocument();
  });

  it("[취소]를 누르면 본인으로 돌아간다 (예약도 본인)", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking() });
    await h1("누가 상담받으세요?");
    await user.click(card(/휴대폰 없는 아이예요/));
    await user.type(screen.getByRole("textbox", { name: "아이 이름" }), "김하준");
    await user.click(screen.getByRole("button", { name: "아이 이름으로 시작하기" }));
    await screen.findByText(/님 상담으로 진행해요 · 보호자/);
    await user.click(screen.getByRole("button", { name: "취소" }));
    expect(await screen.findByRole("button", { name: /^본인/, pressed: true })).toBeInTheDocument();
    expect(screen.queryByText(/님 상담으로 진행해요 · 보호자/)).toBeNull();
    expect((await api.booking.mine())[0]).toMatchObject({ target: "본인", name: ME.name });
  });

  it("버그: 본인으로 어른 생년월일을 넣은 뒤 아이(만 14세 미만)로 바꾸면 어른 생년월일은 남지 않고 보호자 동의부터", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking() });
    await h1("누가 상담받으세요?");
    await user.click(screen.getByRole("button", { name: "다음" }));
    await h1("생년월일");
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "19900501");
    await user.click(screen.getByRole("button", { name: "다음" }));
    await h1("기본정보");
    expect((await api.check.draft())?.birth).toBe("19900501");

    // 처음으로 돌아가 아이로
    await user.click(screen.getByRole("button", { name: "이전" }));
    await user.click(await screen.findByRole("button", { name: "이전" }));
    await h1("누가 상담받으세요?");
    await user.click(card(/휴대폰 없는 아이예요/));
    await user.type(screen.getByRole("textbox", { name: "아이 이름" }), "김하준");
    await user.click(screen.getByRole("button", { name: "아이 이름으로 시작하기" }));
    await user.click(await screen.findByRole("button", { name: "예 · 만 14세 미만" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    expect(await h1("아이: 정보 이용에 동의해 주세요")).toBeInTheDocument();
    expect((await api.check.draft())?.birth ?? "").toBe("");
  });
});

describe("다른 분이 방문할 거예요", () => {
  it("이름 · 번호('-'가 저절로) → [사전 체크 전달하기] → 예약자가 그분으로 · 보낸 뒤 화면 → 앱 홈으로", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking() });
    await h1("누가 상담받으세요?");
    await user.click(card(/다른 분이 방문할 거예요/));
    const name = screen.getByRole("textbox", { name: "방문하실 분 이름" });
    const phone = screen.getByRole("textbox", { name: "방문하실 분 휴대폰 번호" });
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute("placeholder", "예: 이민수");
    expect(phone).toHaveAttribute("placeholder", "010-0000-0000");
    expect(phone).toHaveAttribute("inputmode", "numeric");
    expect(screen.getByText("이 번호로 카카오 알림톡(안 되면 문자)으로 상담 전 체크 주소를 보내요 · 보내면 예약자 정보가 이분으로 바뀌어요 · 예약 시간은 그대로예요")).toBeInTheDocument();
    const send = screen.getByRole("button", { name: "사전 체크 전달하기" });
    expect(send).toBeDisabled();
    expect(screen.getByText("이름과 휴대폰 번호(010으로 시작)를 넣어 주세요")).toBeInTheDocument();

    await user.type(name, "이민수");
    await user.type(phone, "010123456");
    expect(phone).toHaveValue("010123456");
    expect(send).toBeDisabled();
    await user.type(phone, "7");
    expect(phone).toHaveValue("010-123-4567");
    expect(send).toBeEnabled();
    await user.type(phone, "8");
    expect(phone).toHaveValue("010-1234-5678");
    await user.clear(phone);
    await user.type(phone, "01098765432");
    expect(phone).toHaveValue("010-9876-5432");
    await user.click(send);

    expect(await screen.findByText("✓ 사전 체크를 보냈어요")).toBeInTheDocument();
    // 알림 (원문 :23998 toast, '(시험)'은 뺀다)
    expect(screen.getByText("이○○ 님께 사전 체크를 보냈어요")).toHaveAttribute("role", "status");
    expect(screen.getByText(/님\(010-\*\*\*\*-5432\)께 카카오 알림톡으로 상담 전 체크 주소를 보냈어요\. 알림톡을 못 받는 번호면 문자로 보내요\./)).toBeInTheDocument();
    expect(screen.getByText(/님으로 바꿨어요 · 11:00 예약/)).toHaveTextContent("예약자 정보도 이○○ 님으로 바꿨어요 · 11:00 예약 · 매장에서는 이○○ 님 휴대폰 번호로 방문 등록해요.");
    expect(screen.getByText("이○○ 님이 체크를 마치면 한약사가 상담 전에 봐요 · 이 휴대폰에서는 더 할 일이 없어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다음" })).toBeDisabled();
    expect(screen.getByText("보냈어요 · ‘앱 홈으로’를 눌러 주세요")).toBeInTheDocument();
    expect(await api.booking.mine()).toEqual([expect.objectContaining({ target: "다른 분", name: "이민수", phone: "01098765432", time: "11:00" })]);

    await user.click(screen.getByRole("link", { name: "앱 홈으로" }));
    expect(await screen.findByText(/이민수 님 휴대폰에서 앱을 연결하면 상담 전 체크를 할 수 있어요/)).toBeInTheDocument();
  });

  it("보낸 뒤 체크를 다시 열어도 보낸 뒤 화면 · '앱 홈으로' 안내가 그대로 (원문 :23952-23957 · :23970)", async () => {
    const mock = withBooking();
    const first = renderApp({ path: "/check", now: NOW, mock });
    await h1("누가 상담받으세요?");
    await first.user.click(card(/다른 분이 방문할 거예요/));
    await first.user.type(screen.getByRole("textbox", { name: "방문하실 분 이름" }), "이민수");
    await first.user.type(screen.getByRole("textbox", { name: "방문하실 분 휴대폰 번호" }), "01098765432");
    await first.user.click(screen.getByRole("button", { name: "사전 체크 전달하기" }));
    await screen.findByText("✓ 사전 체크를 보냈어요");
    first.unmount();

    renderApp({ path: "/check", now: NOW, mock });
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    expect(screen.getByText("✓ 사전 체크를 보냈어요")).toBeInTheDocument();
    expect(screen.getByText(/님\(010-\*\*\*\*-5432\)께 카카오 알림톡으로/)).toBeInTheDocument();
    expect(screen.getByText(/님으로 바꿨어요 · 11:00 예약/)).toHaveTextContent("예약자 정보도 이○○ 님으로 바꿨어요 · 11:00 예약 · 매장에서는 이○○ 님 휴대폰 번호로 방문 등록해요.");
    expect(screen.getByRole("button", { name: "다음" })).toBeDisabled();
    expect(screen.getByText("보냈어요 · ‘앱 홈으로’를 눌러 주세요")).toBeInTheDocument();
    expect(screen.queryByText(/휴대폰으로 연결해 체크해요/)).toBeNull();
  });

  it("지금 연결한 내 번호를 넣으면 바꾸지 않고 까닭을 보인다", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking() });
    await h1("누가 상담받으세요?");
    await user.click(card(/다른 분이 방문할 거예요/));
    await user.type(screen.getByRole("textbox", { name: "방문하실 분 이름" }), "이민수");
    await user.type(screen.getByRole("textbox", { name: "방문하실 분 휴대폰 번호" }), ME.phone);
    await user.click(screen.getByRole("button", { name: "사전 체크 전달하기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("지금 예약자 번호예요 · 본인이면 ‘본인’을 골라 주세요");
    expect((await api.booking.mine())[0].target).toBe("본인");
  });
});

describe("보호자 동의 — 대상 고르기와 함께 고친 버그", () => {
  async function kidUnder14(user: ReturnType<typeof renderApp>["user"], kid = "김하준") {
    await user.click(card(/휴대폰 없는 아이예요/));
    await user.type(screen.getByRole("textbox", { name: "아이 이름" }), kid);
    await user.click(screen.getByRole("button", { name: "아이 이름으로 시작하기" }));
    await user.click(await screen.findByRole("button", { name: "예 · 만 14세 미만" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await h1("아이: 정보 이용에 동의해 주세요");
  }

  it("보호자 번호가 연결한 번호와 같으면 막는다", async () => {
    const { user } = renderApp({ path: "/check", now: NOW, mock: withBooking() });
    await h1("누가 상담받으세요?");
    await kidUnder14(user);
    await user.click(screen.getByRole("button", { name: /보호자 없이/ }));
    await user.type(screen.getByRole("textbox", { name: "보호자 이름" }), "김보호");
    const phone = screen.getByRole("textbox", { name: "보호자 휴대폰 번호" });
    await user.type(phone, "01012345678");
    expect(phone).toHaveAccessibleDescription(/지금 연결한 휴대폰 번호예요 · 보호자가 곁에 있으면 ‘보호자가 함께 있어요’를 골라 주세요/);
    expect(screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" })).toBeDisabled();
    await user.clear(phone);
    await user.type(phone, "01022223333");
    expect(screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" })).toBeEnabled();
  });

  it("대상을 바꾸면 앞에서 넣은 보호자 이름 · 번호 · 요청이 남지 않는다", async () => {
    const { user, api } = renderApp({ path: "/check", now: NOW, mock: withBooking() });
    await h1("누가 상담받으세요?");
    await kidUnder14(user);
    await user.click(screen.getByRole("button", { name: /보호자 없이/ }));
    await user.type(screen.getByRole("textbox", { name: "보호자 이름" }), "김보호");
    await user.type(screen.getByRole("textbox", { name: "보호자 휴대폰 번호" }), "01022223333");
    await user.click(screen.getByRole("button", { name: "보호자 휴대폰으로 동의 요청 보내기" }));
    await screen.findAllByText("보호자 동의를 기다리는 중이에요");

    // 대상 화면으로 돌아가 [취소](본인) → 다른 아이
    await user.click(screen.getByRole("button", { name: "이전" }));
    await h1("누가 상담받으세요?");
    await user.click(screen.getByRole("button", { name: "취소" }));
    await screen.findByRole("button", { name: /^본인/, pressed: true });
    await kidUnder14(user, "김하윤");
    expect(await api.check.guardian()).toEqual({ state: "none", sentCount: 0 });
    expect(screen.queryByText("보호자 동의를 기다리는 중이에요")).toBeNull();
    // 동의 방법도 처음으로 — 아이는 '보호자가 함께 있어요'가 기본 (#135 동의 화면 안으로 옮기며 방법을 화면 밖에 둠)
    expect(screen.getByRole("button", { name: /보호자가 함께 있어요/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: /보호자 없이/ }));
    expect(screen.getByRole("textbox", { name: "보호자 이름" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "보호자 휴대폰 번호" })).toHaveValue("");
  });
});
