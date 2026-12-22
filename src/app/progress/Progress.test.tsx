// 내 경과 — 경과 리포트 · 연락 완료 · 내 기록 막대 (티켓 #115). 점검 답은 API로 넣고(답하는 화면은 CheckIn.test.tsx), 받는 쪽 화면을 본다.
import { screen, within } from "@testing-library/react";
import type { CheckAnswers, CheckInAnswers } from "../../api/types";
import { createMemoryMock, type Mock } from "../../mock";
import { setAllNo, setDx } from "../../rules/check/life";
import { newAnswers } from "../../rules/check/order";
import { renderOldCourse as renderApp } from "../../test/oldCourse";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김민지", phone: "01012345678" };
const K = ["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"];

/** 상담 전 체크(잠들기 2 · 자다 깸 4, 1순위 고민 '잠들기 어려움' 4) → 2일치 12-06 수령 → 오늘 9일째 = 다 드신 뒤 점검 날 */
async function onAfterDay() {
  const mock = createMemoryMock({ now: NOW });
  mock.store.set("link.status", { linked: true, ...ME });
  mock.store.set("booking.list", [{ id: "b1", code: "1234", date: "2026-12-15", time: "11:00", status: "확정", target: "본인", ...ME, requestedAt: NOW.toISOString() }]);
  await mock.api.link.saveConsent({ req: { age: true, basic: true, sens: true }, opt: { noti: false, track: false, hq: false, mkt: false, wear: false } });
  const check: CheckAnswers = {
    ...newAnswers(),
    birth: "19900501",
    sex: "남",
    height: 140,
    weight: 35,
    start: "body",
    body: { none: false, regions: [6], picks: { "6.1.0": { since: 2, days: 2, intensity: 4 }, "6.1.1": { since: 2, days: 4, intensity: 8 } } },
    priority: { id: "6.1.0", value: 4 },
    // 건강 · 안전은 다 답한 것 (#110)
    health: setAllNo({ answers: setDx(newAnswers(), "없음"), age: 36, sex: "남" }).health,
  };
  await mock.api.check.submit(check);
  mock.demo.completePickup({ preset: "tang-2", days: 2, receivedOn: "2026-12-06" });
  return mock;
}
const after = (over: Partial<CheckInAnswers> = {}, core: CheckInAnswers["core"] = {}): CheckInAnswers => ({
  sideAny: false,
  side: [],
  core: { ...Object.fromEntries(K.map((k) => [k, { days: 0 }])), A02: { direction: 1 }, ...core },
  priority: 1,
  overall: 2,
  loose: false,
  newMed: false,
  surgery: false,
  ...over,
});
type User = ReturnType<typeof renderApp>["user"];
const toProgress = (user: User) => user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "내 경과" }));
/** 판정 문구로 쓰지 않는 말 (GLOSSARY 경과 리포트 · 원문 :1974 '진단 · 체질 · 판정 · 효과 · 개선 · 원인') */
const VERDICT = /좋아졌|나빠졌|좋아짐|나빠짐|개선|악화|효과|판정|호전/;

async function submitAfter(mock: Mock, a: CheckInAnswers) {
  await mock.api.course.submitCheckIn(9, a);
}

describe("경과 리포트", () => {
  it("경보 없음: 다 드신 뒤 점검 답 → 내 경과에 리포트 (홈 알림 카드 없음) ('가장 불편했던 것 0~10' 비교, 판정 문구 없음)", async () => {
    const mock = await onAfterDay();
    // 잠들기 2 → 0 · 자다 깸 4 → 4 · 오후 기력 0 → 1
    await submitAfter(mock, after({}, { K06: { days: 4, intensity: 8 }, K01: { days: 1, intensity: 1 } }));
    const { user } = renderApp({ now: NOW, mock });
    await screen.findByTestId("course-home");
    expect(screen.queryByText("경과 리포트가 왔어요")).not.toBeInTheDocument();

    await toProgress(user);
    const rep = await screen.findByRole("region", { name: "경과 리포트" });
    expect(within(rep).getByText("복용 전 → 다 드신 뒤 7일")).toBeInTheDocument(); // 2일치 · 9일째 = 다 드신 뒤 7일 (홈과 같은 셈)
    expect(within(rep).getByText(/나란히 옮겼어요/)).toBeInTheDocument();
    const pri = within(rep).getByTestId("report-priority");
    expect(pri).toHaveTextContent("가장 불편했던 것 · 잠들기 어려움");
    expect(pri).toHaveTextContent("0~10");
    expect(within(pri).getByRole("img", { name: "잠들기 어려움 복용 전 4, 다 드신 뒤 1 (0~10, 0 없었어요)" })).toBeInTheDocument();
    expect(within(pri).getByText("4 → 1")).toBeInTheDocument();
    // 바뀐 문항: 불편해진 것 먼저
    const rows = within(within(rep).getByTestId("report-changed")).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual(["오후 기력 0 → 1 (+1)", "잠들기 2 → 0 (−2)"]);
    expect(within(rep).getByText(/같은 문항 13개/)).toBeInTheDocument();
    expect(rep.textContent).not.toMatch(VERDICT);
  });

  it("경보 있음: 연락 완료 전에는 리포트가 오지 않고, 시연 페이지 '연락 완료' 뒤 온다", async () => {
    const mock = await onAfterDay();
    await submitAfter(mock, after({ loose: true }));
    const { user } = renderApp({ now: NOW, mock });
    expect(await screen.findByTestId("alert-notice")).toBeInTheDocument();
    expect(screen.queryByText("경과 리포트가 왔어요")).not.toBeInTheDocument();

    await toProgress(user);
    expect(await screen.findByText(/약국이 먼저 연락드린 뒤 경과 리포트를 보내 드려요/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "경과 리포트" })).not.toBeInTheDocument();

    await user.click(screen.getByTestId("demo-contact"));
    expect(screen.getByTestId("demo-result")).toHaveTextContent("경보 1건 연락 완료 · 경과 리포트를 보냈어요");
    expect(await screen.findByRole("region", { name: "경과 리포트" })).toBeInTheDocument();

    await user.click(within(screen.getByTestId("main-nav")).getByRole("link", { name: "홈" }));
    await screen.findByTestId("course-home");
    expect(screen.queryByTestId("alert-notice")).not.toBeInTheDocument();
  });

  it("14일치 21일째 점검의 리포트는 '다 드신 뒤 7일' (21일째가 아니다) — 홈 고리와 같은 날", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-11-24" }); // 오늘 21일째
    await mock.api.course.submitCheckIn(21, after());
    const { user } = renderApp({ now: NOW, mock });
    expect(within(await screen.findByTestId("course-home")).getAllByText("다 드신 뒤 7일").length).toBeGreaterThan(0);
    await toProgress(user);
    const rep = await screen.findByRole("region", { name: "경과 리포트" });
    expect(within(rep).getByText("다 드신 뒤 7일")).toBeInTheDocument();
    expect(rep.textContent).not.toMatch(/21일째/);
  });

  it("복용 전 기준이 없으면: 제목이 '가장 불편했던 것' 한 번만이고, '나란히 옮겼어요' 없이 '기록이 없어' 한 줄만", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.demo.completePickup({ preset: "tang-2", days: 2, receivedOn: "2026-12-06" }); // 체크 답 없음 · 9일째
    await mock.api.course.submitCheckIn(9, after({ priority: 3 }));
    renderApp({ now: NOW, mock, path: "/progress" });
    const rep = await screen.findByRole("region", { name: "경과 리포트" });
    const pri = within(rep).getByTestId("report-priority");
    expect(pri).toHaveTextContent(/^가장 불편했던 것 0~10/);
    expect(pri.textContent).not.toMatch(/가장 불편한 것/);
    expect(within(rep).queryByText(/나란히 옮겼어요/)).not.toBeInTheDocument();
    expect(within(rep).getByText("복용 전 체크 기록이 없어 다 드신 뒤 답만 보여 드려요.")).toBeInTheDocument();
  });

  it("다 드신 뒤 점검 전에는 언제 오는지만 알린다", async () => {
    const mock = createMemoryMock({ now: NOW });
    mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-12" });
    renderApp({ now: NOW, mock, path: "/progress" });
    expect(await screen.findByText(/다 드신 뒤 점검\(21일째\)에 답하시면 경과 리포트를 보내 드려요/)).toBeInTheDocument();
  });
});

describe("내 기록 막대", () => {
  it("복용 전 · 최근 기록의 불편 합계(0~60, 리포트 표기와 같음)를 막대와 숫자로 보인다", async () => {
    const mock = await onAfterDay();
    await submitAfter(mock, after({}, { K06: { days: 3, intensity: 6 } })); // 합계 3
    renderApp({ now: NOW, mock, path: "/progress" });
    const rec = await screen.findByRole("region", { name: "내 기록" });
    const bars = within(rec).getByRole("img", { name: "불편 합계 복용 전 6점, 9일째 3점 (0~60점, 낮을수록 편함). 점선 칸은 복용 전 점수의 측정 오차 ±4점" });
    expect(within(bars).getByText("복용 전")).toBeInTheDocument();
    expect(within(bars).getByText("9일째")).toBeInTheDocument();
    expect(within(rec).getByTestId("bar-before")).toHaveTextContent("6");
    expect(within(rec).getByTestId("bar-latest")).toHaveTextContent("3");
    expect(within(rec).getByTestId("bar-before").style.width).toBe("10%");
    expect(within(rec).getByTestId("bar-latest").style.width).toBe("5%");
    expect(rec).toHaveTextContent("불편 합계 (15문항 · 0~60)");
    expect(rec.textContent).not.toMatch(VERDICT);
  });

  it("연락 완료 전에는 막대에도 다 드신 뒤 기록이 보이지 않는다 (리포트 보류와 같은 규칙)", async () => {
    const mock = await onAfterDay();
    await submitAfter(mock, after({ loose: true }, { K06: { days: 3, intensity: 6 } })); // 경보 · 합계 3
    const { user } = renderApp({ now: NOW, mock, path: "/progress" });
    const rec = await screen.findByRole("region", { name: "내 기록" });
    expect(within(rec).getByTestId("bar-before")).toHaveTextContent("6");
    expect(within(rec).queryByTestId("bar-latest")).not.toBeInTheDocument();
    expect(within(rec).queryByText("9일째")).not.toBeInTheDocument();
    expect(rec).toHaveTextContent("다 드신 뒤 기록은 약국이 연락드린 뒤 함께 보여 드려요");

    await user.click(screen.getByTestId("demo-contact"));
    expect(await within(screen.getByRole("region", { name: "내 기록" })).findByTestId("bar-latest")).toHaveTextContent("3");
  });

  it("기록이 없으면 원문 빈 상태 글 — '아직 쌓인 경과가 없어요 · 복약을 시작하면 열려요'", async () => {
    const mock = createMemoryMock({ now: NOW });
    renderApp({ now: NOW, mock, path: "/progress" });
    const empty = await screen.findByRole("region", { name: "아직 쌓인 경과가 없어요" });
    expect(empty).toHaveTextContent("복약을 시작하면 열려요");
    expect(empty).toHaveTextContent("복용 중 점검 답과 약국이 보낸 경과 리포트가 여기에 모여요.");
  });
});
