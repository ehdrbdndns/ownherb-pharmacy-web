// 6단계 상담 탭 (티켓 #140) — 손님이 보고 누르는 것. 크기 · 색은 원문 견주기(e2e compare)가 잰다.
import type { ComponentProps } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { demoCustomer as d, dosings } from "../../../demo/stage6/fixtures";
import { ConsultView } from "./ConsultView";
import { QuestionsView } from "./QuestionsView";

type Props = ComponentProps<typeof ConsultView>;
const show = (p: Partial<Props> = {}) =>
  render(
    <MemoryRouter>
      <ConsultView prescription={d.prescription} supplyDays={d.supplyDays} dosing={d.dosing} finished={false} pharmacist={d.pharmacist} question={{ ...d.questions[0], askedOn: "9/20" }} store={d.store} onAsk={() => {}} {...p} />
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

const times = () => within(screen.getByRole("list", { name: "드시는 때" })).getAllByRole("listitem").map((x) => [...x.children].map((c) => c.textContent).join(" "));

it("복용법: 하루 몇 번 · 한 번 양 · 먹는 법 · 때마다 정한 시점 · 주의사항과 전화 링크", () => {
  show();
  for (const t of ["하루 2번 · 한 번에 1팩", "데워서 · 냉장 보관", "설사 · 발진 · 속쓰림이 생기면 멈추고 연락 주세요", "다른 약과는 1~2시간 띄워 드세요"]) expect(screen.getByText(t)).toBeInTheDocument();
  expect(times()).toEqual(["아침 식전 30분", "저녁 식후 30분"]);
  expect(screen.getByRole("link", { name: "전화하기" })).toHaveAttribute("href", "tel:0317000000");
  expect(screen.queryByText("다 드셨어요")).not.toBeInTheDocument();
});

it.each([
  ["one", "하루 1번 · 한 번에 1팩", ["아침 빈속 (기상 직후)"]],
  ["three", "하루 3번 · 한 번에 1팩", ["아침 식후 30분", "점심 식후 30분", "저녁 식후 30분"]],
  ["four", "하루 4번 · 한 번에 1팩", ["아침 식전 1시간", "점심 식사 직전", "저녁 식간 (식후 2시간)", "자기 전 잠들기 30분 전"]],
] as const)("하루 한 번 · 세 번 · 네 번: %s", (key, line, rows) => {
  show({ dosing: dosings[key] });
  expect(screen.getByText(line)).toBeInTheDocument();
  expect(times()).toEqual(rows);
});

it("탕이 아닌 약도 정한 복용법을 보인다 — 냉장 보관은 탕만", () => {
  show({ prescription: { ...d.prescription, form: "환" }, dosing: dosings.hwan });
  expect(screen.getByText("맞춤 한약 환")).toBeInTheDocument();
  expect(screen.getByText("하루 3번 · 한 번에 1포")).toBeInTheDocument();
  expect(screen.getByText("미지근한 물과 함께")).toBeInTheDocument();
  expect(screen.queryByText(/냉장 보관/)).not.toBeInTheDocument();
});

it("정한 복용법이 없으면 복약 안내서 안내와 판교점 전화만", () => {
  show({ dosing: null });
  expect(screen.getByText("받으실 때 드린 복약 안내서를 확인해 주세요")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "판교점에 전화하기" })).toHaveAttribute("href", "tel:0317000000");
  expect(screen.queryByText(/^하루 \d번/)).not.toBeInTheDocument();
});

it("다 드신 뒤: '다 드셨어요' → 내 약처방 → 문의 → 접힌 복용법, 누르면 펼쳐진다", async () => {
  show({ finished: true });
  const order = ["다 드셨어요", "내 약처방", "나의 문의 · 한약사 답변", "복용법 · 주의사항 다시 보기"].map((t) => screen.getByText(t));
  order.reduce((a, b) => (expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(), b));
  expect(screen.getByText("이어 드실지 한약사와 상담해요 · 궁금한 점은 아래에 남겨 주세요")).toBeInTheDocument();
  const line = screen.getByText("하루 2번 · 한 번에 1팩");
  expect(line).not.toBeVisible();
  await userEvent.click(order[3]);
  expect(line).toBeVisible();
});

it("답변 완료: 질문 · 답 · 누가 언제", () => {
  show();
  expect(screen.getByText("커피 마셔도 되나요?")).toBeInTheDocument();
  expect(screen.getByText("답변 완료")).toBeInTheDocument();
  expect(screen.getByText(/오후 2시 전까지를 권해요/)).toBeInTheDocument();
  expect(screen.getByText("박○○ 한약사 · 9/20 16:12")).toBeInTheDocument();
});

it("답변 대기: 2시간 안에 답한다고 알린다", () => {
  show({ question: { id: "q", askedOn: "9/25", text: "데워서 먹어야 하나요?" } });
  expect(screen.getByText("답변 대기")).toBeInTheDocument();
  expect(screen.getByText("2시간 안에 답해 드려요")).toBeInTheDocument();
});

it("문의 없음", () => {
  show({ question: null });
  expect(screen.getByText("아직 문의가 없어요 · 2시간 안에 답해 드려요")).toBeInTheDocument();
  expect(screen.queryByText("답변 대기")).not.toBeInTheDocument();
});

describe("지난 질문 (사용자 결정(2026-12-23))", () => {
  it("하나뿐이면 원문 그대로, 더 있으면 [지난 질문 n개 보기] · 안 본 답이 있으면 '새 답변'", async () => {
    const { unmount } = show();
    expect(screen.queryByRole("button", { name: /지난 질문/ })).not.toBeInTheDocument();
    unmount();
    const onPast = vi.fn();
    const again = show({ pastCount: 3, onPast });
    expect(screen.queryByText("새 답변")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "지난 질문 3개 보기" }));
    expect(onPast).toHaveBeenCalledTimes(1);
    again.unmount();
    show({ pastCount: 3, pastNew: true });
    expect(screen.getByRole("button", { name: /^지난 질문 3개 보기\s*새 답변$/ })).toBeInTheDocument();
  });

  it("나의 문의: 물은 날 · 질문 · 답을 새것부터 모두 펼쳐 보인다", async () => {
    const onBack = vi.fn();
    render(
      <MemoryRouter>
        <QuestionsView onBack={onBack} questions={[{ id: "b", askedOn: "9/22", text: "운동은 언제 하나요?", due: "30분 안에" }, { ...d.questions[0], askedOn: "9/20" }]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "나의 문의" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual([
      "9/22답변 대기운동은 언제 하나요?30분 안에 답해 드려요",
      "9/20커피 마셔도 되나요?박○○ 한약사 답변커피는 하루 한 잔, 오후 2시 전까지를 권해요. 복용 직후 1시간은 피해 주세요.",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "뒤로" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

it("영업시간 때문에 2시간 안에 못 답하면 답할 때를 알린다", () => {
  const { unmount } = show({ question: { id: "q", askedOn: "9/25", text: "데워서 먹어야 하나요?", due: "9/25 12:30까지" } });
  expect(screen.getByText("9/25 12:30까지 답해 드려요")).toBeInTheDocument();
  unmount();
  show({ question: null, askLate: true });
  expect(screen.getByText("아직 문의가 없어요 · 10:30~20:00에 답해 드려요")).toBeInTheDocument();
});

it("받은 처방이 없으면 약재 · 복용법 칸이 없다", () => {
  show({ prescription: null, dosing: null, question: null });
  expect(screen.getByText("아직 받은 처방이 없어요")).toBeInTheDocument();
  expect(screen.queryByText("복용법 · 주의사항")).not.toBeInTheDocument();
  expect(screen.queryByText("박○○ 한약사")).not.toBeInTheDocument();
});

it("청록색 [질문 쓰기]", async () => {
  const onAsk = vi.fn();
  show({ onAsk });
  await userEvent.click(screen.getByRole("button", { name: "질문 쓰기" }));
  expect(onAsk).toHaveBeenCalledTimes(1);
});
