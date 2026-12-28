// 6단계 질문 쓰기 · 접수 (티켓 #140) — 손님이 보고 누르는 것. 크기 · 색은 원문 견주기(e2e compare)가 잰다.
import type { ComponentProps } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { AskView } from "./AskView";
import { AskedView } from "./AskedView";

type Props = ComponentProps<typeof AskView>;
const DISCOMFORTS = [
  { name: "아침 얼굴 붓기", score: 6 },
  { name: "식후 더부룩", score: 0 },
];
const show = (p: Partial<Props> = {}) =>
  render(
    <MemoryRouter>
      <AskView discomforts={DISCOMFORTS} hours="10:30~20:00" onBack={() => {}} onSend={async () => {}} {...p} />
    </MemoryRouter>,
  );
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const title = () => screen.getByRole("heading", { level: 1 });
const box = () => screen.getByRole("textbox", { name: "질문 내용" });

describe("1단계 종류 고르기", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it("119 안내 · 함께 가는 불편과 최근 점수 · 종류 여섯, 고르기 전에는 [다음]이 막힌다", () => {
    show();
    expect(screen.getByText("바로 119").parentElement).toHaveTextContent("숨 차거나 입술 · 목이 부으면 질문 말고 바로 119");
    const carried = screen.getByRole("list", { name: "질문과 함께 가요" });
    expect(within(carried).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["①아침 얼굴 붓기 6", "②식후 더부룩 0"]);
    expect(title()).toHaveTextContent("무엇이 궁금하세요?");
    expect(within(screen.getByRole("group", { name: "무엇이 궁금하세요?" })).getAllByRole("button")).toHaveLength(6);
    expect(button("다음")).toBeDisabled();
  });

  it("점수가 없는 불편은 —", () => {
    show({ discomforts: [{ name: "저녁 다리 붓기", score: null }] });
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("처음 고르면 0.42초 뒤 저절로 2단계로 간다", () => {
    show();
    fireEvent.click(button("복용 방법"));
    expect(button("복용 방법")).toHaveAttribute("aria-pressed", "true");
    wait(419);
    expect(title()).toHaveTextContent("무엇이 궁금하세요?");
    wait(1);
    expect(title()).toHaveTextContent("자주 묻는 문장");
    expect(title()).toContainElement(document.activeElement as HTMLElement);
  });

  it("고른 채 돌아와 다시 고르면 저절로 넘어가지 않고 [다음]으로 간다", () => {
    show({ defaultCategory: "how" });
    fireEvent.click(button("기타"));
    wait(2000);
    expect(title()).toHaveTextContent("무엇이 궁금하세요?");
    fireEvent.click(button("다음"));
    expect(button("리포트를 다시 받고 싶어요")).toBeInTheDocument();
  });

  it("[이전]과 ‹ 는 들어온 탭으로", () => {
    const onBack = vi.fn();
    show({ onBack });
    fireEvent.click(button("이전"));
    fireEvent.click(button("뒤로"));
    expect(onBack).toHaveBeenCalledTimes(2);
  });
});

describe("2단계 질문 쓰기", () => {
  it("예문을 누르면 글 칸이 그 글로 바뀌고, 보내면 종류 · 글이 나간다. 사진 줄은 없다 (사용자 결정 2026-12-22)", async () => {
    const onSend = vi.fn();
    show({ defaultCategory: "how", defaultStep: 2, onSend });
    expect(button("질문 보내기")).toBeDisabled();
    await userEvent.type(box(), "쓰던 글");
    await userEvent.click(button("데워서 먹어야 하나요?"));
    expect(box()).toHaveValue("데워서 먹어야 하나요?");
    expect(button("데워서 먹어야 하나요?")).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText(/사진/)).toBeNull();
    await userEvent.click(button("질문 보내기"));
    expect(onSend).toHaveBeenCalledExactlyOnceWith({ cat: "how", text: "데워서 먹어야 하나요?" });
  });

  it("빈칸만 쓰면 보낼 수 없고, 앞뒤 빈칸은 빼고 보낸다", async () => {
    const onSend = vi.fn();
    show({ defaultCategory: "etc", defaultStep: 2, onSend });
    await userEvent.type(box(), "   ");
    expect(button("질문 보내기")).toBeDisabled();
    await userEvent.type(box(), "영수증 주세요 ");
    await userEvent.click(button("질문 보내기"));
    expect(onSend).toHaveBeenCalledWith({ cat: "etc", text: "영수증 주세요" });
  });

  it("[이전]은 1단계로 — 고른 종류와 글이 남는다", async () => {
    const onBack = vi.fn();
    show({ defaultCategory: "how", defaultStep: 2, onBack });
    await userEvent.type(box(), "두 봉 먹었어요");
    await userEvent.click(button("이전"));
    expect(onBack).not.toHaveBeenCalled();
    expect(button("복용 방법")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("다음"));
    expect(box()).toHaveValue("두 봉 먹었어요");
  });

  it("답변 안내: 보통 2시간, 불편·부작용은 30분", () => {
    const { unmount } = show({ defaultCategory: "how", defaultStep: 2 });
    expect(screen.getByText("10:30~20:00 · 2시간 안에 답해요")).toBeInTheDocument();
    unmount();
    show({ defaultCategory: "side", defaultStep: 2 });
    expect(screen.getByText("불편·부작용 질문은 30분 안에 한약사가 먼저 확인해요. 질문과 답변은 다음 상담에서 함께 봐요.")).toBeInTheDocument();
  });

  it("문 닫은 때 불편·부작용은 30분이라고 하지 않는다", () => {
    show({ defaultCategory: "side", defaultStep: 2, sideLate: true });
    expect(screen.getByText("불편·부작용 질문은 영업시간(10:30~20:00)에 한약사가 먼저 확인해요. 질문과 답변은 다음 상담에서 함께 봐요.")).toBeInTheDocument();
  });
});

describe("접수 화면", () => {
  const asked = (cat: "how" | "side", onHome = () => {}, askedAt = "2026-09-24T14:32:00+09:00", hours = "10:30~20:00") =>
    render(
      <MemoryRouter>
        <AskedView askedAt={askedAt} cat={cat} hours={hours} onHome={onHome} />
      </MemoryRouter>,
    );

  it("답변 시각과 순서, [홈으로]", async () => {
    const onHome = vi.fn();
    asked("how", onHome);
    expect(title()).toHaveTextContent("질문을 받았어요");
    expect(screen.getByText("16:32까지 답변이 알림톡으로 와요.")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "답변 순서" })).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["질문 접수14:32", "한약사 확인2시간 안", "알림톡 답변16:32"]);
    await userEvent.click(button("홈으로"));
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it("불편·부작용은 30분", () => {
    asked("side");
    expect(screen.getByText("15:02까지 답변이 알림톡으로 와요.")).toBeInTheDocument();
    expect(screen.getByText("30분 안")).toBeInTheDocument();
  });

  it("큰 시각은 원문처럼 앞의 0을 뺀다", () => {
    asked("how", undefined, "2026-09-24T07:05:00+09:00", "06:00~20:00");
    expect(screen.getByText("9:05")).toBeInTheDocument();
    expect(screen.getByText("09:05까지 답변이 알림톡으로 와요.")).toBeInTheDocument();
  });

  it("문 닫은 뒤 보내면 내일 몇 시까지인지 알린다", () => {
    asked("how", undefined, "2026-09-24T23:00:00+09:00");
    expect(screen.getByText("내일(9/25) 12:30까지 답변이 알림톡으로 와요.")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "답변 순서" })).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["질문 접수23:00", "한약사 확인내일 10:30부터", "알림톡 답변내일 12:30"]);
  });
});
