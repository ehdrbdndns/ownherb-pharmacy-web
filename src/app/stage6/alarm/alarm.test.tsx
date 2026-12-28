// 복용 시간 알림 — 가짜 서버를 붙인 앱 전체에서 손님이 보고 누르는 것만 본다. 시각 셈은 rules/stage6/alarm.test.ts
import { screen, waitFor, within } from "@testing-library/react";
import type { PickupInput } from "../../../mock";
import { linkedMock } from "../../../test/onboard";
import { renderApp } from "../../../test/renderApp";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
async function open(p: Partial<PickupInput> = {}, today = 1, prepare?: (mock: ReturnType<typeof linkedMock>) => void) {
  const mock = linkedMock({ now: NOW });
  mock.demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-14", ...p });
  mock.demo.advanceDays(today - 1);
  prepare?.(mock);
  const app = renderApp({ mock, path: "/me/alarm" });
  await screen.findByRole("heading", { level: 1, name: "복용 시간 알림" });
  return { ...app, mock, saved: async () => (await mock.api.course.info())!.alarm };
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const time = (label: string) => within(screen.getByRole("group", { name: `${label} 시각` })).getByRole("status").textContent;
const power = () => screen.getByRole("switch", { name: "알림 받기" });

it("내 정보에서 들어가고, 처음에는 꺼져 있다. 켜면 내 정보 줄에 시각이 보인다", async () => {
  const { user, container } = await open();
  expect(power()).not.toBeChecked();
  expect([time("아침"), time("저녁")]).toEqual(["07:30", "19:30"]);
  expect(container).toHaveTextContent("켜면 12/27까지 와요");
  await user.click(power());
  expect(container).toHaveTextContent("남은 14일 · 12/27까지 와요");
  await user.click(button("뒤로"));
  expect(await screen.findByRole("button", { name: /복용 시간 알림.*켜짐/ })).toHaveTextContent("카카오톡 · 아침 07:30 · 저녁 19:30");
  await user.click(button(/복용 시간 알림/));
  expect(await screen.findByRole("switch", { name: "알림 받기" })).toBeChecked();
});

it("±10분. 바꾼 때만 '직접 바꿈'과 정한 때가 보이고, 식사 시각을 바꾸면 직접 바꾸지 않은 때만 따라간다", async () => {
  const { user, saved } = await open();
  await user.click(button("아침 10분 늦추기"));
  await user.click(button("아침 10분 늦추기"));
  expect(time("아침")).toBe("07:50");
  expect(screen.getByText("직접 바꿈 · 정한 때 07:30")).toBeInTheDocument();
  await user.click(button(/바꾸기/));
  await user.click(button("아침 식사 10분 앞당기기"));
  await user.click(button("저녁 식사 10분 늦추기"));
  await user.click(button("다 됐어요"));
  expect([time("아침"), time("저녁")]).toEqual(["07:50", "19:40"]);
  expect(screen.getByText("직접 바꿈 · 정한 때 07:20")).toBeInTheDocument();
  await waitFor(async () => expect(await saved()).toMatchObject({ manual: { 아침: "07:50" }, meals: { breakfast: "07:50", dinner: "19:10" } }));
});

it("앱 알림을 누르면 안내가 뜨고 카카오톡이 그대로다", async () => {
  const { user, saved } = await open();
  await user.click(button("앱 알림"));
  expect(screen.getByText(/앱 알림은 아직 준비하고 있어요/)).toBeInTheDocument();
  expect(button("카카오톡 알림톡")).toHaveAttribute("aria-pressed", "true");
  expect(await saved()).toBeNull();
});

it("보호자 등록: 이름 · 관계 · 번호 · 동의가 모두 있어야 한다. 틀리면 까닭이 보인다. 뒤에는 이름과 관계만 보인다", async () => {
  const { user, saved, container } = await open();
  await user.click(button("보호자 등록"));
  await user.click(button("등록하기"));
  expect(screen.getAllByRole("alert").map((x) => x.textContent)).toEqual(["이름을 넣어 주세요", "관계를 넣어 주세요 (예: 딸)", "휴대폰 번호를 넣어 주세요", "동의를 체크해야 등록할 수 있어요"]);
  expect(screen.getByLabelText("이름")).toHaveFocus();
  await user.type(screen.getByLabelText("이름"), "김○○");
  await user.type(screen.getByLabelText("관계"), "딸");
  await user.type(screen.getByLabelText("휴대폰 번호"), "0101234");
  await user.click(screen.getByRole("checkbox", { name: "보호자께 제 복용 시간을 알리는 데 동의해요" }));
  expect(screen.getAllByRole("alert").map((x) => x.textContent)).toEqual(["휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)"]);
  await user.clear(screen.getByLabelText("휴대폰 번호"));
  await user.type(screen.getByLabelText("휴대폰 번호"), "01000007710");
  await user.click(button("등록하기"));
  expect(button("보호자 · 김○○ (딸)")).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(/한 번 더 누르면 바꾸거나 지울 수 있어요/)).toBeInTheDocument();
  expect(container).toHaveTextContent("보호자께 · 아침 07:30 알림");
  expect(container).not.toHaveTextContent("7710");
  await waitFor(async () => expect(await saved()).toMatchObject({ to: "guardian", guardian: { name: "김○○", relation: "딸", phone: "01000007710", agreedAt: NOW.toISOString() } }));

  // 바꾸기: 앞 번호는 보여 주지 않고, 비워 두면 그대로
  await user.click(button(/^보호자 · 김○○/));
  expect(screen.getByLabelText("휴대폰 번호")).toHaveValue("");
  await user.clear(screen.getByLabelText("관계"));
  await user.type(screen.getByLabelText("관계"), "며느리");
  await user.click(screen.getByRole("checkbox"));
  await user.click(button("바꾸기"));
  await waitFor(async () => expect((await saved())!.guardian).toMatchObject({ relation: "며느리", phone: "01000007710" }));

  // 지우면 본인으로
  await user.click(button(/^보호자 · 김○○/));
  await user.click(button("보호자 지우기"));
  expect(button("본인")).toHaveAttribute("aria-pressed", "true");
  expect(button("보호자 등록")).toBeInTheDocument();
  await waitFor(async () => expect(await saved()).toMatchObject({ to: "self", guardian: null }));
});

it("카카오톡 미리 보기: 단추를 눌러도 기록되지 않고, Esc로 닫힌다", async () => {
  const { user, mock } = await open();
  await user.click(button(/카카오톡으로 오는 모양 보기/));
  const chat = screen.getByRole("dialog", { name: "카카오톡으로 오는 모양 미리 보기" });
  expect(chat).toHaveTextContent("오너브 현대백화점 판교점");
  expect(chat).toHaveTextContent("2026년 12월 14일");
  expect(chat).toHaveTextContent("김지수님, 신청하신 복용 시간 알림이에요.");
  await user.click(within(chat).getByRole("button", { name: "먹었어요 기록하기" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText(/미리 보기라 기록되지 않아요/)).toBeInTheDocument();
  expect((await mock.api.course.info())!.intake).toEqual([]);
  await user.click(button(/카카오톡으로 오는 모양 보기/));
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(button(/카카오톡으로 오는 모양 보기/)).toHaveFocus();
});

it("먹었어요 · 답 없음 횟수, 다 드신 뒤에는 쉰다고 알린다", async () => {
  const { user, container } = await open({}, 20, (mock) => mock.demo.fillIntake());
  expect(container).toHaveTextContent("14일 기록 · 먹었어요 26 / 28번 · 답 없음 2번");
  await user.click(power());
  expect(container).toHaveTextContent("약을 다 드셔서 지금은 쉬어요 · 다음 약부터 이 시각으로 와요");
});

it("복용법이 없으면 켤 수 없고 까닭이 보인다", async () => {
  const { container } = await open({ noDosing: true });
  expect(power()).toBeDisabled();
  expect(container).toHaveTextContent("한약사가 복용법을 정하면 켤 수 있어요");
});

it("저장하지 못하면 앞의 값으로 되돌리고 알린다. 다시 누르면 된다", async () => {
  const { user, saved } = await open({}, 1, (mock) => mock.demo.failNextSettings());
  await user.click(power());
  await waitFor(() => expect(power()).not.toBeChecked());
  expect(screen.getByText(/다시/)).toBeInTheDocument();
  expect(await saved()).toBeNull();
  await user.click(power());
  await waitFor(async () => expect((await saved())?.on).toBe(true));
  expect(power()).toBeChecked();
});
