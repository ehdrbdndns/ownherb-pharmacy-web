// 단계별 온보딩 흐름 (이슈 #120) — 첫 방문 → 앱 시작 · 연결 · 동의 → 소개 → 신청(확인 중) → 거절 · 만료 / 승인(상담까지 n일 + 체크) → 수령(탭).
// API 묶음(메모리 가짜 구현) 위에서 화면을 눌러 확인한다.
import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { createMemoryMock } from "../../mock";
import { newAnswers } from "../../rules/check/order";
import { linkedMock, onboard, toBook } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const HOUR = 3600e3;

const nav = () => screen.queryByRole("navigation", { name: "주 메뉴" });

async function openDemo(user: UserEvent) {
  const toggle = screen.getByRole("button", { name: "시연 판" });
  if (toggle.getAttribute("aria-expanded") !== "true") await user.click(toggle);
}
async function demoApprove(user: UserEvent, label: "예약 확정" | "거절" = "예약 확정") {
  await openDemo(user);
  await user.click(within(screen.getByRole("group", { name: "예약 승인" })).getByRole("button", { name: label }));
}

/** 소개 → 예약 화면 → 내일 11:00 신청 → 홈 */
async function requestTomorrow(user: UserEvent) {
  await toBook(user);
  await user.click(within(screen.getByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 15일/ }));
  await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "11:00" }));
  await user.click(screen.getByRole("button", { name: "다음" }));
  await user.click(await screen.findByRole("button", { name: "예약 신청" }));
  await screen.findByTestId("stage-pending");
}

describe("1 · 앱 처음 연 사람 → 앱 시작 → 연결 → 동의 (탭 없음)", () => {
  it("앱 시작 → [이름 · 전화번호로 시작] → 연결 → 동의(필수 셋이 있어야) → 소개 화면", async () => {
    const { user, api } = renderApp({ now: NOW });
    expect(await screen.findByRole("heading", { level: 1, name: "상담 예약부터 복용 경과까지 한곳에서" })).toBeInTheDocument();
    expect(screen.getByText("진단이 아닌 상담 참고용이에요. 불편하면 의료기관을 찾아 주세요.")).toBeInTheDocument();
    expect(nav()).toBeNull();
    // 연결 전에는 위 띠에 '내 정보'가 없다
    expect(screen.queryByRole("link", { name: "내 정보" })).toBeNull();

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
    expect(screen.getByText("필수 동의 세 가지를 해 주세요")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /만 14세 이상입니다/ }));
    await user.click(screen.getByRole("checkbox", { name: /앱 이용 · 개인정보 수집/ }));
    await user.click(screen.getByRole("checkbox", { name: /건강 관련 민감정보/ }));
    await user.click(start);

    expect(await screen.findByTestId("intro")).toBeInTheDocument();
    expect(await api.link.consent()).toMatchObject({ req: { age: true, basic: true, sens: true }, opt: { mkt: false } });
    expect(nav()).toBeNull();
    expect(screen.getByRole("link", { name: "내 정보" })).toHaveAttribute("href", "/me");
  });

  it("다시 연결하는 사람(동의 기록 있음)은 동의 화면 없이 바로 소개 화면", async () => {
    const mock = createMemoryMock({ now: NOW });
    const { user } = renderApp({ mock });
    await onboard(user); // 처음 연결 · 동의
    // 연결만 풀린 상태(다른 기기 · 다시 로그인) 흉내: 동의 기록은 남는다
    await act(async () => {
      mock.store.set("link.status", { linked: false });
      mock.demo.advanceDays(0);
    });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await user.type(await screen.findByRole("textbox", { name: "이름" }), "김지수");
    await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "01012345678");
    await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
    await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), "123456");
    await user.click(screen.getByRole("button", { name: "확인" }));
    expect(await screen.findByTestId("intro")).toBeInTheDocument();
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

  it("'필수 항목만 모두 동의'는 필수 셋만 켜고(선택은 그대로), 다시 누르면 필수 셋을 끈다 (원문 ap73AgAll N:18641)", async () => {
    const { user, api } = renderApp({ now: NOW });
    await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
    await user.type(await screen.findByRole("textbox", { name: "이름" }), "김지수");
    await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), "01012345678");
    await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
    await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), "123456");
    await user.click(screen.getByRole("button", { name: "확인" }));
    await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
    const reqOnly = screen.getByRole("checkbox", { name: "필수 항목만 모두 동의" });
    const req = [/만 14세 이상입니다/, /앱 이용 · 개인정보 수집/, /건강 관련 민감정보/].map((n) => screen.getByRole("checkbox", { name: n }));
    const mkt = screen.getByRole("checkbox", { name: /광고성 정보/ });
    const start = screen.getByRole("button", { name: "동의하고 시작" });

    // 필수 하나를 먼저 켜 둬도 한 번에 셋 다 켠다 (원문: 셋이 다 켜져 있지 않으면 켠다)
    await user.click(req[1]);
    await user.click(reqOnly);
    for (const c of req) expect(c).toBeChecked();
    expect(reqOnly).toBeChecked();
    expect(mkt).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "전체 동의 (선택 포함)" })).not.toBeChecked();
    expect(start).toBeEnabled();

    // 다시 누르면 필수 셋을 끈다 · 선택은 건드리지 않는다
    await user.click(mkt);
    await user.click(reqOnly);
    for (const c of req) expect(c).not.toBeChecked();
    expect(mkt).toBeChecked();
    expect(start).toBeDisabled();

    // 필수 셋을 하나씩 켜도 '필수 항목만 모두 동의'가 켜진 것으로 보인다
    for (const c of req) await user.click(c);
    expect(reqOnly).toBeChecked();
    await user.click(start);
    expect(await screen.findByTestId("intro")).toBeInTheDocument();
    expect(await api.link.consent()).toMatchObject({ req: { age: true, basic: true, sens: true }, opt: { mkt: true, noti: false } });
  });

  it("글자 크게 보기를 앱 연결 전(앱 시작 · 연결 · 동의) 화면 위쪽에서도 켜고 끌 수 있고, 같은 저장 값을 쓴다", async () => {
    const { user } = renderApp({ now: NOW });
    const toggle = () => screen.getByRole("checkbox", { name: "글자 크게 보기" });
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(toggle()).not.toBeChecked();
    await user.click(toggle());
    expect(document.documentElement.getAttribute("data-text-size")).toBe("large");
    expect(localStorage.getItem("pharmacy-web.textSize")).toBe("large");
    await user.click(screen.getByRole("link", { name: "이름 · 전화번호로 시작" }));
    await screen.findByRole("heading", { level: 1, name: "앱 연결" });
    expect(toggle()).toBeChecked(); // 다른 화면에서도 같은 값
    await user.click(toggle());
    expect(document.documentElement.getAttribute("data-text-size")).not.toBe("large");
    expect(localStorage.getItem("pharmacy-web.textSize")).toBe("normal");
  });
});

describe("2 · 연결했고 예약 기록이 없는 사람 → 1단계 소개 화면", () => {
  it("오너브 · 판교점 · 약 17분 · 주소 · 영업시간 · 전화 · 의료행위 아님 · 재방문 안내 · [맞춤 한약 상담 예약] · [전화]", async () => {
    renderApp({ mock: linkedMock({ now: NOW }) });
    const intro = await screen.findByTestId("intro");
    expect(within(intro).getByRole("heading", { level: 1, name: /오너브/ })).toBeInTheDocument();
    expect(intro).toHaveTextContent("한약사 맞춤 상담 · 현대백화점 판교점");
    expect(intro).toHaveTextContent("상담 뒤 약 조제");
    expect(intro).toHaveTextContent("조제 끝나면 바로 수령");
    expect(intro).toHaveTextContent("약 17분");
    expect(intro).toHaveTextContent("경기 성남시 분당구 판교역로146번길 20 현대백화점 판교점");
    expect(intro).toHaveTextContent("10:30–20:00 (백화점 영업시간 기준)");
    expect(intro).toHaveTextContent("한약사의 한약 상담으로 의료행위(진단·처방)가 아닙니다. 복용하실 분과 함께 오셔야 맞춤 조제가 가능해요.");
    expect(intro).toHaveTextContent("다시 오셨나요? 재방문도 날짜·시간만 고르면 돼요");
    expect(within(intro).getByRole("link", { name: "맞춤 한약 상담 예약" })).toHaveAttribute("href", "/book");
    expect(within(intro).getByRole("link", { name: "전화" })).toHaveAttribute("href", "tel:0310000000");
    // 네이버 · 카카오 · 알림톡은 쓰지 않는다
    expect(intro.textContent).not.toMatch(/네이버|카카오|알림톡/);
    expect(nav()).toBeNull();
  });

  it("서랍 3개: 열면 원문 내용, [닫기] · Esc로 닫고 연 단추로 초점이 돌아온다", async () => {
    const { user } = renderApp({ mock: linkedMock({ now: NOW }) });
    await screen.findByTestId("intro");

    const usesBtn = screen.getByRole("button", { name: /이런 분들이 찾아요 · 약재 도감/ });
    await user.click(usesBtn);
    let dlg = screen.getByRole("dialog", { name: "이런 분들이 찾아요" });
    for (const t of ["이너뷰티", "피부·안색·붓기를 속부터", "다이어트", "식욕·부기·요요", "수면·스트레스", "번아웃·새벽 각성", "오너브 약재 도감"]) expect(dlg).toHaveTextContent(t);
    expect(within(dlg).getAllByRole("listitem").filter((li) => li.closest(".intro-dex"))).toHaveLength(10);
    expect(dlg).toHaveTextContent("인삼 人蔘");
    expect(dlg).toHaveTextContent("기운의 근본을 채우는 뿌리");
    expect(within(dlg).getByRole("heading", { name: "이런 분들이 찾아요" })).toHaveFocus();
    await user.click(within(dlg).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(usesBtn).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "투명하게 공개해요" }));
    dlg = screen.getByRole("dialog", { name: "투명하게 공개해요" });
    for (const t of ["면허", "보건복지부 고시 100처방 범위", "원료", "NIR·HPLC", "조제", "라운지 창", "기록", "참고", "컨디션 기록으로만"]) expect(dlg).toHaveTextContent(t);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(screen.getByRole("button", { name: "방문 흐름" }));
    dlg = screen.getByRole("dialog", { name: "방문 흐름" });
    const steps = within(dlg).getAllByRole("listitem").map((li) => li.textContent);
    expect(steps).toEqual([
      "예약 · 날짜와 시간만 골라요 (1분)",
      "한약사가 예약을 승인하면 확정 알림",
      "예약자 정보 확인 → 상담 전 체크 (3~5분)",
      "도착 · 매장 태블릿에서 휴대폰 번호로 방문 등록 (1분)",
      "한약사 상담 · 결과 설명 · 동의 · 조제 · 수령",
    ]);
    expect(dlg.textContent).not.toMatch(/네이버|카카오|알림톡/);
  });
});

describe("3 · 신청 뒤 승인 전 → '예약 확인 중' (상담 전 체크는 아직 없음)", () => {
  it("신청한 날짜 · 시간 · 한약사 확인 중 · 4시간 안내 · 바꾸기 · 취소, 체크 카드 · 체크 화면 · 체크 저장은 열리지 않는다", async () => {
    const { user, api } = renderApp({ mock: linkedMock({ now: NOW }) });
    await screen.findByTestId("intro");
    await requestTomorrow(user);

    const hero = screen.getByTestId("stage-pending");
    expect(within(hero).getByRole("heading", { level: 1, name: "예약 확인 중" })).toBeInTheDocument();
    expect(hero).toHaveTextContent("한약사가 신청하신 날짜와 시간을 확인하고 있어요");
    expect(hero).toHaveTextContent("오늘 18:00까지 확정되지 않으면 예약이 닫혀요");
    expect(hero).toHaveTextContent("상담 전 체크는 예약이 확정되면 열려요");
    const card = screen.getByTestId("booking-card");
    expect(card).toHaveTextContent("12월 15일 (화) 11:00");
    expect(within(card).getByRole("link", { name: "예약 바꾸기" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "예약 취소" })).toBeInTheDocument();
    expect(screen.queryByTestId("check-card")).toBeNull();
    expect(nav()).toBeNull();

    // 가짜 구현(서버)도 막는다
    expect(await api.check.status()).toEqual({ state: "no-booking" });
    await expect(api.check.saveDraft(newAnswers())).rejects.toMatchObject({ code: "not-found" });
  });

  it("주소로 /check에 와도 '예약이 확정되면' 안내만", async () => {
    const mock = linkedMock({ now: NOW });
    await mock.api.booking.request({ date: "2026-12-15", time: "11:00" });
    renderApp({ mock, path: "/check" });
    expect(await screen.findByText(/예약이 확정되면 상담 전 체크를 할 수 있어요/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "생년월일" })).toBeNull();
  });

  it("4시간 안에 확정되지 않으면 '예약이 확정되지 않았어요' + [다른 시간 고르기] → 소개 화면으로 돌아가 다시 예약", async () => {
    const mock = linkedMock({ now: NOW });
    const { user } = renderApp({ mock });
    await screen.findByTestId("intro");
    await requestTomorrow(user);

    await act(async () => {
      mock.store.set("clock.offsetMs", 4 * HOUR);
      mock.demo.advanceDays(0);
    });
    expect(await screen.findByTestId("stage-ended")).toHaveTextContent("12월 15일 (화) 11:00 예약이 4시간 안에 확정되지 않아 닫혔어요.");
    expect(screen.getByRole("heading", { name: /예약이 확정되지 않았어요/ })).toBeInTheDocument();
    expect(screen.getByTestId("intro")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "맞춤 한약 상담 예약" })).toBeNull(); // 주 단추는 하나
    expect((await mock.api.booking.mine())[0].status).toBe("만료");
    // 만료된 예약은 시연 판이 승인할 수도 없다
    await openDemo(user);
    await user.click(within(screen.getByRole("group", { name: "예약 승인" })).getByRole("button", { name: "예약 확정" }));
    expect(await screen.findByText("승인 대기 예약이 없어요")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "다른 시간 고르기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "상담 예약" })).toBeInTheDocument();
  });
});

describe("4 · 한약사 승인 뒤 → 'OOO님 · 상담까지 n일' → 상담 전 체크", () => {
  it("확정되면 '김지수님 · 상담까지 1일' + 체크 카드, 동의는 앞에서 받아 체크에 동의 화면이 없다", async () => {
    const { user } = renderApp({ now: NOW });
    await onboard(user);
    await requestTomorrow(user);
    await demoApprove(user);

    const hero = await screen.findByTestId("stage-approved");
    expect(hero).toHaveTextContent("김지수님");
    expect(within(hero).getByRole("heading", { level: 1, name: "상담까지 1일" })).toBeInTheDocument();
    expect(hero).toHaveTextContent("12월 15일 (화) 11:00 · 약국 방문");
    expect(screen.getByText(/숨쉬기 어렵거나 가슴이 아프면 바로 119/)).toBeInTheDocument();
    expect(nav()).toBeNull();

    const card = await screen.findByTestId("check-card");
    await user.click(within(card).getByRole("link", { name: "체크 시작하기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "생년월일" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /생년월일 8자리/ }), "19900501");
    await user.click(screen.getByRole("button", { name: "다음" }));
    expect(await screen.findByRole("heading", { level: 1, name: "성별" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /동의 설정/ })).toBeNull();
  });

  it("상담 당일은 '오늘 상담이 있어요'", async () => {
    const mock = linkedMock({ now: NOW });
    mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-14", time: "17:00", status: "확정", target: "본인", name: "김지수", phone: "010-1234-5678", requestedAt: NOW.toISOString() }]);
    renderApp({ mock });
    expect(await screen.findByRole("heading", { level: 1, name: "오늘 상담이 있어요" })).toBeInTheDocument();
  });

  it("조제 보류처럼 멈춘 상태는 같은 화면의 안내 카드로", async () => {
    const mock = linkedMock({ now: NOW });
    mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", name: "김지수", phone: "010-1234-5678", requestedAt: NOW.toISOString() }]);
    const { user } = renderApp({ mock });
    await screen.findByTestId("stage-approved");
    await openDemo(user);
    await user.click(within(screen.getByRole("group", { name: "조제 보류 · 진료 뒤 재방문" })).getByRole("button", { name: "조제 보류" }));
    expect(await screen.findByTestId("hold-card")).toBeInTheDocument();
    expect(screen.getByTestId("stage-approved")).toBeInTheDocument();
  });
});

describe("5 · 수령 완료 뒤 → 6단계, 이때부터 탭", () => {
  it("수령 완료 → 탭 · 복약 중 홈. 다음 상담을 예약하면 탭은 그대로, 홈 위에 '확인 중 → 다음 상담까지 n일'", async () => {
    const { user } = renderApp({ now: NOW });
    await onboard(user);
    await requestTomorrow(user);
    await demoApprove(user);
    await screen.findByTestId("stage-approved");
    // 상담 날(12월 15일) 오후 — 상담을 마치고 약을 받는다
    await openDemo(user);
    await user.click(screen.getByRole("button", { name: "날짜 넘기기" }));
    expect(await screen.findByRole("heading", { level: 1, name: "오늘 상담이 있어요" })).toBeInTheDocument();

    const pickup = screen.getByRole("group", { name: "수령 완료" });
    await user.click(within(pickup).getByRole("button", { name: "수령 완료" }));
    expect(await screen.findByTestId("course-home")).toBeInTheDocument();
    expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(screen.queryByTestId("next-booking")).toBeNull();

    // 6단계에서 다음 상담 예약
    await user.click(screen.getByRole("link", { name: "다음 상담 예약" }));
    await user.click(within(await screen.findByRole("group", { name: "날짜" })).getByRole("button", { name: /12월 18일/ }));
    await user.click(within(screen.getByRole("group", { name: "시간" })).getByRole("button", { name: "15:00" }));
    await user.click(screen.getByRole("button", { name: "다음" }));
    await user.click(await screen.findByRole("button", { name: "예약 신청" }));

    const banner = await screen.findByTestId("next-booking");
    expect(within(banner).getByRole("heading", { name: "다음 상담 · 예약 확인 중" })).toBeInTheDocument();
    expect(banner).toHaveTextContent("12월 18일 (금) 15:00");
    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();

    await demoApprove(user);
    expect(await within(await screen.findByTestId("next-booking")).findByRole("heading", { name: "다음 상담까지 3일" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
  });
});
