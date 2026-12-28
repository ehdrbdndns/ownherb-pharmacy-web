// 6단계 동의 내역 (티켓 #142) — 손님이 보고 누르는 것만 본다. 기대 글은 원문 화면
import { useState } from "react";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { ConsentChanges, Consents } from "../../../rules/stage6/consents";
import { ConsentsView } from "./ConsentsView";

const saved: Consents = { pi: true, health: true, kakao: false, noti: true, track: false, wear: false, mkt: false, hq: false };
const first = { text: "v1.0 동의 (필수 2 · 알림 · AI 미동의) · 네이버 예약" };

function show(onSave = vi.fn(), onBack = vi.fn()) {
  function Live() {
    const [consents, set] = useState(saved);
    const [history, add] = useState<{ at?: string; text: string }[]>([first]);
    const save = (c: ConsentChanges) => {
      onSave(c);
      set({ ...consents, ...c });
      add([{ at: "14:32", text: "본사 제공·공동 이용 · 동의" }, ...history]);
    };
    return <MemoryRouter><ConsentsView consents={consents} history={history} onSave={save} onBack={onBack} /></MemoryRouter>;
  }
  render(<Live />);
  return { onSave, onBack };
}
const row = (name: RegExp) => screen.getByRole("button", { name });
const HQ = /선택 · 본사 제공·공동 이용/;
const NOTI = /선택 · 복약 점검 알림톡 받기/;

it("항목 여덟이 원문 차례로, 필수 둘은 켜진 채 눌리지 않는다. ‹는 뒤로", async () => {
  const { onBack } = show();
  expect(screen.getByText("정보 동의 관리")).toBeInTheDocument();
  expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual([
    "필수 · 개인정보 수집·이용자세히",
    "필수 · 건강정보(민감정보) 수집·이용민감정보자세히",
    "새로 생긴 항목 선택 · 카카오 계정 정보 제공자세히",
    "선택 · 복약 점검 알림톡 받기자세히",
    "새로 생긴 항목 선택 · 점검 응답·질문 기록 저장민감정보자세히",
    "새로 생긴 항목 선택 · 건강 앱 측정값 연동민감정보자세히",
    "새로 생긴 항목 선택 · 광고성 정보 받기 (카카오톡·문자)자세히",
    "새로 생긴 항목 선택 · 본사 제공·공동 이용민감정보이름 · 체크 · 처방 기록을 본사와 오너브 지점이 함께 봐요자세히",
  ]);
  expect(screen.getByText("새로 생긴 항목 5개 · 앞에 점이 있어요")).toBeInTheDocument();
  for (const n of [/필수 · 개인정보/, /필수 · 건강정보/]) {
    expect(row(n)).toBeDisabled();
    expect(row(n)).toHaveAttribute("aria-pressed", "true");
  }
  await userEvent.click(screen.getByRole("button", { name: "뒤로" }));
  expect(onBack).toHaveBeenCalledTimes(1);
});

it("켜기는 바로, 저장을 눌러야 반영된다 → 알림 글 · 기록 2건, 2.2초 뒤 알림이 사라진다", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onSave } = show();
    expect(screen.getByRole("button", { name: "바뀐 것 없어요" })).toBeDisabled();
    await user.click(row(HQ));
    expect(row(HQ)).toHaveAttribute("aria-pressed", "true");
    expect(onSave).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "바꾼 1개 저장" }));
    expect(onSave).toHaveBeenCalledWith({ hq: true });
    expect(screen.getByRole("button", { name: "바뀐 것 없어요" })).toBeDisabled();
    expect(row(HQ)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "바뀐 기록 2건 보기" })).toBeInTheDocument();
    expect(await screen.findByRole("status")).toHaveTextContent("저장했어요 · 통계·알림에 바로 반영돼요");
    act(() => vi.advanceTimersByTime(2300));
    expect(screen.queryByText(/저장했어요/)).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

it("저장에 실패하면 '저장했어요' 대신 까닭을 알리고, 바꾼 것이 남아 다시 저장할 수 있다", async () => {
  const onSave = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error("x")).mockResolvedValue();
  render(<MemoryRouter><ConsentsView consents={saved} history={[first]} onSave={onSave} onBack={() => {}} /></MemoryRouter>);
  await userEvent.click(row(HQ));
  await userEvent.click(screen.getByRole("button", { name: "바꾼 1개 저장" }));
  expect(await screen.findByRole("status")).toHaveTextContent("잠시 문제가 생겼어요. 다시 눌러 주세요");
  expect(row(HQ)).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(screen.getByRole("button", { name: "바꾼 1개 저장" }));
  expect(await screen.findByText(/저장했어요/)).toBeInTheDocument();
  expect(onSave).toHaveBeenCalledTimes(2);
});

it("켜진 것을 끄려면 철회 창: 유지할게요는 그대로, 철회하기는 저장 전 바꾼 1개, 다시 켜면 없음", async () => {
  const { onSave } = show();
  await userEvent.click(row(NOTI));
  const sheet = screen.getByRole("dialog", { name: "복약 점검 알림톡 받기 철회" });
  expect(sheet).toHaveTextContent("점검 질문이 가지 않아요.");
  expect(within(sheet).getByRole("button", { name: "유지할게요" })).toHaveFocus();
  await userEvent.click(within(sheet).getByRole("button", { name: "유지할게요" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(row(NOTI)).toHaveAttribute("aria-pressed", "true");

  await userEvent.click(row(NOTI));
  await userEvent.click(screen.getByRole("button", { name: "철회하기" }));
  expect(row(NOTI)).toHaveAttribute("aria-pressed", "false");
  expect(row(NOTI)).toHaveFocus();
  expect(screen.getByRole("button", { name: "바꾼 1개 저장" })).toBeEnabled();
  expect(onSave).not.toHaveBeenCalled();
  await userEvent.click(row(NOTI));
  expect(screen.getByRole("button", { name: "바뀐 것 없어요" })).toBeDisabled();
});

it("철회 창이 떠 있는 동안에만 안내 두 줄이 보인다 (원문 그대로)", async () => {
  show();
  const help = "필수 항목은 여기서 철회할 수 없어요. 매장이나 전화로 요청하면 처리해요.";
  expect(screen.queryByText(help)).not.toBeInTheDocument();
  await userEvent.click(row(NOTI));
  expect(screen.getByText(help)).toBeInTheDocument();
  expect(screen.getByText(/건강처럼 특별히 조심해 다루는 정보예요/)).toBeInTheDocument();
});

it("자세히 서랍: 네 줄, ✕ · 닫기 · Esc로 닫히고 누른 단추로 돌아온다", async () => {
  show();
  const more = screen.getByRole("button", { name: "건강정보(민감정보) 수집·이용 자세히 보기" });
  await userEvent.click(more);
  const drawer = screen.getByRole("dialog", { name: "건강정보(민감정보) 수집·이용" });
  expect(within(drawer).getAllByRole("term").map((x) => x.textContent)).toEqual(["항목", "목적", "보관", "동의 안 하면"]);
  expect(within(drawer).getAllByRole("definition").map((x) => x.textContent)).toEqual(["증상, 생활습관, 복용 약, 임신·질환·알레르기, 체질 경향", "한약 상담, 조제 안전 확인", "조제기록 보존 기간과 같음 (확인 필요)", "맞춤 조제를 할 수 없고 완제품만 안내해요"]);
  const [x, close] = within(drawer).getAllByRole("button", { name: "닫기" });
  await userEvent.click(x);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await userEvent.click(more);
  await userEvent.click(screen.getAllByRole("button", { name: "닫기" })[1]);
  expect(close).not.toBeInTheDocument();
  await userEvent.click(more);
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(more).toHaveFocus();
});

it("열린 창 안에서만 Tab이 돈다", async () => {
  show();
  await userEvent.click(row(NOTI));
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "철회하기" })).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "유지할게요" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  expect(screen.getByRole("button", { name: "철회하기" })).toHaveFocus();
});

it("바뀐 기록 서랍: 기록이 보인다", async () => {
  show();
  await userEvent.click(screen.getByRole("button", { name: "바뀐 기록 1건 보기" }));
  expect(screen.getByRole("dialog", { name: "바뀐 기록" })).toHaveTextContent(first.text);
});

it("바뀐 기록은 새것부터 여섯까지만 (원문 :6423)", async () => {
  const history = ["일", "이", "삼", "사", "오", "육", "칠"].map((x) => ({ at: "14:32", text: `기록 ${x}` }));
  render(<MemoryRouter><ConsentsView consents={saved} history={history} onSave={() => {}} onBack={() => {}} /></MemoryRouter>);
  await userEvent.click(screen.getByRole("button", { name: "바뀐 기록 6건 보기" }));
  expect(screen.getByText("기록 육")).toBeInTheDocument();
  expect(screen.queryByText("기록 칠")).not.toBeInTheDocument();
});
