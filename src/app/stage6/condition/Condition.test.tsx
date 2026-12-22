// 지금 컨디션 (티켓 #143) — 손님이 보고 누르는 것만 본다. 문구는 원문 그대로 (:60996-61012)
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { demoCustomer, variants } from "../../../demo/stage6/fixtures";
import { Condition, type ConditionProps } from ".";

const setup = (props: Partial<ConditionProps> = {}) => {
  const fns = { onSend: vi.fn<ConditionProps["onSend"]>(async () => {}), onHome: vi.fn(), onProgress: vi.fn() };
  render(<MemoryRouter><Condition discomforts={demoCustomer.discomforts} {...fns} {...props} /></MemoryRouter>);
  return fns;
};
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const rate = (name: string, v: number) => userEvent.click(within(screen.getByRole("radiogroup", { name })).getByRole("radio", { name: String(v) }));

it("불편을 모두 골라야 기록할 수 있고, 기록하면 점수를 보여 준다", async () => {
  const { onSend, onProgress, onHome } = setup();
  expect(screen.getByText("지금 컨디션")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "지금 얼마나 불편하세요?" })).toBeInTheDocument();
  expect(screen.getByText("0 없음 · 10 견디기 힘듦")).toBeInTheDocument();
  expect(screen.getByText("상담 날 9")).toBeInTheDocument();
  await rate("① 아침 얼굴 붓기", 5);
  expect(screen.getByRole("button", { name: "기록하기" })).toBeDisabled();
  await rate("② 식후 더부룩", 0);
  await press("기록하기");
  expect(onSend.mock.calls).toEqual([[{ kind: "condition", scores: [5, 0] }]]);

  expect(await screen.findByRole("heading", { name: "기록했어요" })).toBeInTheDocument();
  expect(document.body).not.toHaveFocus();
  expect(screen.getByText("내 경과 선 끝에 '오늘'로 붙어요 · 한약사도 함께 봐요")).toBeInTheDocument();
  expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual(["①아침 얼굴 붓기5", "②식후 더부룩0"]);
  await press("내 경과 보기");
  expect(onProgress).toHaveBeenCalledTimes(1);
  await press("홈으로");
  await press("뒤로");
  expect(onHome).toHaveBeenCalledTimes(2);
});

it("불편 넷이면 네 줄 모두 답해야 한다", async () => {
  setup({ discomforts: variants.four.discomforts });
  expect(screen.getAllByRole("radiogroup")).toHaveLength(4);
  for (const n of ["① 아침 얼굴 붓기", "② 식후 더부룩", "③ 저녁 다리 붓기"]) await rate(n, 3);
  expect(screen.getByRole("button", { name: "기록하기" })).toBeDisabled();
  await rate("④ 잠들기 어려움", 3);
  expect(screen.getByRole("button", { name: "기록하기" })).toBeEnabled();
});

it("기록에 실패하면 까닭을 알리고 고른 점수가 남는다", async () => {
  setup({ onSend: () => Promise.reject(new Error("x")) });
  await rate("① 아침 얼굴 붓기", 5);
  await rate("② 식후 더부룩", 1);
  await press("기록하기");
  expect(await screen.findByRole("status")).toHaveTextContent("잠시 문제가 생겼어요. 다시 눌러 주세요");
  expect(screen.getByRole("radio", { name: "5", checked: true })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "기록하기" })).toBeEnabled();
});
