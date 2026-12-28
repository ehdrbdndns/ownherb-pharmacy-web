// 약을 받은 손님의 네 탭 (티켓 #145) — 가짜 서버를 붙인 앱 전체에서 손님이 보는 것만 본다. 모양은 원문 견주기(e2e compare)가 본다.
import { hasVisited } from "../../rules/booking";
import { act, screen, waitFor, within } from "@testing-library/react";
import type { Booking, CourseAnswer } from "../../api/types";
import { createMemoryMock, type Mock, type PickupInput } from "../../mock";
import { fromLink, linkedMock, onboard } from "../../test/onboard";
import { renderApp } from "../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");

/** 연결한 손님(김지수)이 오늘 14일치를 받았다 → 점검 날 3 · 7 · 21일째 */
function received(p: Partial<PickupInput> = {}, now = NOW) {
  const mock = linkedMock({ now });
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

/** 손님이 전에 남긴 답 — 화면으로 답하지 않고 저장된 기록을 바로 넣는다 */
const answer = (mock: Mock, ...answers: CourseAnswer[]) => mock.store.set("course.answers", answers);
const checkIn = (day: number, scores: number[], overall: "better" | "same" | "worse" = "better"): CourseAnswer => ({ kind: "check-in", day, scores, overall, onTime: "mostly", safety: { new: false, dia: false, med: false } });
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
    expect(container).toHaveTextContent("복용 시간 알림꺼짐꺼짐 ›점검 알림 받기"); // 처음에는 꺼져 있다
    expect(container).toHaveTextContent("김지수휴대폰 끝 5678 · 52세");
    expect(container).toHaveTextContent("현대백화점 판교점 지하 1층 · 박○○ 한약사 · 첫 상담 12/14");
    expect(screen.getByRole("link", { name: /판교점에 전화하기/ })).toHaveTextContent("10:30~20:00 · 한약사가 받아요");
  });

  it("탕이 아닌 약이면 복약 안내서 안내", async () => {
    renderApp({ mock: received({ preset: "jung-2", noDosing: true }), path: "/consult" });
    expect(await screen.findByText("맞춤 한약 정")).toBeInTheDocument();
    expect(screen.getByText("받으실 때 드린 복약 안내서를 확인해 주세요")).toBeInTheDocument();
  });

  it("상담에는 가장 최근 질문 하나. 지난 질문의 답이 먼저 오면 '새 답변', 나의 문의에서 보고 나면 사라진다", async () => {
    const mock = received();
    await mock.api.course.ask({ cat: "how", text: "먼저 한 질문" });
    await mock.api.course.ask({ cat: "life", text: "커피 마셔도 되나요?" });
    const { user } = renderApp({ mock, path: "/consult" });
    expect(await screen.findByText("커피 마셔도 되나요?")).toBeInTheDocument();
    expect(screen.queryByText("먼저 한 질문")).toBeNull();
    expect(screen.queryByText("새 답변")).toBeNull();
    act(() => void mock.demo.answerQuestion()); // 오래된 질문부터 답한다
    expect(await screen.findByText("새 답변")).toBeInTheDocument();
    expect(screen.getByText("답변 대기")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^지난 질문 1개 보기/ }));
    await h1("나의 문의");
    expect(screen.getAllByRole("listitem").filter((x) => x.closest("main")).map((x) => x.textContent)).toEqual([
      "12/14답변 대기커피 마셔도 되나요?2시간 안에 답해 드려요",
      expect.stringMatching(/^12\/14먼저 한 질문박 한약사 답변/),
    ]);
    await user.click(button("뒤로"));
    await h1("상담");
    expect(screen.queryByText("새 답변")).toBeNull();
  });

  it("상담에서 이미 본 답은, 새로 질문해 지난 질문이 되어도 '새 답변'이 아니다", async () => {
    const mock = received();
    await mock.api.course.ask({ cat: "how", text: "먼저 한 질문" });
    mock.demo.answerQuestion();
    const first = renderApp({ mock, path: "/consult" });
    expect(await screen.findByText("답변 완료")).toBeInTheDocument();
    first.unmount();
    await mock.api.course.ask({ cat: "life", text: "커피 마셔도 되나요?" });
    renderApp({ mock, path: "/consult" });
    expect(await screen.findByRole("button", { name: "지난 질문 1개 보기" })).toBeInTheDocument();
  });

  it("질문이 없는데 나의 문의를 열면 상담으로", async () => {
    renderApp({ mock: received(), path: "/consult/questions" });
    await h1("상담");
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
    expect(screen.queryByText("남은 약")).not.toBeInTheDocument();
    expect(screen.queryByText("다음 점검")).not.toBeInTheDocument();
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

  it("약을 드시는 분은 '재방문', 처음 오는 아이는 '첫 방문'", async () => {
    const mock = received();
    mock.demo.naverBooking({ date: "2026-12-18", time: "15:00" });
    renderApp({ mock });
    await home();
    expect(part("내 예약")).toHaveTextContent("재방문 · ");
    const kid = (p: object = {}) => act(() => {
      mock.store.set("booking.list", mock.store.get<object[]>("booking.list")!.map((b) => ({ ...b, target: "아이", name: "김하준" })).concat(p as never));
      mock.notify();
    });
    kid([]);
    await waitFor(() => expect(part("내 예약")).toHaveTextContent("첫 방문 · "));
    const [b] = mock.store.get<object[]>("booking.list")!;
    kid([{ ...b, id: "old", date: "2026-10-01", status: "완료" }]);
    await waitFor(() => expect(part("내 예약")).toHaveTextContent("재방문 · "));
  });

  it("다른 분이 약을 드시는 중이면 그분은 '재방문', 처음 오는 본인은 '첫 방문'", () => {
    const b = (target: Booking["target"], name: string) => ({ id: name, target, name, status: "확정" }) as Booking;
    const course = { name: "박영희" };
    expect(hasVisited(b("다른 분", "박영희"), [], course)).toBe(true);
    expect(hasVisited(b("본인", "김서연"), [], course)).toBe(false);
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

  it("다른 분 예약이 더 가까워도 내가 체크할 예약을 보이고, 체크도 그 예약의 것이다", async () => {
    const mock = received();
    mock.demo.naverBooking({ date: "2026-12-22", time: "15:00" });
    const [other] = await mock.api.booking.mine();
    await mock.api.booking.changeTarget(other.id, { kind: "다른 분", name: "이민수", phone: "01099998888" });
    mock.demo.naverBooking({ date: "2026-12-24", time: "11:00" });
    renderApp({ mock });
    await home();
    expect(part("내 예약")).toHaveTextContent("12/24 11:00");
    expect(screen.getByRole("button", { name: "상담 전 체크하기" })).toBeEnabled();
    expect(await mock.api.check.status()).toMatchObject({ state: "ready", bookingId: (await mock.api.booking.mine()).find((b) => b.date === "2026-12-24")!.id });
  });

  it("오늘 예약은 시각이 지나도 그날 하루 보인다. 체크는 열 수 없다. 다음 날에는 없다", async () => {
    const mock = received();
    mock.demo.naverBooking({ date: "2026-12-14", time: "15:00" });
    const minutes = (n: number) => mock.store.set("clock.offsetMs", n * 60_000);
    minutes(61); // 15:01
    renderApp({ mock });
    await home();
    expect(part("내 예약")).toHaveTextContent("오늘 15:00재방문 · 현대백화점 판교점 지하 1층");
    expect(screen.queryByRole("button", { name: /상담 전 체크/ })).toBeNull();
    act(() => {
      minutes(24 * 60);
      mock.notify();
    });
    await waitFor(() => expect(part("내 예약")).toHaveTextContent("잡힌 예약이 없어요"));
  });

  it("지난 오늘 예약과 다른 분의 다음 예약이 함께 있으면 오늘 예약을 보이고, 다른 분의 체크 안내를 붙이지 않는다", async () => {
    const mock = received();
    mock.demo.naverBooking({ date: "2026-12-22", time: "15:00" });
    const [other] = await mock.api.booking.mine();
    await mock.api.booking.changeTarget(other.id, { kind: "다른 분", name: "이민수", phone: "01099998888" });
    mock.demo.naverBooking({ date: "2026-12-14", time: "15:00" });
    mock.store.set("clock.offsetMs", 61 * 60_000);
    renderApp({ mock });
    await home();
    expect(part("내 예약")).toHaveTextContent("오늘 15:00");
    expect(part("내 예약")).not.toHaveTextContent("이민수");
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

/** 점검 알림을 켠 손님 — 연결할 때는 꺼져 있다 (test/onboard.ts) */
function alertsOn(mock: Mock, on = true) {
  const c = mock.store.get<{ opt: object }>("link.consent")!;
  mock.store.set("link.consent", { ...c, opt: { ...c.opt, noti: on } });
  return mock;
}
/** 고객 화면의 단추 (옆에 그린 시연 조작에도 '처음으로'가 있다) */
const button = (name: string | RegExp) => within(document.querySelector<HTMLElement>("#main")!).getByRole("button", { name });
type User = ReturnType<typeof renderApp>["user"];
/** 점수 하나 고르고 다음 문항으로 */
const score = async (user: User, group: string, v: number) => {
  await user.click(within(await screen.findByRole("radiogroup", { name: group })).getByRole("radio", { name: String(v) }));
  await user.click(button("다음"));
};

/** 첫 화면(점수)부터 보내기까지. '예'를 고를 안전 확인 질문은 yes에 */
async function sendCheckIn(user: User, scores: number[], overall: string, yes: RegExp[] = []) {
  await score(user, "① 아침 얼굴 붓기", scores[0]);
  await score(user, "② 식후 더부룩", scores[1]);
  await user.click(await screen.findByRole("radio", { name: overall }));
  await user.click(button("다음"));
  await user.click(await screen.findByRole("radio", { name: "대체로 그랬어요" }));
  await user.click(button("다음"));
  await user.click(await screen.findByRole("button", { name: "모두 아니요" }));
  for (const q of yes) await user.click(within(screen.getByRole("radiogroup", { name: q })).getByRole("radio", { name: "예" }));
  await user.click(button("보내기"));
}
const nowRows = () => within(part("내 현재 상태")).getAllByRole("listitem").map((x) => x.textContent);
const openAnswer = async (user: User) => {
  await home();
  await user.click(button("오늘 상태 답하기"));
};
/** 보내는 함수가 한 번 실패한다 */
const failOnce = (mock: Mock, fn: "answer" | "ask" | "changeSettings") => vi.spyOn(mock.api.course, fn).mockRejectedValueOnce(new Error("끊김"));
const FAILED = "잠시 문제가 생겼어요. 다시 눌러 주세요";

describe("점검 보내기", () => {
  it("오늘 점검: 홈 단추 → 답하기 → 보내기 → 홈의 현재 상태와 내 경과 그래프에 바로 보이고 새로 고쳐도 남는다", async () => {
    const mock = alertsOn(received());
    mock.demo.advanceDays(2);
    const first = renderApp({ mock });
    const { user } = first;
    await openAnswer(user);
    expect(await screen.findByText("3일째 · 첫 점검")).toBeInTheDocument();
    await sendCheckIn(user, [6, 2], "편해졌어요");
    await h1("답변 고마워요");
    // 보낸 뒤 자료를 다시 불러와도 방금 답한 점검의 결과가 그대로다
    expect(screen.getByText("3일째 · 첫 점검")).toBeInTheDocument();
    expect(screen.getByText("한약사가 확인하고 경과 리포트에 담아 드려요.")).toBeInTheDocument();
    await user.click(button("홈으로"));
    await home();
    const shown = () => {
      expect(part("내 현재 상태")).toHaveTextContent("3일째 점검 답편해졌어요");
      expect(nowRows()).toEqual(["①아침 얼굴 붓기6/10", "②식후 더부룩2/10"]);
    };
    shown();
    await user.click(tab("내 경과"));
    await h1("내 경과");
    expect(screen.getByRole("img", { name: "3일째 답함, 편해졌어요" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "① 아침 얼굴 붓기: 상담 전 9, 상담 날 9, 3일째 6" })).toBeInTheDocument();
    first.unmount();
    renderApp({ mock });
    await home();
    shown();
  });

  it("놓친 점검부터 연다: 3일째를 채우면 그 날 점수가 그래프에 들어가고, 다음에 누르면 오늘(7일째) 점검이 열린다", async () => {
    const mock = alertsOn(received());
    mock.demo.advanceDays(6);
    const { user } = renderApp({ mock });
    await openAnswer(user);
    expect(await screen.findByText("3일째 · 첫 점검")).toBeInTheDocument();
    await sendCheckIn(user, [8, 3], "비슷해요");
    await h1("답변 고마워요");
    await user.click(button("홈으로"));
    await home();
    await user.click(tab("내 경과"));
    await h1("내 경과");
    expect(screen.getByRole("img", { name: "3일째 답함, 비슷해요" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "① 아침 얼굴 붓기: 상담 전 9, 상담 날 9, 3일째 8" })).toBeInTheDocument();
    await user.click(tab("홈"));
    await openAnswer(user);
    expect(await screen.findByText("7일째 · 중간 점검")).toBeInTheDocument();
    expect(screen.getByText("3일째에는 10점 중 8점이었어요")).toBeInTheDocument();
  });

  it("안전 확인에 '예'가 있으면 한약사가 직접 연락한다고 알린다", async () => {
    const mock = alertsOn(received());
    mock.demo.advanceDays(2);
    const { user } = renderApp({ mock });
    await openAnswer(user);
    await sendCheckIn(user, [9, 3], "비슷해요", [/묽은 변/]);
    await h1("답변 고마워요");
    expect(screen.getByText("한약사가 오늘 안에 직접 연락드릴게요.")).toBeInTheDocument();
  });

  it("임신 가능성은 체크에서 답한 나이 · 성별이 대상일 때만 묻고, 보내진다", async () => {
    const mock = alertsOn(linkedMock({ now: NOW }));
    mock.store.set("check.sent", { b1: { bookingId: "b1", kind: "sent", sentAt: NOW.toISOString(), answers: { target: "self", birth: "19900501", sex: "여" } } });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" });
    const { user } = renderApp({ mock });
    await openAnswer(user);
    await sendCheckIn(user, [9, 3], "비슷해요", [/임신 가능성/]);
    await h1("답변 고마워요");
    expect(screen.getByText("한약사가 오늘 안에 직접 연락드릴게요.")).toBeInTheDocument();
  });

  it("보내지 못하면 까닭이 뜨고 답이 남아 다시 보낼 수 있다", async () => {
    const mock = alertsOn(received());
    mock.demo.advanceDays(2);
    failOnce(mock, "answer");
    const { user } = renderApp({ mock });
    await openAnswer(user);
    await sendCheckIn(user, [6, 2], "편해졌어요");
    expect(await screen.findByText(FAILED)).toBeInTheDocument();
    await user.click(button("보내기"));
    await h1("답변 고마워요");
  });

  it("저장됐는데 응답을 못 받아 다시 보내면 처음 보낸 것과 같은 결과를 본다. 기록은 하나다", async () => {
    const mock = alertsOn(received());
    mock.demo.advanceDays(6);
    const { answer: save } = mock.api.course;
    vi.spyOn(mock.api.course, "answer").mockImplementationOnce(async (a) => {
      await save(a);
      throw new Error("응답을 못 받음");
    });
    answer(mock, checkIn(3, [8, 3]));
    const { user } = renderApp({ mock });
    await openAnswer(user);
    await sendCheckIn(user, [9, 3], "비슷해요", [/묽은 변/]);
    expect(await screen.findByText(FAILED)).toBeInTheDocument();
    await user.click(button("보내기"));
    await h1("답변 고마워요");
    expect(screen.getByText("한약사가 오늘 안에 직접 연락드릴게요.")).toBeInTheDocument();
    expect((await mock.api.course.info())!.answers).toHaveLength(2);
  });

  it("답할 점검이 없는데 주소로 열면 홈으로 간다", async () => {
    renderApp({ mock: alertsOn(received()), path: "/check-in" });
    await home();
  });
});

describe("지금 컨디션", () => {
  it("답할 점검이 없으면 홈 단추가 지금 컨디션을 열고, 남긴 점수가 홈의 현재 점수에 보인다. 그래프에는 그리지 않는다 (사용자 결정(2026-12-22))", async () => {
    const mock = alertsOn(received());
    const first = renderApp({ mock });
    const { user } = first;
    await openAnswer(user);
    await h1("지금 얼마나 불편하세요?");
    for (const [name, v] of [["① 아침 얼굴 붓기", 4], ["② 식후 더부룩", 1]] as const) await user.click(within(screen.getByRole("radiogroup", { name })).getByRole("radio", { name: String(v) }));
    failOnce(mock, "answer");
    await user.click(button("기록하기"));
    expect(await screen.findByText(FAILED)).toBeInTheDocument();
    await user.click(button("기록하기"));
    await h1("기록했어요");
    await user.click(button("내 경과 보기"));
    await h1("내 경과");
    expect(screen.getByRole("img", { name: "① 아침 얼굴 붓기: 상담 전 9, 상담 날 9" })).toBeInTheDocument();
    await user.click(tab("홈"));
    await home();
    expect(nowRows()).toEqual(["①아침 얼굴 붓기4/10", "②식후 더부룩1/10"]);
    first.unmount();
    renderApp({ mock });
    await home();
    expect(nowRows()).toEqual(["①아침 얼굴 붓기4/10", "②식후 더부룩1/10"]);
  });
});

describe("한약사에게 묻기", () => {
  it("보내면 접수 화면 → 상담 탭에 답변 대기 → 시연 페이지에서 답하면 답변 완료. 새로 고쳐도 남는다", async () => {
    const mock = received();
    const first = renderApp({ mock, path: "/consult" });
    const { user } = first;
    await user.click(await screen.findByRole("button", { name: "질문 쓰기" }));
    expect(await screen.findByText("무엇이 궁금하세요?")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "질문과 함께 가요" })).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["①아침 얼굴 붓기 9", "②식후 더부룩 3"]);
    await user.click(button("복용 방법"));
    await user.click(button("다음"));
    await user.type(await screen.findByRole("textbox", { name: "질문 내용" }), "두 봉 먹었어요");
    failOnce(mock, "ask");
    await user.click(button("질문 보내기"));
    expect(await screen.findByText(FAILED)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "질문 내용" })).toHaveValue("두 봉 먹었어요");
    await user.click(button("질문 보내기"));
    await h1("질문을 받았어요");
    expect(screen.getByText("16:00까지 답변이 알림톡으로 와요.")).toBeInTheDocument();
    await user.click(button("홈으로"));
    await home();
    await user.click(tab("상담"));
    await h1("상담");
    expect(screen.getByText("두 봉 먹었어요")).toBeInTheDocument();
    expect(screen.getByText("답변 대기")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "답 넣기" }));
    expect(await screen.findByText("답변 완료")).toBeInTheDocument();
    first.unmount();
    renderApp({ mock, path: "/consult" });
    expect(await screen.findByText("답변 완료")).toBeInTheDocument();
    expect(screen.getByText("두 봉 먹었어요")).toBeInTheDocument();
  });

  it("보내는 동안 다시 눌러도 한 번만 간다. 접수 화면은 새로 고쳐도 그대로다", async () => {
    const mock = received();
    const { ask } = mock.api.course;
    let go = () => {};
    const wait = new Promise<void>((r) => (go = r));
    const spy = vi.spyOn(mock.api.course, "ask").mockImplementation(async (x) => (await wait, ask(x)));
    const first = renderApp({ mock, path: "/consult/ask" });
    await first.user.click(await screen.findByRole("button", { name: "불편·부작용" }));
    await first.user.click(button("다음"));
    await first.user.click(await screen.findByRole("button", { name: "두드러기가 났어요" }));
    await first.user.click(button("질문 보내기"));
    expect(button("질문 보내기")).toBeDisabled();
    await first.user.click(button("질문 보내기"));
    await act(async () => go());
    await h1("질문을 받았어요");
    expect(spy).toHaveBeenCalledTimes(1);
    const [q] = (await mock.api.course.info())!.questions;
    first.unmount();
    renderApp({ mock, path: `/consult/asked/${q.id}` });
    expect(await screen.findByText("14:30까지 답변이 알림톡으로 와요.")).toBeInTheDocument();
  });

  it("500자까지만 쳐진다 — 쓴 글이 말없이 잘려 가지 않는다", async () => {
    const mock = received();
    const { user } = renderApp({ mock, path: "/consult/ask" });
    await user.click(await screen.findByRole("button", { name: "복용 방법" }));
    await user.click(button("다음"));
    const box = await screen.findByRole("textbox", { name: "질문 내용" });
    await user.click(box);
    await user.paste("가".repeat(700));
    expect(box).toHaveValue("가".repeat(500));
    await user.click(button("질문 보내기"));
    await h1("질문을 받았어요");
    expect((await mock.api.course.info())!.questions[0].text).toBe("가".repeat(500));
  });

  it("보낸 뒤 다시 불러오지 못해도 접수 화면이 보낸 질문으로 뜬다 — 다시 불러오면 상담 탭에도 있다", async () => {
    const mock = received();
    const ask = vi.spyOn(mock.api.course, "ask");
    const { user } = renderApp({ mock, path: "/consult/ask" });
    await user.click(await screen.findByRole("button", { name: "불편·부작용" }));
    await user.click(button("다음"));
    await user.click(await screen.findByRole("button", { name: "두드러기가 났어요" }));
    // 보낸 직후의 불러오기는 끊기고, 화면이 바뀐 뒤의 불러오기는 아직 오지 않는다
    const { info } = mock.api.course;
    let back = () => {};
    const online = new Promise<void>((r) => (back = r));
    vi.spyOn(mock.api.course, "info").mockRejectedValueOnce(new Error("끊김")).mockImplementation(async () => (await online, info()));
    await user.click(button("질문 보내기"));
    await h1("질문을 받았어요");
    expect(screen.getByText("14:30까지 답변이 알림톡으로 와요.")).toBeInTheDocument();
    await act(async () => back());
    await h1("질문을 받았어요");
    await user.click(button("홈으로"));
    await home();
    await user.click(tab("상담"));
    await h1("상담");
    expect(await screen.findByText("두드러기가 났어요")).toBeInTheDocument();
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("다른 사람의 약을 받으면 앞 사람의 질문은 보이지 않는다. 같은 사람의 다음 약이면 남는다", async () => {
    const mock = received();
    await mock.api.course.ask({ cat: "life", text: "커피 마셔도 되나요?" });
    renderApp({ mock, path: "/consult" });
    expect(await screen.findByText("커피 마셔도 되나요?")).toBeInTheDocument();
    const next = (p: Partial<PickupInput>) => act(async () => void mock.demo.completePickup({ preset: "tang-2", days: 30, receivedOn: "2026-12-14", ...p }));
    await next({});
    expect(await screen.findByText(/30일치/)).toBeInTheDocument();
    expect(screen.getByText("커피 마셔도 되나요?")).toBeInTheDocument();
    await next({ forChild: "김하준" });
    expect(await screen.findByText("아직 문의가 없어요 · 2시간 안에 답해 드려요")).toBeInTheDocument();
    expect(screen.queryByText("커피 마셔도 되나요?")).toBeNull();
  });

  it("문 닫은 밤에는 상담 · 질문 쓰기 · 접수 · 답변 대기가 모두 영업시간에 맞춰 말한다", async () => {
    const { user } = renderApp({ mock: received({}, new Date("2026-12-14T14:00:00Z")), path: "/consult" }); // 23:00 KST
    expect(await screen.findByText("아직 문의가 없어요 · 10:30~20:00에 답해 드려요")).toBeInTheDocument();
    await user.click(button("질문 쓰기"));
    await user.click(await screen.findByRole("button", { name: "불편·부작용" }));
    await user.click(await screen.findByRole("button", { name: "두드러기가 났어요" }));
    expect(screen.getByText(/^불편·부작용 질문은 영업시간\(10:30~20:00\)에/)).toBeInTheDocument();
    await user.click(button("질문 보내기"));
    expect(await screen.findByText("내일(12/15) 11:00까지 답변이 알림톡으로 와요.")).toBeInTheDocument();
    await user.click(button("홈으로"));
    await home();
    await user.click(tab("상담"));
    expect(await screen.findByText("12/15 11:00까지 답해 드려요")).toBeInTheDocument();
  });

  it("불편·부작용 질문은 답변 대기에서도 접수 화면처럼 30분", async () => {
    const mock = received();
    await mock.api.course.ask({ cat: "side", text: "두드러기가 났어요" });
    renderApp({ mock, path: "/consult" });
    expect(await screen.findByText("30분 안에 답해 드려요")).toBeInTheDocument();
  });

  it("없는 질문의 접수 화면은 상담 탭으로", async () => {
    renderApp({ mock: received(), path: "/consult/asked/none" });
    await h1("상담");
  });
});

describe("복용법", () => {
  it.each([
    ["tang-2", "하루 2번 · 한 번에 1팩", ["아침식전 30분", "저녁식후 30분"]],
    ["tang-3", "하루 3번 · 한 번에 1팩", ["아침식후 30분", "점심식후 30분", "저녁식후 30분"]],
    ["jung-2", "하루 2번 · 한 번에 1포", ["아침식후 30분", "저녁식후 30분"]],
  ])("%s: 한약사가 정한 값대로 '%s'", async (preset, line, rows) => {
    renderApp({ mock: received({ preset }), path: "/consult" });
    expect(await screen.findByText(line)).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "드시는 때" })).getAllByRole("listitem").map((x) => x.textContent)).toEqual(rows);
  });

  it("아직 정하지 않았으면 복약 안내서와 전화, 다 드시면 접힌다", async () => {
    const none = renderApp({ mock: received({ noDosing: true }), path: "/consult" });
    expect(await screen.findByText("받으실 때 드린 복약 안내서를 확인해 주세요")).toBeInTheDocument();
    none.unmount();
    const mock = received();
    mock.demo.advanceDays(13);
    renderApp({ mock, path: "/consult" });
    expect(await screen.findByText("다 드셨어요")).toBeInTheDocument();
    expect(screen.getByText("하루 2번 · 한 번에 1팩")).not.toBeVisible();
  });
});

describe("점검 알림을 끈 손님", () => {
  it("켜면 점검이 열리고, 끄면 점검 대신 안내가 나온다. 지금 컨디션은 남길 수 있다", async () => {
    const mock = received();
    mock.demo.advanceDays(2);
    const first = renderApp({ mock, path: "/me" });
    const { user } = first;
    await h1("내 정보");
    await user.click(screen.getByRole("switch", { name: "점검 알림 받기" }));
    await user.click(tab("홈"));
    await openAnswer(user);
    expect(await screen.findByRole("radiogroup", { name: "① 아침 얼굴 붓기" })).toBeInTheDocument();
    expect(mock.store.get("course.consents")).toEqual({ noti: true });
    await user.click(button("뒤로"));
    await home();
    await user.click(tab("내 정보"));
    await h1("내 정보");
    await user.click(screen.getByRole("switch", { name: "점검 알림 받기" }));
    await user.click(tab("홈"));
    await openAnswer(user);
    await h1("점검 알림이 꺼져 있어요");
    expect(mock.store.get("course.consents")).toMatchObject({ noti: false });
    first.unmount();
    renderApp({ mock, path: "/condition" });
    await h1("지금 얼마나 불편하세요?");
  });

  it("놓친 점검이 있어도 안내의 [지금 컨디션 남기기]로 지금 컨디션을 남기고, 점수가 홈에 보인다", async () => {
    const mock = received();
    mock.demo.advanceDays(4); // 5일째 — 3일째 점검을 놓침
    const { user } = renderApp({ mock });
    await openAnswer(user);
    await h1("점검 알림이 꺼져 있어요");
    await user.click(button("지금 컨디션 남기기"));
    await h1("지금 얼마나 불편하세요?");
    for (const [name, v] of [["① 아침 얼굴 붓기", 4], ["② 식후 더부룩", 1]] as const) await user.click(within(screen.getByRole("radiogroup", { name })).getByRole("radio", { name: String(v) }));
    await user.click(button("기록하기"));
    await h1("기록했어요");
    await user.click(button("홈으로"));
    await home();
    expect(nowRows()).toEqual(["①아침 얼굴 붓기4/10", "②식후 더부룩1/10"]);
  });

  it("알림을 고른 기록이 없으면 끈 것이 아니다 — 점검이 열린다. 내 정보의 켜기는 꺼짐으로 보인다", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" });
    const { user } = renderApp({ mock });
    await openAnswer(user);
    expect(await screen.findByRole("radiogroup", { name: "① 아침 얼굴 붓기" })).toBeInTheDocument();
    await user.click(button("뒤로"));
    await home();
    await user.click(tab("내 정보"));
    await h1("내 정보");
    expect(screen.getByRole("switch", { name: "점검 알림 받기" })).not.toBeChecked();
    // 켰다 끄면 끈 것이다
    await user.click(screen.getByRole("switch", { name: "점검 알림 받기" }));
    await waitFor(() => expect(mock.store.get("course.consents")).toEqual({ noti: true }));
    await user.click(screen.getByRole("switch", { name: "점검 알림 받기" }));
    await waitFor(() => expect(mock.store.get("course.consents")).toMatchObject({ noti: false }));
    await user.click(tab("홈"));
    await openAnswer(user);
    await h1("점검 알림이 꺼져 있어요");
  });

  it("앱을 시작할 때 알림을 고르지 않고 동의했으면 끈 것이다 — 점검 대신 안내", async () => {
    const { user, demo } = fromLink({ now: NOW });
    await onboard(user, { consent: "required" });
    await act(async () => {
      demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" });
    });
    await openAnswer(user);
    await h1("점검 알림이 꺼져 있어요");
  });

  it("서버에 알리지 못하면 켜기가 되돌아가고 까닭이 뜬다 — 휴대폰에만 켜진 채 남지 않는다", async () => {
    const mock = received();
    failOnce(mock, "changeSettings");
    const { user } = renderApp({ mock, path: "/me" });
    await h1("내 정보");
    await user.click(screen.getByRole("switch", { name: "점검 알림 받기" }));
    expect(await screen.findByText(FAILED)).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "점검 알림 받기" })).not.toBeChecked();
    expect((await mock.api.link.consent())?.opt.noti).toBe(false);
    await user.click(screen.getByRole("switch", { name: "점검 알림 받기" }));
    await waitFor(() => expect(mock.store.get("course.consents")).toEqual({ noti: true }));
  });

  it("동의 내역에서 바꿔도 서버가 안다", async () => {
    const mock = received();
    const { user } = renderApp({ mock, path: "/me/consent" });
    await user.click(await screen.findByRole("button", { name: /선택 · 복약 점검 알림톡/ }));
    await user.click(button("바꾼 1개 저장"));
    expect(await screen.findByText(/저장했어요/)).toBeInTheDocument();
    expect(mock.store.get("course.consents")).toEqual({ noti: true });
  });
});

describe("약을 받기 전", () => {
  it("시연 '처음으로'를 누르면 네 탭이 사라지고 앱 시작으로 돌아온다", async () => {
    const { user } = renderApp({ mock: received() });
    await home();
    await user.click(screen.getByTestId("demo-reset"));
    expect(await screen.findByTestId("start")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "내 경과" })).not.toBeInTheDocument();
  });

  it.each(["/me/alarm", "/check-in", "/condition", "/consult/ask", "/consult/questions", "/consult/asked/q1"])("%s 를 열면 앱 시작으로", async (path) => {
    renderApp({ path, now: NOW });
    expect(await screen.findByTestId("start")).toBeInTheDocument();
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
    await first.user.click(row(/바꾼 2개 저장/));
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
