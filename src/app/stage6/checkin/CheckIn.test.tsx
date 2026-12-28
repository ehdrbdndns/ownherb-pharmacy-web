// 점검 화면 (티켓 #143) — 손님이 보고 누르는 것만 본다. 문구는 원문 글자 그대로 (:60669-60687 · :60719-60730).
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { ApiError } from "../../../api/errors";
import { demoCustomer, variants } from "../../../demo/stage6/fixtures";
import { CheckIn, CheckInAlertsOff, type CheckInProps } from ".";

const setup = (props: Partial<CheckInProps> = {}) => {
  const onSend = vi.fn<CheckInProps["onSend"]>(async () => ({ contact: false }));
  const onHome = vi.fn();
  render(
    <MemoryRouter>
      <CheckIn day={7} stage="중간 점검" discomforts={demoCustomer.discomforts} last={{ day: 3, scores: [8, 3] }} missed={null} dosing={demoCustomer.dosing} askPregnancy={false} onSend={onSend} onHome={onHome} {...props} />
    </MemoryRouter>,
  );
  return { onSend: props.onSend ? vi.mocked(props.onSend) : onSend, onHome };
};
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => userEvent.click(button(name));
const choose = (name: string) => userEvent.click(screen.getByRole("radio", { name }));
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const score = async (v: number) => {
  await choose(String(v));
  await press("다음");
};
/** 전반 답 → 정한 때 답 → 안전 확인 */
const answerTwo = async (overall: string, onTime = "대체로 그랬어요") => {
  await choose(overall);
  await press("다음");
  await choose(onTime);
  await press("다음");
};
const toSafety = async (overall = "편해졌어요") => {
  await score(7);
  await score(2);
  await answerTwo(overall);
};
const yesNo = (question: string, name: "예" | "아니요") => userEvent.click(within(screen.getByRole("radiogroup", { name: question })).getByRole("radio", { name }));

it("리포트 불편마다 0~10 → 전반 답 → 안전 확인 → 보내기. 보낸 답은 설계서의 답 모양 그대로", async () => {
  const { onSend, onHome } = setup();
  expect(screen.getByText("7일째 · 중간 점검")).toBeInTheDocument();
  expect(title()).toBe("① 아침 얼굴 붓기, 오늘은 얼마나 불편했나요?");
  expect(screen.getByText("3일째에는 10점 중 8점이었어요")).toBeInTheDocument();
  expect(screen.getByRole("progressbar", { name: "상담 때 정한 불편" })).toHaveAttribute("aria-valuetext", "5 가운데 1");
  expect(button("다음")).toBeDisabled();
  await score(7);
  expect(title()).toBe("② 식후 더부룩, 오늘은 얼마나 불편했나요?");
  expect(screen.getByText("3일째에는 10점 중 3점이었어요")).toBeInTheDocument();
  await score(2);
  expect(title()).toBe("지난 점검 뒤로 전체적으로 어떠세요?");
  expect(screen.getByText("한약사가 이 답을 보고 경과를 살펴봐요")).toBeInTheDocument();
  expect(button("다음")).toBeDisabled();
  await choose("편해졌어요");
  await press("다음");
  expect(title()).toBe("정해진 때에 챙겨 드셨나요?");
  expect(screen.getByText("정한 때 · 아침 식전 30분 · 저녁 식후 30분")).toBeInTheDocument();
  expect(screen.getByRole("progressbar", { name: "복용" })).toHaveAttribute("aria-valuetext", "5 가운데 4");
  expect(button("다음")).toBeDisabled();
  await choose("가끔 달랐어요");
  await press("다음");
  expect(title()).toBe("안전 확인");
  expect(screen.getByText("지난 점검 뒤로 해당하는 일이 있으면 '예'를 눌러 주세요")).toBeInTheDocument();
  expect(button("보내기")).toBeDisabled();
  await press("모두 아니요");
  await press("보내기");
  expect(onSend.mock.calls).toEqual([[{ kind: "check-in", day: 7, scores: [7, 2], overall: "better", onTime: "sometimes-off", safety: { new: false, dia: false, med: false } }]]);

  expect(await screen.findByRole("heading", { name: "답변 고마워요" })).toBeInTheDocument();
  expect(screen.getByText("한약사가 확인하고 경과 리포트에 담아 드려요.")).toBeInTheDocument();
  expect(screen.getByText("상담 날 9 → 오늘 7")).toBeInTheDocument();
  expect(screen.getByText("상담 날 3 → 오늘 2")).toBeInTheDocument();
  expect(screen.getByText("고르신 답 · 편해졌어요")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "보내기" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "뒤로" })).not.toBeInTheDocument();
  await press("홈으로");
  expect(onHome).toHaveBeenCalledTimes(1);
});

it("첫 점검: 지난 답 대신 상담 날 점수, 제목은 '첫 점검', '지난 점검' 대신 '약을 드신 뒤로'", async () => {
  setup({ day: 3, stage: "첫 반응", last: null });
  expect(screen.getByText("3일째 · 첫 점검")).toBeInTheDocument();
  expect(title()).toBe("① 아침 얼굴 붓기, 오늘은 얼마나 불편했나요?");
  expect(screen.getByText("상담 날에는 10점 중 9점이었어요")).toBeInTheDocument();
  await score(7);
  await score(2);
  expect(title()).toBe("약을 드신 뒤로 전체적으로 어떠세요?");
  await answerTwo("비슷해요");
  expect(screen.getByText("약을 드신 뒤로 해당하는 일이 있으면 '예'를 눌러 주세요")).toBeInTheDocument();
});

it("앞 점검을 놓쳤으면 그때 점수도 불편마다 묻고 함께 보낸다", async () => {
  const { onSend } = setup({ last: null, missed: 3 });
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "7 가운데 1");
  await score(7);
  await score(2);
  expect(title()).toBe("① 아침 얼굴 붓기, 3일째 무렵에는 얼마나 불편했나요?");
  expect(screen.getByText("3일째 점검에 답하지 않으셨어요. 기억나는 만큼만 눌러 주세요")).toBeInTheDocument();
  expect(button("다음")).toBeDisabled();
  await score(8);
  await score(0);
  await answerTwo("비슷해요");
  await press("모두 아니요");
  await press("보내기");
  expect(onSend).toHaveBeenCalledWith({ kind: "check-in", day: 7, scores: [7, 2], overall: "same", onTime: "mostly", safety: { new: false, dia: false, med: false }, missed: { day: 3, scores: [8, 0] } });
});

it("불편 하나면 4단계", () => {
  setup({ discomforts: variants.one.discomforts });
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "4 가운데 1");
});

it("정한 복용법이 없으면 '정한 때' 줄 없이 묻는다", async () => {
  setup({ dosing: null });
  await score(7);
  await score(2);
  await choose("편해졌어요");
  await press("다음");
  expect(title()).toBe("정해진 때에 챙겨 드셨나요?");
  expect(screen.queryByText(/정한 때 ·/)).not.toBeInTheDocument();
});

it("안전 확인: 하나라도 빠지면 못 보낸다. 임신 가능성은 대상에게만 묻는다", async () => {
  const { onSend } = setup({ askPregnancy: true });
  await toSafety();
  expect(screen.getByText("'예'라면 바로 복용을 멈춰 주세요. 한약사에게 연락이 가요")).toBeInTheDocument();
  await yesNo("새로 생긴 이상 증상이 있었나요?", "아니요");
  await yesNo("하루 3번 이상 묽은 변을 본 날이 있었나요?", "예");
  await yesNo("새로 먹기 시작한 약 · 건강기능식품이 있나요?", "아니요");
  expect(button("보내기")).toBeDisabled();
  await yesNo("생리 예정일이 지났거나 임신 가능성이 생겼나요?", "아니요");
  expect(button("모두 아니요")).toHaveAttribute("aria-pressed", "false");
  await press("보내기");
  expect(onSend.mock.calls[0][0]).toMatchObject({ safety: { new: false, dia: true, med: false, pg: false } });
});

it("대상이 아니면 임신 질문이 없다", async () => {
  setup();
  await toSafety();
  expect(screen.getAllByRole("radiogroup")).toHaveLength(3);
  expect(screen.queryByText(/임신/)).not.toBeInTheDocument();
});

it("서버가 연락 필요라고 하면 '오늘 안에 직접 연락'을 보인다", async () => {
  setup({ onSend: vi.fn(async () => ({ contact: true })) });
  await toSafety("불편해졌어요");
  await press("모두 아니요");
  await press("보내기");
  expect(await screen.findByText("한약사가 오늘 안에 직접 연락드릴게요.")).toBeInTheDocument();
  expect(screen.getByText("고르신 답 · 불편해졌어요")).toBeInTheDocument();
});

it("처음 고르면 저절로 다음, 돌아가서 고친 답은 넘어가지 않는다", async () => {
  setup();
  await choose("7");
  await waitFor(() => expect(title()).toMatch(/^② 식후 더부룩/));
  await press("이전");
  expect(screen.getByRole("radio", { name: "7" })).toBeChecked();
  await choose("5");
  await new Promise((r) => setTimeout(r, 600));
  expect(title()).toMatch(/^① 아침 얼굴 붓기/);
  await press("다음");
  expect(title()).toMatch(/^② 식후 더부룩/);
});

it("키보드: 화살표로 고르는 동안에는 넘어가지 않고, 다음을 누르면 새 질문에서 이어진다", async () => {
  setup();
  screen.getByRole("radio", { name: "0" }).focus();
  await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
  await new Promise((r) => setTimeout(r, 600));
  expect(title()).toMatch(/^① 아침 얼굴 붓기/);
  expect(screen.getByRole("radio", { name: "3" })).toBeChecked();
  button("다음").focus();
  await userEvent.keyboard("{Enter}");
  expect(title()).toMatch(/^② 식후 더부룩/);
  await userEvent.tab();
  expect(screen.getByRole("radio", { name: "0" })).toHaveFocus();
});

it("첫 화면의 이전 · 어디서나 ‹ 는 홈으로", async () => {
  const { onHome } = setup();
  await press("이전");
  await score(7);
  await press("뒤로");
  expect(onHome).toHaveBeenCalledTimes(2);
});

it("보내는 동안 두 번 보내지 않고, 실패하면 까닭을 알리고 답이 남는다", async () => {
  let fail = (_: Error) => {};
  const onSend = vi.fn(() => new Promise<{ contact: boolean }>((_, no) => (fail = no)));
  setup({ onSend });
  await toSafety();
  await press("모두 아니요");
  await press("보내기");
  expect(button("보내기")).toBeDisabled();
  await press("보내기");
  expect(onSend).toHaveBeenCalledTimes(1);
  fail(new ApiError("conflict", "이미 답한 점검이에요"));
  expect(await screen.findByRole("status")).toHaveTextContent("이미 답한 점검이에요");
  expect(button("모두 아니요")).toHaveAttribute("aria-pressed", "true");
  expect(button("보내기")).toBeEnabled();
});

it("보낸 뒤 초점이 결과로 옮겨 간다", async () => {
  setup();
  await toSafety();
  await press("모두 아니요");
  await press("보내기");
  await screen.findByText("답변 고마워요");
  expect(document.body).not.toHaveFocus();
  expect(document.activeElement).toHaveTextContent("답변 고마워요");
});

it("점검 알림을 끈 손님: 점검 대신 안내, 이전 · ‹ 는 홈으로, [지금 컨디션 남기기]는 지금 컨디션으로", async () => {
  const onHome = vi.fn();
  const onCondition = vi.fn();
  render(<MemoryRouter><CheckInAlertsOff day={7} stage="중간 점검" onHome={onHome} onCondition={onCondition} /></MemoryRouter>);
  expect(title()).toBe("점검 알림이 꺼져 있어요");
  expect(screen.getByText("그래서 복용 중 점검과 경과 리포트를 보내지 않아요. 내 정보에서 '점검 알림 받기'를 켜면 다음 점검부터 함께 볼 수 있어요.")).toBeInTheDocument();
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  expect(button("지금 컨디션 남기기")).not.toHaveAttribute("data-ready"); // 켜진 모양이 아니다
  await press("이전");
  await press("뒤로");
  expect(onHome).toHaveBeenCalledTimes(2);
  expect(onCondition).not.toHaveBeenCalled();
  await press("지금 컨디션 남기기");
  expect(onCondition).toHaveBeenCalledTimes(1);
  expect(onHome).toHaveBeenCalledTimes(2);
});
