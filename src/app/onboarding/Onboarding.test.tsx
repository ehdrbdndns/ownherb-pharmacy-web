// 단계별 온보딩 흐름 (이슈 #120 → #123 → #124 → #126) — 첫 방문 → 앱 시작(두 단추) · 연결 · 동의 → 예약 없는 홈('상담 예약하기' 칸 → 네이버 예약)
// → 네이버 예약이 들어옴(시연 [네이버 예약 들어옴]) → 상담까지 n일 + 체크 칸 → 수령(탭). 앱 안 예약은 없다 (ADR 0003).
// API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { NAVER_BOOKING_URL } from "../../config";
import { createMemoryMock } from "../../mock";
import { linkedMock, onboard } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

const nav = () => screen.queryByRole("navigation", { name: "주 메뉴" });

/** 시연 판 [네이버 예약 들어옴] — 기본 내일(12월 15일) 11:00 */
async function demoNaver(user: UserEvent) {
  await user.click(within(screen.getByRole("group", { name: "네이버 예약" })).getByRole("button", { name: "네이버 예약 들어옴" }));
}

/** 네이버 예약으로 새 탭에서 여는 링크인가 */
function expectNaver(link: HTMLElement) {
  expect(link).toHaveAttribute("href", NAVER_BOOKING_URL);
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
}

describe("1 · 앱 처음 연 사람 → 앱 시작 → 연결 → 동의 (탭 없음)", () => {
  it("앱 시작: 원문 글 · 단추 둘([아직 예약 전이에요 · 네이버 예약] → 네이버 예약 새 탭, [이름 · 전화번호로 시작] → 연결) · 로고는 화면 안 OWNHERB 하나", async () => {
    renderApp({ now: NOW });
    const start = await screen.findByTestId("start");
    expect(within(start).getByRole("heading", { level: 1, name: "상담 예약부터 복용 경과까지 한곳에서" })).toBeInTheDocument();
    expect(start).toHaveTextContent("한약국 · 현대백화점 판교점");
    expect(start).not.toHaveTextContent("예약하신 이름과 전화번호로 시작해요."); // 단추와 같은 말이라 뺐다 (#124 C13)
    // 안전 안내는 홈과 같은 문구 (StageHome SAFETY_NOTE, QA 12)
    expect(screen.getByText("진단이 아닌 상담 참고용이에요. 숨쉬기 어렵거나 가슴이 아프면 바로 119에 연락하세요.")).toBeInTheDocument();
    // 원문 :18592 글 그대로 → 네이버 예약
    expectNaver(within(start).getByRole("link", { name: "아직 예약 전이에요 · 네이버 예약" }));
    expect(within(start).getByRole("link", { name: "이름 · 전화번호로 시작" })).toHaveAttribute("href", "/start/link");
    expect(within(start).queryByRole("link", { name: /상담 예약하기/ })).toBeNull();
    // 로고는 한 번: 틀 머리 없이 화면 안 작은 OWNHERB(로고 링크)만
    const logos = screen.getAllByRole("link", { name: "오너브 처음 화면" });
    expect(logos).toHaveLength(1);
    expect(logos[0]).toHaveTextContent(/^OWNHERB$/);
    expect(start).toContainElement(logos[0]);
    expect(document.querySelector(".onb-head")).toBeNull();
    expect(nav()).toBeNull();
    expect(screen.queryByRole("link", { name: "내 정보" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "글자 크게 보기" })).toBeNull();
  });

  it("앱 안 예약 주소(/book …)는 없다 — 홈으로 간다", async () => {
    for (const path of ["/book", "/book/link", "/book/consent", "/book/confirm?date=2026-12-15&time=11:00"]) {
      const { unmount } = renderApp({ now: NOW, path });
      expect(await screen.findByTestId("start"), path).toBeInTheDocument();
      for (const name of ["상담 예약", "예약 확인"]) expect(screen.queryByRole("heading", { level: 1, name })).toBeNull();
      unmount();
    }
  });

  it("[이름 · 전화번호로 시작] → 연결 → 동의(필수 셋이 있어야) → 예약이 없으면 예약 없는 홈(날짜 · 시간 화면 아님) · 탭 넷", async () => {
    const { user, api } = renderApp({ now: NOW });
    await screen.findByTestId("start");

    await user.click(screen.getByRole("link", { name: "이름 · 전화번호로 시작" }));
    expect(await screen.findByRole("heading", { level: 1, name: "앱 연결" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "이름" }), "김지수");
    await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "01012345678");
    await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
    await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), "123456");
    await user.click(screen.getByRole("button", { name: "확인" }));

    expect(await screen.findByRole("heading", { level: 1, name: "김지수 님, 동의 설정을 해 주세요" })).toBeInTheDocument();
    expect(screen.getByText(/여기서 한 번만 받아요/)).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "동의하고 시작" });
    expect(start).toBeDisabled();
    expect(screen.getByText("필수 항목 세 가지에 동의해 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /만 14세 이상입니다/ }));
    await user.click(screen.getByRole("checkbox", { name: /앱 이용 · 개인정보 수집/ }));
    await user.click(screen.getByRole("checkbox", { name: /건강 관련 민감정보/ }));
    await user.click(start);

    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "날짜" })).toBeNull();
    expectNaver(screen.getByRole("link", { name: "상담 예약하기" }));
    expect(await api.link.consent()).toMatchObject({ req: { age: true, basic: true, sens: true }, opt: { mkt: false } });
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    // 1단계 소개 화면 · 서랍은 없다
    expect(screen.queryByRole("link", { name: "맞춤 한약 상담 예약" })).toBeNull();
    expect(screen.queryByText(/약 17/)).toBeNull();
    expect(screen.queryByRole("button", { name: /이런 분들이 찾아요|투명하게 공개해요|방문 흐름/ })).toBeNull();
  });

  it("다시 연결하는 사람(동의 기록 있음)은 동의 화면 없이 바로 예약 없는 홈", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { user } = renderApp({ mock });
    await onboard(user); // 처음 연결 · 동의
    // 연결만 풀린 상태(다른 기기 · 다시 로그인) 흉내: 동의 기록은 남는다
    await act(async () => {
      mock.store.set("link.status", { linked: false });
      mock.demo.advanceDays(0);
    });
    // 연결이 풀리면 홈은 앱 시작
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await user.type(await screen.findByRole("textbox", { name: "이름" }), "김지수");
    await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "01012345678");
    await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
    await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), "123456");
    await user.click(screen.getByRole("button", { name: "확인" }));
    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /동의 설정/ })).toBeNull();
  });

  it("앱 동의에 '만 14세 이상입니다'가 필수로 있고, 14세 미만을 건너뛰는 링크는 없다 (원문 ap73 동의 설정)", async () => {
    const { user, api } = renderApp({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await user.type(await screen.findByRole("textbox", { name: "이름" }), "김지수");
    await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "01012345678");
    await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
    await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), "123456");
    await user.click(screen.getByRole("button", { name: "확인" }));
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    expect(screen.queryByRole("link", { name: /만 14세 미만/ })).toBeNull();
    expect(screen.getByRole("checkbox", { name: /\[필수\] 만 14세 이상입니다/ })).toBeInTheDocument();
    // '만 14세 이상입니다'만 빼고 둘을 켜면 시작할 수 없다
    await user.click(screen.getByRole("checkbox", { name: /앱 이용 · 개인정보 수집/ }));
    await user.click(screen.getByRole("checkbox", { name: /건강 관련 민감정보/ }));
    expect(screen.getByRole("button", { name: "동의하고 시작" })).toBeDisabled();
    expect(await api.link.consent()).toBeNull();
    // 자세히 보기에 보호자 휴대폰 안내 (원문 그대로)
    expect(screen.getByText("보호자 휴대폰으로 앱을 연결하고, 아이 체크 전에 보호자 동의를 따로 받아요")).toBeInTheDocument();
  });

  it("'필수 항목만 모두 동의'는 필수 셋은 켜고 선택은 모두 끈다. 이미 필수만 켜져 있으면 필수 셋을 끈다 (QA 9)", async () => {
    const { user, api } = renderApp({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await user.type(await screen.findByRole("textbox", { name: "이름" }), "김지수");
    await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "01012345678");
    await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
    await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), "123456");
    await user.click(screen.getByRole("button", { name: "확인" }));
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    const all = screen.getByRole("checkbox", { name: "전체 동의 (선택 포함)" });
    const reqOnly = screen.getByRole("checkbox", { name: "필수 항목만 모두 동의" });
    const req = [/만 14세 이상입니다/, /앱 이용 · 개인정보 수집/, /건강 관련 민감정보/].map((n) => screen.getByRole("checkbox", { name: n }));
    const mkt = screen.getByRole("checkbox", { name: /광고성 정보/ });
    const start = screen.getByRole("button", { name: "동의하고 시작" });

    // 필수 하나를 먼저 켜 둬도 한 번에 셋 다 켠다
    await user.click(req[1]);
    await user.click(reqOnly);
    for (const c of req) expect(c).toBeChecked();
    expect(reqOnly).toBeChecked();
    expect(mkt).not.toBeChecked();
    expect(all).not.toBeChecked();
    expect(start).toBeEnabled();

    // 필수만 켜진 채 다시 누르면 필수 셋을 끈다
    await user.click(reqOnly);
    for (const c of req) expect(c).not.toBeChecked();
    expect(start).toBeDisabled();

    // '전체 동의' 뒤에 누르면 필수는 그대로 켜지고 선택은 모두 꺼진다 (전에는 필수가 꺼지고 선택만 남았다)
    await user.click(all);
    expect(mkt).toBeChecked();
    expect(reqOnly).not.toBeChecked();
    await user.click(reqOnly);
    for (const c of req) expect(c).toBeChecked();
    expect(mkt).not.toBeChecked();
    expect(all).not.toBeChecked();
    expect(reqOnly).toBeChecked();

    // 선택 하나를 더 켜면 '필수만'은 아니다
    await user.click(mkt);
    expect(reqOnly).not.toBeChecked();
    await user.click(start);
    expect(await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" })).toBeInTheDocument();
    expect(await api.link.consent()).toMatchObject({ req: { age: true, basic: true, sens: true }, opt: { mkt: true, noti: false } });
  });

  it("탭 없는 틀(앱 연결)의 머리는 로고(OWNHERB / PHARMACY) 한 줄 — 글자 크게 보기 · 내 정보가 없다 (2026-12-15)", async () => {
    renderApp({ now: NOW, path: "/start/link" });
    await screen.findByRole("heading", { level: 1, name: "앱 연결" });
    const head = within(screen.getByTestId("onboarding-frame")).getAllByRole("banner")[0]; // 틀 머리 (본문 화면에도 header가 있다)
    expect(within(head).getByRole("link", { name: "오너브 처음 화면" })).toHaveTextContent("OWNHERBPHARMACY");
    expect(within(head).queryByRole("checkbox")).toBeNull();
    expect(within(head).getAllByRole("link")).toHaveLength(1);
  });
});

describe("3 · 확정된 네이버 예약이 없으면 — 예약 없는 홈 · 체크는 열리지 않는다", () => {
  it("주소로 /check에 와도 '예약이 확정되면' 안내만", async () => {
    renderApp({ mock: linkedMock({ now: NOW }), path: "/check" });
    expect(await screen.findByText(/예약이 확정되면 상담 전 체크를 할 수 있어요/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "생년월일" })).toBeNull();
  });

  it("승인 대기 · 시간 제안 · 거절 · 만료 같은 앱 안 예약 화면 · 글이 없다", async () => {
    renderApp({ mock: linkedMock({ now: NOW }) });
    await screen.findByTestId("stage-none");
    expect(screen.queryByTestId("stage-pending")).toBeNull();
    expect(screen.queryByTestId("stage-ended")).toBeNull();
    expect(document.body.textContent).not.toMatch(/예약 확인 중|승인 대기|시간 제안|확정되지 않아/);
    expect(screen.queryByRole("group", { name: "예약 승인" })).toBeNull(); // 시연 판에도 승인 · 제안 · 거절 단추 없음
  });
});

describe("4 · 네이버 예약이 들어오면 → 'OOO 님 · 상담까지 n일' → 상담 전 체크 칸", () => {
  it("확정되면 '김지수 님 · 상담까지 1일' · 큰 시각 · 장소 · 체크 칸(링크), 동의는 앞에서 받아 체크에 동의 화면이 없다", async () => {
    const { user } = renderApp({ now: NOW });
    await onboard(user);
    await demoNaver(user);

    const hero = await screen.findByTestId("stage-confirmed");
    expect(hero).toHaveTextContent("김지수 님");
    expect(within(hero).getByRole("heading", { level: 1, name: "상담까지 1일" })).toBeInTheDocument();
    expect(hero).toHaveTextContent("11:00");
    expect(hero).toHaveTextContent("첫 상담 · 현대백화점 판교점");
    // 뺄 것: '상담 전' 꼬리표 · 날짜 줄 · '예약이 확정됐어요' 알림 카드
    expect(hero).not.toHaveTextContent("상담 전");
    expect(hero).not.toHaveTextContent("12월 15일");
    expect(screen.queryByText("예약이 확정됐어요")).toBeNull();
    expect(screen.getByText(/숨쉬기 어렵거나 가슴이 아프면 바로 119/)).toBeInTheDocument();
    // 바꾸기 · 취소는 원문 글 그대로 네이버 예약으로 (원문 :18624)
    expectNaver(within(hero).getByRole("link", { name: "네이버 예약에서 바꾸기 · 취소" }));

    await user.click(await screen.findByRole("link", { name: "상담 전 체크하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "생년월일" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "19900501");
    await user.click(screen.getByRole("button", { name: "다음" }));
    expect(await screen.findByRole("heading", { level: 1, name: "성별" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /동의 설정/ })).toBeNull();

    // 하던 중이면 칸 글이 '이어서 하기'
    await user.click(within(screen.getByRole("navigation", { name: "주 메뉴" })).getByRole("link", { name: "홈" }));
    const going = await screen.findByRole("link", { name: "상담 전 체크 이어서 하기" });
    expect(going).toHaveAccessibleDescription("중간 저장한 곳부터 이어서 해요");
  });

  it("상담 당일은 '오늘 상담이 있어요'", async () => {
    const mock = linkedMock({ now: NOW });
    mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-14", time: "17:00", status: "확정", target: "본인", name: "김지수", phone: "010-1234-5678", requestedAt: NOW.toISOString() }]);
    renderApp({ mock });
    expect(await screen.findByRole("heading", { level: 1, name: "오늘 상담이 있어요" })).toBeInTheDocument();
  });

  it("상담 시각이 지난 그날에도 '네이버 예약에서 바꾸기 · 취소'는 늘 보인다 (원문 :18624)", async () => {
    const mock = linkedMock({ now: NOW });
    mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-14", time: "11:00", status: "확정", target: "본인", name: "김지수", phone: "010-1234-5678", requestedAt: NOW.toISOString() }]);
    renderApp({ mock });
    const hero = await screen.findByTestId("stage-confirmed");
    expectNaver(within(hero).getByRole("link", { name: "네이버 예약에서 바꾸기 · 취소" }));
  });

  it("조제 보류여도 2단계 홈은 그대로 — 보류 카드는 6단계 홈에만 있다", async () => {
    const mock = linkedMock({ now: NOW });
    mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", name: "김지수", phone: "010-1234-5678", requestedAt: NOW.toISOString() }]);
    const { user } = renderApp({ mock });
    await screen.findByTestId("stage-confirmed");
    await user.click(within(screen.getByRole("group", { name: "조제 보류 · 진료 뒤 재방문" })).getByRole("button", { name: "조제 보류" }));
    await act(async () => {});
    expect(screen.queryByTestId("hold-card")).not.toBeInTheDocument();
    expect(screen.getByTestId("stage-confirmed")).toBeInTheDocument();
  });
});

describe("5 · 수령 완료 뒤 → 6단계, 탭 넷", () => {
  it("수령 완료 → 탭 넷 · 복약 중 홈. 다음 상담 카드 [네이버 예약 열기]는 네이버로, 다음 네이버 예약이 들어오면 탭은 그대로 홈 위에 '다음 상담까지 n일'", async () => {
    const { user, demo } = renderApp({ now: NOW });
    await onboard(user);
    await demoNaver(user);
    await screen.findByTestId("stage-confirmed");
    // 상담 날(12월 15일) 오후 — 상담을 마치고 약을 받는다
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "오늘 상담이 있어요" })).toBeInTheDocument();

    const pickup = screen.getByRole("group", { name: "수령 완료" });
    await user.click(within(pickup).getByRole("button", { name: "수령 완료" }));
    expect(await screen.findByTestId("course-home")).toBeInTheDocument();
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(screen.queryByTestId("next-booking")).toBeNull();
    // 원문 :18755 다음 상담 카드: '다음 상담 · 경과 상담' + 안내 + [네이버 예약 열기]
    const nextCard = screen.getByRole("region", { name: "다음 상담" });
    expect(nextCard).toHaveTextContent("경과 상담");
    expect(nextCard).toHaveTextContent("다 드시기 전에 다음 상담을 예약해 주세요. 예약 · 바꾸기 · 취소는 네이버 예약에서 받아요.");
    const open = within(nextCard).getByRole("link", { name: "네이버 예약 열기" });
    expectNaver(open);
    expect(open).toHaveClass("ui-btn--primary"); // 원문 kq-big = 꽉 찬 단추

    // 고객이 네이버로 다음 상담을 예약 → 약국이 확인 (12월 18일 15:00)
    await act(async () => {
      demo.naverBooking({ date: "2026-12-18", time: "15:00" });
    });
    const banner = await screen.findByTestId("next-booking");
    expect(within(banner).getByRole("heading", { name: "다음 상담까지 3일" })).toBeInTheDocument();
    expect(banner).toHaveTextContent("12월 18일 (금) 15:00");
    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    // 다음 상담 카드는 읽기만 — 바꾸기 · 취소는 네이버 예약에서
    const card = screen.getByTestId("booking-card");
    expect(card).toHaveTextContent("12월 18일 (금) 15:00");
    expectNaver(within(card).getByRole("link", { name: "네이버 예약에서 바꾸기 · 취소" }));
    expect(within(card).queryByRole("button")).toBeNull();
    // 원문 :18755처럼 다음 상담 카드는 예약이 있어도 늘 있고, [네이버 예약 열기]는 꽉 찬 단추
    expectNaver(within(screen.getByRole("region", { name: "다음 상담" })).getByRole("link", { name: "네이버 예약 열기" }));
  });
});
