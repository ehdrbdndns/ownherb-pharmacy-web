// 단계별 온보딩 흐름 (이슈 #120 → #123 → #124 → #126 → #127) — 네이버 예약이 들어옴(시연 [네이버 예약 들어옴]) → 예약 확정 알림톡 링크(/r/예약코드)
// → 앱 시작(두 단추) → 이름 · 번호(인증번호 없음) → 동의 → 상담까지 n일 + 체크 칸 → 수령(탭). 앱 안 예약은 없다 (ADR 0003).
// API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { NAVER_BOOKING_URL } from "../../config";
import { createMemoryMock } from "../../mock";
import { fromLink, linkedMock, onboard } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

const nav = () => screen.queryByRole("navigation", { name: "주 메뉴" });

/** 네이버 예약으로 새 탭에서 여는 링크인가 */
function expectNaver(link: HTMLElement) {
  expect(link).toHaveAttribute("href", NAVER_BOOKING_URL);
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
}

const NOTE = "이름과 번호가 네이버 예약과 같은지 확인해 주세요. 그래도 안 되면 약국에 말씀해 주세요.";

/** 이름 · 번호 화면에서 넣고 [확인하고 시작] */
async function login(user: UserEvent, name: string, phone: string) {
  await user.type(await screen.findByRole("textbox", { name: "이름" }), name);
  await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), phone);
  await user.click(screen.getByRole("button", { name: "확인하고 시작" }));
}

describe("1 · 앱 처음 연 사람 → 앱 시작 → 이름 · 번호 → 동의 (탭 없음)", () => {
  it("앱 시작: 원문 글(:18590~18592) · 단추 둘([아직 예약 전이에요 · 네이버 예약] → 네이버 예약 새 탭, [이름 · 전화번호로 시작] → 이름 · 번호) · 로고는 화면 안 OWNHERB 하나", async () => {
    renderApp({ now: NOW });
    const start = await screen.findByTestId("start");
    const title = within(start).getByRole("heading", { level: 1, name: "상담 예약부터 복용 경과까지 한곳에서" });
    // 화면에 그려지는 차례 (원문 실행 화면 a01, #135): OWNHERB → 작은 글 '한약국 · 현대백화점 판교점' → 제목, 제목은 <br>로 세 줄
    const eyebrow = within(start).getByText("한약국 · 현대백화점 판교점");
    const wordmark = within(start).getByRole("link", { name: "오너브 처음 화면" });
    expect(wordmark.compareDocumentPosition(eyebrow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(eyebrow.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.querySelectorAll("br")).toHaveLength(2);
    expect(start).toHaveTextContent("한약국 · 현대백화점 판교점");
    expect(start).toHaveTextContent("예약하신 이름과 전화번호로 시작해요."); // 원문 :18590 그대로 (#127)
    expect(within(start).getByText("진단이 아닌 상담 참고용이에요. 불편하면 의료기관을 찾아 주세요.")).toBeInTheDocument(); // 원문 :18591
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

  it("알림톡 링크(/r/예약코드) → 앱 시작 → 이름 · 번호 → 동의(필수 셋이 있어야) → '김지수 님 · 상담까지 1일' · 탭 넷", async () => {
    const { user, api } = fromLink({ now: NOW });
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(nav()).toBeNull();

    await user.click(screen.getByRole("link", { name: "이름 · 전화번호로 시작" }));
    expect(await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" })).toBeInTheDocument();
    await login(user, "김지수", "01012345678");

    expect(await screen.findByRole("heading", { level: 1, name: "김○○ 님, 동의 설정을 해 주세요" })).toBeInTheDocument();
    // 사용자 결정(2026-12-18): 긴 안내 문단 '여기서 한 번만 받아요 …'은 뺀다
    expect(screen.queryByText(/여기서 한 번만 받아요/)).toBeNull();
    // 원문 :18604 maskName — 첫 글자만 두고 ○, 줄은 '님,' 뒤에서 바꾼다
    expect(screen.getByRole("heading", { level: 1, name: "김○○ 님, 동의 설정을 해 주세요" }).querySelectorAll("br")).toHaveLength(1);
    const start = screen.getByRole("button", { name: "동의하고 시작" });
    expect(start).toBeDisabled();
    expect(screen.getByText("필수 항목 세 가지에 동의해 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /만 14세 이상입니다/ }));
    await user.click(screen.getByRole("checkbox", { name: /앱 이용 · 개인정보 수집/ }));
    await user.click(screen.getByRole("checkbox", { name: /건강 관련 민감정보/ }));
    await user.click(start);

    const hero = await screen.findByTestId("stage-confirmed");
    expect(hero).toHaveTextContent("김지수 님");
    expect(within(hero).getByRole("heading", { level: 1, name: "상담까지 1일" })).toBeInTheDocument();
    // 예약 있는 홈도 예약 없는 홈처럼 머리 · 체크 칸 · 안내를 한 묶음으로 화면 가운데에 (사용자 결정 2026-12-18)
    expect(screen.getByTestId("stage-home")).toHaveClass("stage--center");
    expect(document.body.textContent).not.toMatch(/예약 확인 중/);
    expect(await api.link.status()).toEqual({ linked: true, name: "김지수", phone: "01012345678" });
    expect(await api.link.consent()).toMatchObject({ req: { age: true, basic: true, sens: true }, opt: { mkt: false } });
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
  });

  it("이름 · 번호 화면: 제목 · 칸은 원문대로(:18595~18601). 안내 문단 · '연결이 안 되면' 카드는 뺌 (사용자 결정 2026-12-18), 인증번호 · '예약 정보로 채우기 (시험)' 없음", async () => {
    const { user } = fromLink({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" });
    expect(document.body.textContent).not.toMatch(/쓰신 그대로요|방법은 같아요/);
    expect(screen.getByRole("textbox", { name: "이름" })).toHaveAttribute("placeholder", "예) 김민지");
    const phone = screen.getByRole("textbox", { name: "휴대폰 번호" });
    expect(phone).toHaveAttribute("placeholder", "010-1234-5678");
    expect(phone).toHaveAttribute("inputmode", "tel");
    expect(screen.queryByText("연결이 안 되면")).toBeNull();
    expect(screen.queryByText(NOTE)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.body.textContent).not.toMatch(/인증번호|예약 정보로 채우기/);
    expect(screen.queryByRole("button", { name: /인증번호|예약 정보로 채우기/ })).toBeNull();
    // 원문 :18594 머리 띠: 제목 '연결 · 로그인' · 뒤로 → 앱 시작
    const bar = screen.getByTestId("onb-bar");
    expect(bar).toHaveTextContent("연결 · 로그인");
    expect(within(bar).getByRole("link", { name: "뒤로" })).toHaveAttribute("href", "/start");
    expect(screen.queryByRole("link", { name: /이전/ })).toBeNull();
  });

  it("[확인하고 시작]은 이름 2자 미만이거나 번호 모양(01[016789] + 7~8자리)이 틀리면 눌리지 않는다", async () => {
    const { user } = fromLink({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    const name = await screen.findByRole("textbox", { name: "이름" });
    const phone = screen.getByRole("textbox", { name: "휴대폰 번호" });
    const ok = screen.getByRole("button", { name: "확인하고 시작" });
    expect(ok).toBeDisabled();
    await user.type(name, "김");
    await user.type(phone, "010-1234-5678");
    expect(ok).toBeDisabled();
    await user.type(name, "지수");
    expect(ok).toBeEnabled();
    for (const bad of ["010-1234", "020-1234-5678", "012-1234-5678"]) {
      await user.clear(phone);
      await user.type(phone, bad);
      expect(ok, bad).toBeDisabled();
    }
    await user.clear(phone);
    await user.type(phone, "011 234 5678");
    expect(ok).toBeEnabled();
  });

  it("이름 · 번호가 예약과 다르면 연결하지 않고, [확인하고 시작] 뒤 토스트로 알린다 (role=alert · 사용자 결정 2026-12-18) — 고쳐 넣으면 이어진다", async () => {
    const { user, api } = fromLink({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지우", "010-1234-5678");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(NOTE);
    expect(alert).toHaveClass("check-status"); // 체크 화면과 같은 잠깐 알림 모양
    expect(screen.getAllByText(NOTE)).toHaveLength(1);
    expect(screen.queryByText("연결이 안 되면")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" })).toBeInTheDocument();
    expect((await api.link.status()).linked).toBe(false);

    const name = screen.getByRole("textbox", { name: "이름" });
    await user.clear(name);
    await user.type(name, "김지수");
    await user.click(screen.getByRole("button", { name: "확인하고 시작" }));
    expect(await screen.findByRole("heading", { level: 1, name: "김○○ 님, 동의 설정을 해 주세요" })).toBeInTheDocument();
  });

  it("알림톡 링크 없이 앱을 열어도 네이버 예약의 이름 · 번호면 연결 → 동의 설정 (사용자 결정 2026-12-18)", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.demo.naverBooking({ name: "김지수", phone: "010-1234-5678", date: "2026-12-15", time: "11:00" });
    const { user, api } = renderApp({ mock, path: "/" });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "010-1234-5678");
    expect(await screen.findByRole("heading", { level: 1, name: "김○○ 님, 동의 설정을 해 주세요" })).toBeInTheDocument();
    expect(await api.link.status()).toMatchObject({ linked: true, name: "김지수" });
  });

  it("틀린 · 취소된 · 오래된 링크는 오류 없이 일반 시작 화면 — 열 수 있는 예약이 없으면 이어지지 않는다", async () => {
    const mock = createMemoryMock({ now: NOW });
    const link = mock.demo.naverBooking({ name: "김지수", phone: "010-1234-5678", date: "2026-12-15", time: "11:00" }).link!;
    const cancelled = () => mock.store.set("booking.list", mock.store.get<{ status: string }[]>("booking.list")!.map((b) => ({ ...b, status: "취소" })));
    for (const [label, path, before] of [
      ["틀린 링크", "/r/zzzzzzzz", () => {}],
      ["취소된 예약", link, cancelled],
    ] as const) {
      before();
      const { unmount } = renderApp({ mock, path });
      expect(await screen.findByTestId("start"), label).toBeInTheDocument();
      expect(screen.queryByRole("alert"), label).toBeNull();
      unmount();
    }
    // 취소된 예약의 링크로 연 뒤 이름 · 번호를 넣어도 이어지지 않는다
    const { user, api } = renderApp({ mock, path: link });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "010-1234-5678");
    expect(await screen.findByRole("alert")).toHaveTextContent(NOTE);
    expect((await api.link.status()).linked).toBe(false);
  });

  it("날짜가 지난 예약의 링크도 일반 시작 화면", async () => {
    const mock = createMemoryMock({ now: NOW });
    const link = mock.demo.naverBooking({ name: "김지수", phone: "010-1234-5678", date: "2026-12-15", time: "11:00" }).link!;
    mock.demo.advanceDays(2);
    const { user, api } = renderApp({ mock, path: link });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "010-1234-5678");
    expect(await screen.findByRole("alert")).toHaveTextContent(NOTE);
    expect((await api.link.status()).linked).toBe(false);
  });

  it("이미 연결한 사람이 링크를 열면 홈", async () => {
    const mock = linkedMock({ now: NOW });
    renderApp({ mock, path: mock.demo.naverBooking({ date: "2026-12-15", time: "11:00" }).link! });
    expect(await screen.findByTestId("stage-confirmed")).toBeInTheDocument();
  });

  it("다시 오는 고객(동의 기록 있음)은 같은 화면으로 다시 연결 — 링크 없이도, 동의 화면 없이 바로 홈", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { user } = fromLink({ mock });
    await onboard(user); // 처음 연결 · 동의
    // 연결만 풀린 상태(다른 기기 · 다시 연결) 흉내: 동의 기록은 남는다
    await act(async () => {
      mock.store.set("link.status", { linked: false });
      mock.demo.advanceDays(0);
    });
    // 연결이 풀리면 홈은 앱 시작 — 링크 없이 같은 화면으로
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "010-1234-5678");
    expect(await screen.findByTestId("stage-confirmed")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /동의 설정/ })).toBeNull();
  });

  it("다시 오는 고객이 연 링크의 예약이 연결 전에 취소돼도, 전에 연결한 이름 · 번호로 이어진다", async () => {
    const mock = createMemoryMock({ now: NOW });
    const first = fromLink({ mock });
    await onboard(first.user);
    first.unmount();
    mock.store.set("link.status", { linked: false });
    // 첫 예약은 끝났고(완료) 다음 예약이 들어와 새 알림톡 링크
    mock.store.set("booking.list", mock.store.get<{ status: string }[]>("booking.list")!.map((b) => ({ ...b, status: "완료" })));
    const { link } = mock.demo.naverBooking({ name: "김지수", phone: "010-1234-5678", date: "2026-12-20", time: "11:00" });
    const { user } = renderApp({ mock, path: link! });
    await screen.findByTestId("start");
    // 링크를 연 뒤 네이버에서 그 예약이 취소됨
    mock.store.set("booking.list", mock.store.get<{ date: string; status: string }[]>("booking.list")!.map((b) => (b.date === "2026-12-20" ? { ...b, status: "취소" } : b)));
    await user.click(screen.getByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "010-1234-5678");
    // 이어지고(동의는 이미 받음) 예약이 취소됐으니 예약 없는 홈
    expect(await screen.findByTestId("stage-none")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("동의 화면 머리 띠: 제목 '동의 설정' · 뒤로는 저장 전이면 체크를 켜 두었어도 이름 · 번호 화면 (2026-12-18 버그: 동의 없이 홈으로 가던 것)", async () => {
    const { user, api } = fromLink({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "01012345678");
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    const bar = screen.getByTestId("onb-bar");
    expect(bar).toHaveTextContent("동의 설정");
    expect(within(bar).getByRole("link", { name: "뒤로" })).toHaveAttribute("href", "/start/link");
    await user.click(screen.getByRole("checkbox", { name: "전체 동의 (선택 포함)" }));
    expect(within(screen.getByTestId("onb-bar")).getByRole("link", { name: "뒤로" })).toHaveAttribute("href", "/start/link");
    await user.click(within(screen.getByTestId("onb-bar")).getByRole("link", { name: "뒤로" }));
    expect(await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" })).toBeInTheDocument();
    expect(await api.link.consent()).toBeNull();
    await login(user, "김지수", "01012345678");
    expect(await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ })).toBeInTheDocument();
  });

  it("동의 저장 전에 동의 → 뒤로 → 연결 · 로그인 → 뒤로면 앱 시작(첫 화면) — 동의 설정으로 되돌아가지 않는다 (사용자 결정 2026-12-18)", async () => {
    const { user, api } = fromLink({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "01012345678");
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    await user.click(within(screen.getByTestId("onb-bar")).getByRole("link", { name: "뒤로" }));
    await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" });
    await user.click(within(screen.getByTestId("onb-bar")).getByRole("link", { name: "뒤로" }));
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ })).toBeNull();
    expect(await api.link.consent()).toBeNull();
    // 첫 화면에서 다시 [이름 · 전화번호로 시작] → 동의 설정으로 건너뛰지 않고 빈 이름 · 번호 화면부터 (사용자 결정 2026-12-18)
    await user.click(screen.getByRole("link", { name: "이름 · 전화번호로 시작" }));
    expect(await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "이름" })).toHaveValue("");
    await login(user, "김지수", "01012345678");
    expect(await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ })).toBeInTheDocument();
  });

  it("동의 저장 전에 주소로 /start/link를 열어도 이름 · 번호 화면 — 동의를 저장했으면 홈 (사용자 결정 2026-12-18)", async () => {
    renderApp({ mock: linkedMock({ now: NOW, consent: false }), path: "/start/link" });
    expect(await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" })).toBeInTheDocument();
  });

  it("연결했지만 동의 저장 전이면 홈(/)으로 와도 동의 설정으로 간다 (2026-12-18)", async () => {
    renderApp({ mock: linkedMock({ now: NOW, consent: false }), path: "/" });
    expect(await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ })).toBeInTheDocument();
    expect(screen.queryByTestId("stage-confirmed")).toBeNull();
  });

  it("앱 동의에 '만 14세 이상입니다'가 필수로 있고, 14세 미만을 건너뛰는 링크는 없다 (원문 ap73 동의 설정)", async () => {
    const { user, api } = fromLink({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "01012345678");
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    expect(screen.queryByRole("link", { name: /만 14세 미만/ })).toBeNull();
    expect(screen.getByRole("checkbox", { name: "필수 만 14세 이상입니다" })).toBeInTheDocument(); // 원문 a03 '필수 만 14세 이상입니다 <자세히 보기>'
    // '만 14세 이상입니다'만 빼고 둘을 켜면 시작할 수 없다
    await user.click(screen.getByRole("checkbox", { name: /앱 이용 · 개인정보 수집/ }));
    await user.click(screen.getByRole("checkbox", { name: /건강 관련 민감정보/ }));
    expect(screen.getByRole("button", { name: "동의하고 시작" })).toBeDisabled();
    expect(await api.link.consent()).toBeNull();
    // <자세히 보기>에 보호자 휴대폰 안내 (원문 그대로) — 원문 ag77 칸: 닫기 · 확인하고 동의
    await user.click(screen.getByRole("button", { name: "만 14세 이상입니다 자세히 보기" }));
    const box = await screen.findByRole("dialog", { name: "만 14세 이상입니다" });
    expect(within(box).getByText("보호자 휴대폰으로 앱을 연결하고, 아이 체크 전에 보호자 동의를 따로 받아요")).toBeInTheDocument();
    await user.click(within(box).getByRole("button", { name: "확인하고 동의" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("checkbox", { name: "필수 만 14세 이상입니다" })).toBeChecked();
    expect(screen.getByRole("button", { name: "동의하고 시작" })).toBeEnabled();
  });

  it("동의 설정: '필수 항목만 모두 동의' 없음 · 선택 다섯은 펼쳐 보임 · [동의하고 시작]은 아래에 붙음 (사용자 결정 2026-12-18)", async () => {
    const { user, api } = fromLink({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await login(user, "김지수", "01012345678");
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    expect(screen.queryByRole("checkbox", { name: "필수 항목만 모두 동의" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^선택 동의 5가지/ })).toBeNull();
    const opts = [/알림 · 앱 점검 받기/, /점검 답을 경과 기록으로 저장/, /본사 제공 · 공동 이용/, /광고성 정보 받기/, /워치 · 건강 앱 기록 보내기/];
    for (const n of opts) expect(screen.getByRole("checkbox", { name: n })).not.toBeChecked();
    const start = screen.getByRole("button", { name: "동의하고 시작" });
    expect(start.closest(".start-actions--sticky")).not.toBeNull();

    // 전체 동의는 필수 · 선택 모두 켠다
    const all = screen.getByRole("checkbox", { name: "전체 동의 (선택 포함)" });
    await user.click(all);
    for (const n of opts) expect(screen.getByRole("checkbox", { name: n })).toBeChecked();
    await user.click(all);
    expect(start).toBeDisabled();

    // 필수 셋 + 선택 하나
    for (const n of [/만 14세 이상입니다/, /앱 이용 · 개인정보 수집/, /건강 관련 민감정보/]) await user.click(screen.getByRole("checkbox", { name: n }));
    await user.click(screen.getByRole("checkbox", { name: /광고성 정보 받기/ }));
    expect(start).toBeEnabled();
    await user.click(start);
    expect(await screen.findByTestId("stage-confirmed")).toBeInTheDocument();
    expect(await api.link.consent()).toMatchObject({ req: { age: true, basic: true, sens: true }, opt: { mkt: true, noti: false } });
  });

  it("연결 · 로그인(이름 · 번호) 화면에는 위 로고 줄(오너브 파마시)이 없다 (사용자 결정 2026-12-18)", async () => {
    renderApp({ now: NOW, path: "/start/link" });
    await screen.findByRole("heading", { level: 1, name: "예약하신 이름과 전화번호를 넣어 주세요" });
    expect(screen.queryByRole("link", { name: "오너브 처음 화면" })).toBeNull();
    expect(screen.queryByText("OWNHERB")).toBeNull();
  });
});

describe("동의 설정 머리", () => {
  it("동의 설정 화면에는 위 로고 줄(오너브 파마시)이 없다 — 머리 띠 '동의 설정'만 (사용자 결정 2026-12-18)", async () => {
    renderApp({ mock: linkedMock({ now: NOW, consent: false }), path: "/start/consent" });
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    expect(screen.queryByRole("link", { name: "오너브 처음 화면" })).toBeNull();
    expect(screen.getByTestId("onb-bar")).toHaveTextContent("동의 설정");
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
    const { user } = fromLink({ now: NOW });
    await onboard(user);

    const hero = await screen.findByTestId("stage-confirmed");
    expect(hero).toHaveTextContent("김지수 님");
    expect(within(hero).getByRole("heading", { level: 1, name: "상담까지 1일" })).toBeInTheDocument();
    expect(hero).toHaveTextContent("11:00");
    expect(hero).toHaveTextContent("첫 상담 · 현대백화점 판교점");
    // 뺄 것: '상담 전' 꼬리표 · 날짜 줄 · '예약이 확정됐어요' 알림 카드
    expect(hero).not.toHaveTextContent("상담 전");
    expect(hero).not.toHaveTextContent("12월 15일");
    expect(screen.queryByText("예약이 확정됐어요")).toBeNull();
    expect(screen.getByText("진단이 아닌 상담 참고용이에요.")).toBeInTheDocument();
    expect(screen.queryByText(/119/)).toBeNull(); // 119 문장은 홈에서 뺀다 (사용자 결정 2026-12-18)
    // 바꾸기 · 취소는 원문 글 그대로 네이버 예약으로 (원문 :18624)
    expectNaver(within(hero).getByRole("link", { name: "네이버 예약에서 바꾸기 · 취소" }));

    await user.click(await screen.findByRole("link", { name: "상담 전 체크하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "누가 상담받으세요?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다음" }));
    expect(await screen.findByRole("heading", { level: 1, name: "생년월일" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "19900501");
    await user.click(screen.getByRole("button", { name: "다음" }));
    expect(await screen.findByRole("heading", { level: 1, name: "기본정보" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /동의 설정/ })).toBeNull();

    // 하던 중이면 칸 글이 '이어서 하기'
    // 체크 중에는 탭이 없다 (#135 원문 휴대폰 체크) — 위 로고(처음 화면)로 홈에
    await user.click(screen.getByRole("link", { name: "오너브 처음 화면" }));
    const going = await screen.findByRole("link", { name: "상담 전 체크 이어서 하기" });
    // '중간 저장한 곳부터 이어서 해요' 설명 줄은 뺀다 — 제목만 (사용자 결정 2026-12-18)
    expect(going).toHaveTextContent(/^상담 전 체크 이어서 하기$/);
    expect(going).not.toHaveAttribute("aria-describedby");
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
  it("수령 완료 → 탭 넷 · 복약 중 홈. 작은 칸 [다음 상담 · 네이버 예약]은 네이버로, 다음 네이버 예약이 들어오면 탭은 그대로 홈 위에 '다음 상담까지 n일'", async () => {
    const { user, demo } = fromLink({ now: NOW });
    await onboard(user);
    await screen.findByTestId("stage-confirmed");
    // 상담 날(12월 15일) 오후 — 상담을 마치고 약을 받는다
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "오늘 상담이 있어요" })).toBeInTheDocument();

    const pickup = screen.getByRole("group", { name: "수령 완료" });
    await user.click(within(pickup).getByRole("button", { name: "수령 완료" }));
    expect(await screen.findByTestId("course-home")).toBeInTheDocument();
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(screen.queryByTestId("next-booking")).toBeNull();
    // 원문 최종 홈(G-app5 g5-t)의 작은 칸 '다음 상담 · 네이버 예약' (큰 다음 상담 카드는 없다)
    expect(screen.queryByTestId("next-consult")).toBeNull();
    expectNaver(screen.getByRole("link", { name: /^다음 상담\s*네이버 예약$/ }));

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
    // 작은 칸 '다음 상담 · 네이버 예약'은 예약이 있어도 늘 있다 (원문 g5-t)
    expectNaver(screen.getByRole("link", { name: /^다음 상담\s*네이버 예약$/ }));
  });
});
