// 6단계 내 경과 화면 (티켓 #141): 손님이 보고 듣고 누르는 것. 문구 · 값은 원문 v13.37R을 띄워 잰 것 (stage6-notes/progress.md)
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { CourseAnswer, ReportDiscomfort } from "../../../api/stage6";
import { ProgressView, type ProgressViewProps } from "./ProgressView";

const face: ReportDiscomfort = { name: "아침 얼굴 붓기", pre: 9, consult: 9, bodyId: "0.7.0" };
const belly: ReportDiscomfort = { name: "식후 더부룩", pre: null, consult: 3, bodyId: "2.3.0" };
const check = (day: number, scores: number[], overall: "better" | "same" | "worse", missed?: { day: number; scores: number[] }): CourseAnswer => ({ kind: "check-in", day, scores, overall, safety: { new: false, dia: false, med: false }, ...(missed ? { missed } : {}) });
const all = [check(3, [8, 2], "same"), check(7, [7, 1], "better"), check(21, [6, 0], "better")];

const show = (p: Partial<ProgressViewProps> = {}) =>
  render(
    <MemoryRouter>
      <ProgressView discomforts={[face, belly]} answers={all} checkDays={[3, 7, 21]} supplyDays={14} today={29} onBack={() => {}} {...p} />
    </MemoryRouter>,
  );
const answers = () => within(screen.getByRole("region", { name: "내 경과 답변" }));

it("맨 위: 점검마다 고른 전반 답 · 날 · 한마디", () => {
  show({ notes: { 3: "아직 잘 모르겠어요", 21: "생리통은 확실히 덜해요" } });
  expect(screen.getByRole("heading", { level: 1, name: "내 경과" })).toBeInTheDocument();
  expect(screen.getByText("상담 결과 리포트")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "내 경과 답변" })).toHaveTextContent("내 경과 답변비슷해요3일째아직 잘 모르겠어요편해졌어요7일째편해졌어요다 드신 뒤 7일생리통은 확실히 덜해요");
});

it("점검에 답한 적이 없으면 '아직 점검 답이 없어요' — 리포트와 지도는 그대로 보이고, 첫 점검이 다음 점검이다", () => {
  show({ answers: [], today: 2 });
  expect(answers().getByText("아직 점검 답이 없어요")).toBeInTheDocument();
  expect(screen.getByTestId("hero-after")).toHaveTextContent("상담 후아침 얼굴 붓기9/10전과 같음");
  for (const name of ["3일째 다음 점검", "7일째 아직", "뒤 7일 아직", "① 아침 얼굴 붓기: 상담 전 9, 상담 날 9"]) expect(screen.getByRole("img", { name })).toBeInTheDocument();
});

it("상담 전 손님: 안내 두 줄과 [상담 예약하기]만 보이고, 누르면 예약으로 간다", async () => {
  const onReserve = vi.fn();
  show({ discomforts: [], answers: [], onReserve });
  expect(screen.getByRole("heading", { level: 1, name: "내 경과" })).toBeInTheDocument();
  expect(screen.getByText("아직 상담을 받지 않은 상태예요")).toBeInTheDocument();
  expect(screen.getByText("상담을 받으면 상담 결과 리포트와 경과가 여기에 그대로 보여요")).toBeInTheDocument();
  expect(screen.queryByText("상담 결과 리포트")).not.toBeInTheDocument();
  expect(screen.queryByText("내 경과 답변")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "상담 예약하기" }));
  expect(onReserve).toHaveBeenCalledOnce();
});

it("놓친 점검 · 다음 점검이 다르게 들리고, 놓친 날은 답변 줄에 없다", () => {
  show({ answers: [check(3, [8, 2], "same")], today: 9 });
  for (const name of ["3일째 답함, 비슷해요", "7일째 놓침", "뒤 7일 다음 점검", "① 아침 얼굴 붓기: 상담 전 9, 상담 날 9, 3일째 8"]) expect(screen.getByRole("img", { name })).toBeInTheDocument();
  expect(answers().queryByText("7일째")).not.toBeInTheDocument();
});

it("오늘이 점검 날인데 아직 안 답했으면 원문처럼 놓침으로, 그 뒤가 다음 점검이다", () => {
  show({ answers: [check(3, [8, 2], "same")], today: 7 });
  expect(screen.getByRole("img", { name: "7일째 놓침" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "뒤 7일 다음 점검" })).toBeInTheDocument();
});

it("놓친 점검을 나중에 채우면 원문처럼 '비슷해요'로 보이고 지도에 점수가 이어진다", () => {
  show({ answers: [check(7, [7, 1], "worse", { day: 3, scores: [8, 2] })], today: 8 });
  expect(screen.getByRole("region", { name: "내 경과 답변" })).toHaveTextContent("내 경과 답변비슷해요3일째불편해졌어요7일째");
  expect(screen.getByRole("img", { name: "② 식후 더부룩: 상담 날 3, 3일째 2, 7일째 1" })).toBeInTheDocument();
});

it("불편 넷: 줄마다 점수를 화면 읽기로 들을 수 있고, 상담에서 새로 정한 불편은 상담 날부터다", () => {
  const legs: ReportDiscomfort = { name: "저녁 다리 붓기", pre: 9, consult: 8, bodyId: "5.0.0" };
  const sleep: ReportDiscomfort = { name: "잠들기 어려움", pre: null, consult: 5, bodyId: null };
  show({ discomforts: [face, belly, legs, sleep], answers: [check(3, [8, 2, 7, 4], "same")], today: 5 });
  for (const name of ["① 아침 얼굴 붓기: 상담 전 9, 상담 날 9, 3일째 8", "② 식후 더부룩: 상담 날 3, 3일째 2", "③ 저녁 다리 붓기: 상담 전 9, 상담 날 8, 3일째 7", "④ 잠들기 어려움: 상담 날 5, 3일째 4"]) expect(screen.getByRole("img", { name })).toBeInTheDocument();
});

it("첫 불편을 상담에서 새로 정했으면 상담 전 쪽은 비고 '전과 같음'도 없다", () => {
  show({ discomforts: [belly], answers: [], today: 2 });
  expect(screen.getByTestId("hero-before")).toBeEmptyDOMElement();
  expect(screen.getByTestId("hero-after")).toHaveTextContent(/^상담 후식후 더부룩3\/10$/);
});

it("점수가 오르든 내리든 좋아졌다 · 나빠졌다는 판정이 없다", () => {
  const { container } = show({ answers: [check(3, [10, 6], "worse"), check(7, [2, 0], "better")], today: 8 });
  expect(container.textContent).not.toMatch(/좋아|나빠|나아|호전|악화|개선/);
});

it("키보드: 로고 → ‹ → 아래 탭 순서로 가고, ‹ 를 Enter로 누르면 돌아간다", async () => {
  const onBack = vi.fn();
  show({ onBack });
  await userEvent.tab(); // 로고
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "뒤로" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(onBack).toHaveBeenCalledOnce();
  await userEvent.tab();
  expect(screen.getByRole("link", { name: "홈" })).toHaveFocus();
  expect(screen.getByRole("link", { name: "내 경과" })).toHaveAttribute("aria-current", "page");
});
