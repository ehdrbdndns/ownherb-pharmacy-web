// 6단계 상담 탭 (티켓 #140) — 손님이 보고 누르는 것. 크기 · 색은 원문 견주기(e2e compare)가 잰다.
import type { ComponentProps } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { demoCustomer as d } from "../../../demo/stage6/fixtures";
import { ConsultView } from "./ConsultView";

type Props = ComponentProps<typeof ConsultView>;
const show = (p: Partial<Props> = {}) =>
  render(
    <MemoryRouter>
      <ConsultView prescription={d.prescription} supplyDays={d.supplyDays} dose={{ times: "하루 2번", when: "아침 · 저녁 식후 30분" }} pharmacist={d.pharmacist} questions={d.questions} store={d.store} onAsk={() => {}} {...p} />
    </MemoryRouter>,
  );

it("내 약처방: 처방 이름 대신 '맞춤 한약' · 제형 · 조제일 · 일수 · 한약사", () => {
  show();
  expect(screen.getByRole("heading", { level: 1, name: "상담" })).toBeInTheDocument();
  expect(screen.getByText("맞춤 한약 탕")).toBeInTheDocument();
  expect(screen.getByText("8/27 조제 · 14일치 · 박○○ 한약사")).toBeInTheDocument();
});

it("약재를 펼치면 늘린 약재에 ↑, 다시 누르면 접힌다", async () => {
  show();
  expect(screen.queryByText("천궁")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "약재 6가지 보기", expanded: false }));
  expect(screen.getAllByRole("listitem").slice(0, 6).map((x) => x.textContent)).toEqual(["당귀 ↑", "천궁", "백작약", "복령", "백출", "택사"]);
  await userEvent.click(screen.getByRole("button", { name: "약재 6가지 접기", expanded: true }));
  expect(screen.queryByText("천궁")).not.toBeInTheDocument();
});

it("탕: 복용법 · 주의사항과 전화 링크", () => {
  show();
  for (const t of ["하루 2번", "아침 · 저녁 식후 30분", "1팩 100ml", "냉장 보관 · 데워 드세요", "설사 · 발진 · 속쓰림이 생기면 멈추고 연락 주세요", "다른 약과는 1~2시간 띄워 드세요"]) expect(screen.getByText(t)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "전화하기" })).toHaveAttribute("href", "tel:0317000000");
});

it("탕이 아니면 복약 안내서 안내와 판교점 전화만", () => {
  show({ prescription: { ...d.prescription, form: "환" } });
  expect(screen.getByText("맞춤 한약 환")).toBeInTheDocument();
  expect(screen.getByText("받으실 때 드린 복약 안내서를 확인해 주세요")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "판교점에 전화하기" })).toHaveAttribute("href", "tel:0317000000");
  expect(screen.queryByText("하루 2번")).not.toBeInTheDocument();
});

it("답변 완료: 질문 · 답 · 누가 언제", () => {
  show();
  expect(screen.getByText("커피 마셔도 되나요?")).toBeInTheDocument();
  expect(screen.getByText("답변 완료")).toBeInTheDocument();
  expect(screen.getByText(/오후 2시 전까지를 권해요/)).toBeInTheDocument();
  expect(screen.getByText("박○○ 한약사 · 9/20 16:12")).toBeInTheDocument();
});

it("답변 대기: 2시간 안에 답한다고 알린다", () => {
  show({ questions: [{ id: "q", text: "데워서 먹어야 하나요?" }] });
  expect(screen.getByText("답변 대기")).toBeInTheDocument();
  expect(screen.getByText("2시간 안에 답해 드려요")).toBeInTheDocument();
});

it("문의 없음", () => {
  show({ questions: [] });
  expect(screen.getByText("아직 문의가 없어요 · 2시간 안에 답해 드려요")).toBeInTheDocument();
  expect(screen.queryByText("답변 대기")).not.toBeInTheDocument();
});

describe("지난 질문 목록 (사용자 결정(2026-12-23))", () => {
  const ask = (n: number) => ({ id: `q${n}`, text: `${n}번째 질문`, answer: { by: "박 한약사", at: `9/2${n} 10:00`, text: `${n}번째 답` } });
  const older = (name: RegExp) => screen.getByRole("button", { name });

  it("새 질문은 펼쳐 있고, 지난 질문은 접혀 있다가 누르면 답이 펼쳐지고 다시 누르면 접힌다", async () => {
    show({ questions: [{ id: "q3", text: "3번째 질문" }, ask(2), ask(1)] });
    expect(within(screen.getByRole("list", { name: "나의 문의" })).getAllByRole("listitem").map((x) => x.textContent)).toEqual([
      expect.stringMatching(/^3번째 질문답변 대기2시간 안에 답해 드려요$/),
      expect.stringMatching(/^2번째 질문답변 완료/),
      expect.stringMatching(/^1번째 질문답변 완료/),
    ]);
    expect(screen.queryByText("2번째 답")).not.toBeInTheDocument();
    await userEvent.click(older(/^2번째 질문/));
    expect(older(/^2번째 질문/)).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("2번째 답")).toBeInTheDocument();
    expect(screen.getByText("박 한약사 · 9/22 10:00")).toBeInTheDocument();
    expect(screen.queryByText("1번째 답")).not.toBeInTheDocument();
    await userEvent.click(older(/^2번째 질문/));
    expect(screen.queryByText("2번째 답")).not.toBeInTheDocument();
  });

  it("셋까지 보이고, 넷부터는 [이전 질문 n개 더 보기]로 모두 본다", async () => {
    const { unmount } = show({ questions: [ask(3), ask(2), ask(1)] });
    expect(screen.queryByRole("button", { name: /더 보기/ })).not.toBeInTheDocument();
    unmount();
    show({ questions: [ask(5), ask(4), ask(3), ask(2), ask(1)] });
    expect(screen.queryByText("2번째 질문")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "이전 질문 2개 더 보기" }));
    expect(within(screen.getByRole("list", { name: "나의 문의" })).getAllByRole("listitem")).toHaveLength(5);
    expect(screen.queryByRole("button", { name: /더 보기/ })).not.toBeInTheDocument();
    expect(older(/^2번째 질문/)).toHaveFocus(); // 없어진 단추 대신 새로 나온 첫 질문에서 키보드가 이어진다
  });

  it("질문이 하나면 누를 것 없이 그대로", () => {
    show();
    expect(screen.queryByRole("button", { name: /커피/ })).not.toBeInTheDocument();
  });
});

it("영업시간 때문에 2시간 안에 못 답하면 답할 때를 알린다", () => {
  const { unmount } = show({ questions: [{ id: "q", text: "데워서 먹어야 하나요?", due: "9/25 12:30까지" }] });
  expect(screen.getByText("9/25 12:30까지 답해 드려요")).toBeInTheDocument();
  unmount();
  show({ questions: [], askLate: true });
  expect(screen.getByText("아직 문의가 없어요 · 10:30~20:00에 답해 드려요")).toBeInTheDocument();
});

it("받은 처방이 없으면 약재 · 복용법 칸이 없다", () => {
  show({ prescription: null, questions: [] });
  expect(screen.getByText("아직 받은 처방이 없어요")).toBeInTheDocument();
  expect(screen.queryByText("복용법 · 주의사항")).not.toBeInTheDocument();
  expect(screen.queryByText("박○○ 한약사")).not.toBeInTheDocument();
});

it("금색 [질문 쓰기]", async () => {
  const onAsk = vi.fn();
  show({ onAsk });
  await userEvent.click(screen.getByRole("button", { name: "질문 쓰기" }));
  expect(onAsk).toHaveBeenCalledTimes(1);
});
