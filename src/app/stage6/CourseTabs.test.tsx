// 약을 받은 손님의 네 탭 (티켓 #145) — 가짜 서버를 붙인 앱 전체에서 손님이 보는 것만 본다. 모양은 원문 견주기(e2e compare)가 본다.
import { act, screen, waitFor, within } from "@testing-library/react";
import type { CourseAnswer } from "../../api/types";
import { createMemoryMock, type Mock, type PickupInput } from "../../mock";
import { linkedMock } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

/** 연결한 손님(김지수)이 오늘 14일치를 받았다 → 점검 날 3 · 7 · 21일째 */
function received(p: Partial<PickupInput> = {}) {
  const mock = linkedMock({ now: NOW });
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14", ...p });
  return mock;
}
const home = () => screen.findByRole("heading", { level: 1, name: /님 · / });
const part = (name: string) => screen.getByRole("region", { name });

describe("홈", () => {
  it("수령 완료 뒤: 며칠째 · 예약 없음 · 남은 약 · 다음 점검 · 상담 날 점수", async () => {
    const { container } = renderApp({ mock: received() });
    expect(await home()).toHaveTextContent("김지수님 · 오늘 1일째");
    expect(part("내 예약")).toHaveTextContent("잡힌 예약이 없어요");
    expect(container).toHaveTextContent("남은 약13일치");
    expect(container).toHaveTextContent("다음 점검12/16 · 3일째");
    const now = part("내 현재 상태");
    expect(now).toHaveTextContent("상담 날 기준");
    expect(within(now).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["①아침 얼굴 붓기9/10", "②식후 더부룩3/10"]);
  });
});

/** 손님이 남긴 답 — 보내는 함수는 #146이라 저장된 기록을 바로 넣는다 */
const answer = (mock: Mock, ...answers: CourseAnswer[]) => mock.store.set("course.answers", answers);
const checkIn = (day: number, scores: number[], overall: "better" | "same" | "worse" = "better"): CourseAnswer => ({ kind: "check-in", day, scores, overall, safety: { new: false, dia: false, med: false } });
const tab = (name: string) => within(screen.getByRole("navigation", { name: "아래 메뉴" })).getByRole("link", { name });
const row = (name: RegExp) => screen.getByRole("button", { name });
const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });

describe("상담 · 내 경과 · 내 정보", () => {
  it("아래 탭으로 옮기면 새 화면에 실제 값이 보인다", async () => {
    const { container, user } = renderApp({ mock: received({ days: 30 }) });
    await home();
    await user.click(tab("상담"));
    await h1("상담");
    expect(screen.getByText("맞춤 한약 탕")).toBeInTheDocument();
    expect(screen.getByText("12/14 조제 · 30일치 · 박○○ 한약사")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "약재 6가지 보기" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "전화하기" })).toHaveAttribute("href", "tel:0317000000");
    expect(screen.getByText("아직 문의가 없어요 · 2시간 안에 답해 드려요")).toBeInTheDocument();

    await user.click(tab("내 경과"));
    await h1("내 경과");
    expect(screen.getByText("아직 점검 답이 없어요")).toBeInTheDocument();
    expect(container).toHaveTextContent("아침 얼굴 붓기");

    await user.click(tab("내 정보"));
    await h1("내 정보");
    expect(container).toHaveTextContent("김지수· 5678 · 52세");
    expect(container).toHaveTextContent("현대백화점 판교점 지하 1층 · 박○○ 한약사 · 첫 상담 12/14");
    expect(screen.getByRole("link", { name: /판교점에 전화하기/ })).toHaveTextContent("10:30~20:00 · 한약사가 받아요");
  });

  it("탕이 아닌 약이면 복약 안내서 안내", async () => {
    renderApp({ mock: received({ preset: "jung-2" }), path: "/consult" });
    expect(await screen.findByText("맞춤 한약 정")).toBeInTheDocument();
    expect(screen.getByText("받으실 때 드린 복약 안내서를 확인해 주세요")).toBeInTheDocument();
  });

  it("가장 최근 질문 하나: 답변 대기 → 답이 오면 답변 완료 · 답한 때", async () => {
    const mock = received();
    await mock.api.course.ask({ cat: "how", text: "먼저 한 질문" });
    await mock.api.course.ask({ cat: "life", text: "커피 마셔도 되나요?" });
    renderApp({ mock, path: "/consult" });
    expect(await screen.findByText("커피 마셔도 되나요?")).toBeInTheDocument();
    expect(screen.queryByText("먼저 한 질문")).toBeNull();
    expect(screen.getByText("답변 대기")).toBeInTheDocument();
    act(() => {
      mock.demo.answerQuestion();
      mock.demo.answerQuestion();
    });
    expect(await screen.findByText("답변 완료")).toBeInTheDocument();
    expect(screen.getByText("박 한약사 · 12/14 14:00")).toBeInTheDocument();
  });

  it("첫 상담 날은 약을 받게 된 그 상담 예약의 날", async () => {
    const mock = linkedMock({ now: NOW });
    mock.demo.naverBooking({ date: "2026-12-15", time: "11:00" });
    mock.demo.advanceDays(3);
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-17" });
    const { container } = renderApp({ mock, path: "/me" });
    await h1("내 정보");
    expect(container).toHaveTextContent("첫 상담 12/15");
  });
});

describe("날짜를 넘기면", () => {
  it("남은 약 · 다음 점검 · 놓친 점검 · 다 드신 뒤가 바뀐다", async () => {
    const mock = received();
    answer(mock, checkIn(3, [8, 2]));
    const { container, user } = renderApp({ mock });
    await home();
    const to = async (day: number, text: string) => {
      act(() => mock.demo.advanceDays(day - 1 - mockDays));
      mockDays = day - 1;
      await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(text));
    };
    let mockDays = 0;
    await to(5, "오늘 5일째");
    expect(container).toHaveTextContent("남은 약9일치");
    expect(container).toHaveTextContent("다음 점검12/20 · 7일째");
    expect(part("내 현재 상태")).toHaveTextContent("3일째 점검 답편해졌어요");
    await to(9, "오늘 9일째");
    expect(container).toHaveTextContent("남은 약5일치");
    expect(container).toHaveTextContent("다음 점검1/3 · 다 드신 뒤 7일");
    await user.click(tab("내 경과"));
    await h1("내 경과");
    expect(screen.getByRole("img", { name: "7일째 놓침" })).toBeInTheDocument();
    await user.click(tab("홈"));
    await home();
    await to(22, "다 드신 지 8일째");
    expect(container).toHaveTextContent("남은 약다 드셨어요");
    expect(container).toHaveTextContent("다음 점검없어요");
    expect(part("다음 예약")).toHaveTextContent("이어 드실지 상담");
  });

  it("새로 고침 뒤에도 그대로다", async () => {
    const mock = received();
    answer(mock, checkIn(3, [8, 2]), { kind: "condition", scores: [5, 1] });
    mock.demo.advanceDays(4);
    const first = renderApp({ mock });
    await home();
    const before = first.container.querySelector("#main")!.textContent;
    expect(before).toContain("아침 얼굴 붓기5/10");
    first.unmount();
    const again = renderApp({ mock });
    await home();
    expect(again.container.querySelector("#main")!.textContent).toBe(before);
  });
});

describe("내 예약 · 상담 전 체크하기", () => {
  it("예약이 없으면 단추가 없고, 새 예약이 들어오면 날짜와 [상담 전 체크하기] → 지금의 체크 화면", async () => {
    const mock = received();
    const { user } = renderApp({ mock });
    await home();
    expect(screen.queryByRole("button", { name: "상담 전 체크하기" })).toBeNull();
    act(() => void mock.demo.naverBooking({ date: "2026-12-18", time: "15:00" }));
    await user.click(await screen.findByRole("button", { name: "상담 전 체크하기" }));
    expect(await h1("누가 상담받으세요?")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "아래 메뉴" })).toBeNull();
  });

  it("오늘 예약은 '오늘', 다른 날은 날짜로", async () => {
    const mock = received();
    mock.demo.naverBooking({ date: "2026-12-14", time: "15:00" });
    renderApp({ mock });
    await home();
    expect(part("내 예약")).toHaveTextContent("오늘 15:00");
    expect(part("내 예약")).toHaveTextContent("재방문 · 현대백화점 판교점 지하 1층");
    act(() => {
      mock.store.set("booking.list", mock.store.get<object[]>("booking.list")!.map((b) => ({ ...b, date: "2026-12-18" })));
      mock.notify();
    });
    await waitFor(() => expect(part("내 예약")).toHaveTextContent("12/18 15:00"));
  });

  it("보낸 뒤에는 '상담 전 체크 완료', 다른 분 예약이면 잠김과 까닭", async () => {
    const mock = received();
    mock.demo.naverBooking({ date: "2026-12-18", time: "15:00" });
    const [b] = await mock.api.booking.mine();
    mock.store.set("check.sent", { [b.id]: { bookingId: b.id, kind: "sent", sentAt: NOW.toISOString(), answers: { target: "self", birth: "" } } });
    renderApp({ mock });
    await home();
    expect(part("내 예약")).toHaveTextContent("상담 전 체크 완료");
    expect(screen.queryByRole("button", { name: /상담 전 체크/ })).toBeNull();
    await act(async () => {
      mock.store.set("check.sent", {});
      await mock.api.booking.changeTarget(b.id, { kind: "다른 분", name: "이민수", phone: "01099998888" });
      mock.notify();
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "상담 전 체크하기" })).toBeDisabled());
    expect(part("내 예약")).toHaveTextContent("예약 확정 문자를 받은 이민수 님 휴대폰에서");
  });
});

describe("여기까지 보내기로 돌아온 홈", () => {
  it("저장했다는 알림이 잠깐 떴다가 사라진다 (원문 saveNow :25581)", async () => {
    renderApp({ mock: received(), path: { pathname: "/", state: { checkToast: "저장했어요" } } });
    await home();
    expect(screen.getByText("저장했어요")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("저장했어요")).toBeNull(), { timeout: 4000 });
  });
});

describe("쓰는 화면으로 가는 단추 (보내기는 #146)", () => {
  it("[오늘 상태 답하기]는 지금 컨디션 · 점검, [질문 쓰기]는 한약사에게 묻기를 연다", async () => {
    const mock = received();
    const first = renderApp({ mock });
    await home();
    await first.user.click(screen.getByRole("button", { name: "오늘 상태 답하기" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "오늘 상태 답하기" })).toBeNull());
    expect(await screen.findByTestId("checkin-count")).toHaveTextContent("지금 컨디션");
    first.unmount();
    mock.demo.advanceDays(2);
    const second = renderApp({ mock });
    await home();
    await second.user.click(screen.getByRole("button", { name: "오늘 상태 답하기" }));
    expect(await screen.findByTestId("checkin-count")).toHaveTextContent("3일째 · 첫 반응");
    second.unmount();
    const third = renderApp({ mock, path: "/consult" });
    await third.user.click(await screen.findByRole("button", { name: "질문 쓰기" }));
    expect(await screen.findByText("무엇이 궁금하세요?")).toBeInTheDocument();
  });
});

describe("내 정보의 켜기 · 동의 내역", () => {
  afterEach(() => localStorage.clear());

  it("켜기 셋은 바로 바뀌고 새로 고침 뒤에도 남는다 — 알림 · 건강 앱은 앱 동의 기록과 같은 값", async () => {
    const mock = received();
    const first = renderApp({ mock, path: "/me" });
    await h1("내 정보");
    for (const name of ["점검 알림 받기", "글자 크게 보기", "건강 앱 연결"]) {
      expect(screen.getByRole("switch", { name })).not.toBeChecked();
      await first.user.click(screen.getByRole("switch", { name }));
      await waitFor(() => expect(screen.getByRole("switch", { name })).toBeChecked());
    }
    expect((await mock.api.link.consent())?.opt).toMatchObject({ noti: true, wear: true, mkt: false });
    first.unmount();
    renderApp({ mock, path: "/me" });
    await h1("내 정보");
    for (const name of ["점검 알림 받기", "글자 크게 보기", "건강 앱 연결"]) expect(screen.getByRole("switch", { name })).toBeChecked();
  });

  it("앱을 시작할 때 동의한 손님에게는 동의 확인 칸이 뜨지 않는다", async () => {
    renderApp({ mock: received(), path: "/me" });
    await h1("내 정보");
    expect(screen.queryByText("동의 내용을 한 번만 확인해 주세요")).toBeNull();
  });

  it("동의 기록이 없으면 확인 칸이 뜨고, [확인했어요] 뒤에는 새로 고쳐도 다시 뜨지 않는다. 켜기도 된다", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14" });
    const first = renderApp({ mock, path: "/me" });
    await first.user.click(await screen.findByRole("button", { name: "확인했어요" }));
    await waitFor(() => expect(screen.queryByText("동의 내용을 한 번만 확인해 주세요")).toBeNull());
    await first.user.click(screen.getByRole("switch", { name: "점검 알림 받기" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "점검 알림 받기" })).toBeChecked());
    first.unmount();
    renderApp({ mock, path: "/me" });
    await h1("내 정보");
    expect(screen.queryByText("동의 내용을 한 번만 확인해 주세요")).toBeNull();
    expect(screen.getByRole("switch", { name: "점검 알림 받기" })).toBeChecked();
  });

  it("동의 내역: 저장하면 알림 글 · 바뀐 기록이 늘고 새로 고쳐도 남는다. ‹는 내 정보로", async () => {
    const mock = received();
    const first = renderApp({ mock, path: "/me" });
    await first.user.click(await screen.findByRole("button", { name: "동의 내역" }));
    expect(await screen.findByText("정보 동의 관리")).toBeInTheDocument();
    expect(row(/필수 · 개인정보/)).toHaveAttribute("aria-pressed", "true");
    expect(row(/바뀐 기록/)).toHaveTextContent("1건");
    await first.user.click(row(/선택 · 카카오 계정/));
    await first.user.click(row(/선택 · 본사 제공/));
    await first.user.click(row(/변경 2개 저장/));
    expect(await screen.findByText("저장했어요 · 통계·알림에 바로 반영돼요")).toBeInTheDocument();
    await waitFor(() => expect(row(/바뀐 기록/)).toHaveTextContent("3건"));
    expect((await mock.api.link.consent())?.opt.hq).toBe(true);
    first.unmount();
    const again = renderApp({ mock, path: "/me/consent" });
    expect(await screen.findByText("정보 동의 관리")).toBeInTheDocument();
    for (const n of [/선택 · 카카오 계정/, /선택 · 본사 제공/]) expect(row(n)).toHaveAttribute("aria-pressed", "true");
    await again.user.click(row(/바뀐 기록 3건/));
    expect(screen.getByRole("dialog")).toHaveTextContent("14:00본사 제공·공동 이용 · 동의");
    await again.user.keyboard("{Escape}");
    await again.user.click(screen.getByRole("button", { name: "뒤로" }));
    await h1("내 정보");
  });

  const GUARD = /필수 · 보호자\(법정대리인\) 동의/;
  it("만 14세 미만 아이의 약이면 건강정보 다음에 보호자 줄이 있다 — 받은 동의가 있으면 켜진 채", async () => {
    const mock = linkedMock({ now: NOW });
    mock.demo.naverBooking({ date: "2026-12-14", time: "15:00" });
    const [b] = await mock.api.booking.mine();
    await mock.api.booking.changeTarget(b.id, { kind: "아이", name: "김하준" });
    await mock.api.check.agreeGuardianHere();
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14", forChild: "김하준" });
    const { user } = renderApp({ mock, path: "/me/consent" });
    await screen.findByText("정보 동의 관리");
    const items = screen.getAllByRole("listitem").filter((x) => x.textContent!.endsWith("자세히"));
    expect(items).toHaveLength(9);
    expect(items[2]).toHaveTextContent("필수 · 보호자(법정대리인) 동의자세히");
    expect(row(GUARD)).toBeDisabled();
    expect(row(GUARD)).toHaveAttribute("aria-pressed", "true");
    await user.click(row(/보호자\(법정대리인\) 동의 자세히/));
    expect(within(screen.getByRole("dialog")).getAllByRole("definition").map((x) => x.textContent)).toEqual(["자녀의 개인정보·건강정보", "만 14세 미만 아동의 정보 처리", "자녀 정보 보관 기간과 같음", "자녀 상담·조제를 할 수 없어요"]);
  });

  it("받은 보호자 동의가 없으면 꺼진 채, 본인 약이면 줄이 없다", async () => {
    const child = renderApp({ mock: received({ forChild: "김하준" }), path: "/me/consent" });
    await screen.findByText("정보 동의 관리");
    expect(row(GUARD)).toHaveAttribute("aria-pressed", "false");
    child.unmount();
    renderApp({ mock: received(), path: "/me/consent" });
    await screen.findByText("정보 동의 관리");
    expect(screen.queryByRole("button", { name: GUARD })).toBeNull();
  });
});
