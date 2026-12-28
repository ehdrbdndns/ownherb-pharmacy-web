// 6단계 내 정보 탭 (티켓 #142) — 손님이 보고 누르는 것만 본다. 기대 글은 원문 화면
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { MeView, type MeViewProps } from "./MeView";

const noop = () => {};
const base: MeViewProps = {
  name: "최○○", phoneLast4: "3333", age: 52, store: { name: "현대백화점 판교점 지하 1층", branch: "판교점", hours: "10:30~20:00", tel: "0317000000" }, pharmacist: "박○○", firstVisit: "2026-08-27",
  alarm: { on: true, note: "카카오톡 · 아침 07:30 · 저녁 19:30" }, onOpenAlarm: noop,
  alerts: true, bigText: false, healthApp: false, onAlerts: noop, onBigText: noop, onHealthApp: noop, onOpenConsents: noop,
};
const show = (p: Partial<MeViewProps> = {}) => render(<MemoryRouter><MeView {...base} {...p} /></MemoryRouter>);

it("알림 줄 · 켜기 셋 · 전화 · 내 정보 두 줄 · 동의 내역이 원문 차례로 보인다", () => {
  const { container } = show();
  const text = container.querySelector(".s6-body")!.textContent!;
  const order = ["내 정보", "복용 시간 알림", "카카오톡 · 아침 07:30 · 저녁 19:30", "켜짐 ›", "점검 알림 받기", "점검 날 저녁 알림톡", "글자 크게 보기", "건강 앱 연결", "연결 안 함", "판교점에 전화하기", "10:30~20:00 · 한약사가 받아요", "최○○휴대폰 끝 3333 · 52세", "현대백화점 판교점 지하 1층 · 박○○ 한약사 · 첫 상담 8/27", "동의 내역"];
  const at = order.map((t) => text.indexOf(t));
  expect(at).not.toContain(-1);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(screen.getByRole("link", { name: /판교점에 전화하기/ })).toHaveAttribute("href", "tel:0317000000");
});

it("나이를 모르면 전화 끝자리만 보인다", () => {
  const { container } = show({ age: null });
  expect(container).toHaveTextContent("최○○휴대폰 끝 3333현대백화점");
});

it("복용 시간 알림 줄: 꺼져 있으면 꺼짐, 누르면 알림 화면으로", async () => {
  const open = vi.fn();
  show({ alarm: { on: false, note: "꺼짐" }, onOpenAlarm: open });
  const row = screen.getByRole("button", { name: /복용 시간 알림/ });
  expect(row).toHaveTextContent("꺼짐 ›");
  await userEvent.click(row);
  expect(open).toHaveBeenCalledTimes(1);
});

it("켜기는 누르는 즉시 바뀐다 (키보드 포함), 건강 앱은 켜면 설명이 바뀐다", async () => {
  function Live() {
    const [v, set] = useState({ alerts: true, bigText: false, healthApp: false });
    return <MemoryRouter><MeView {...base} {...v} onAlerts={(alerts) => set({ ...v, alerts })} onBigText={(bigText) => set({ ...v, bigText })} onHealthApp={(healthApp) => set({ ...v, healthApp })} /></MemoryRouter>;
  }
  render(<Live />);
  await userEvent.click(screen.getByRole("switch", { name: "점검 알림 받기" }));
  expect(screen.getByRole("switch", { name: "점검 알림 받기" })).not.toBeChecked();
  screen.getByRole("switch", { name: "글자 크게 보기" }).focus();
  await userEvent.keyboard(" ");
  expect(screen.getByRole("switch", { name: "글자 크게 보기" })).toBeChecked();
  await userEvent.click(screen.getByRole("switch", { name: "건강 앱 연결" }));
  expect(screen.getByText("걸음 · 수면 기록 가져오기")).toBeInTheDocument();
  expect(screen.queryByText("연결 안 함")).not.toBeInTheDocument();
});

it("동의 확인 칸: 넘겨줄 때만 맨 위에 뜨고, 내용 보기는 동의 내역 · 확인했어요는 확인", async () => {
  const open = vi.fn(), seen = vi.fn();
  const { unmount } = show();
  expect(screen.queryByText("동의 내용을 한 번만 확인해 주세요")).not.toBeInTheDocument();
  unmount();
  show({ onOpenConsents: open, onConfirmConsents: seen });
  expect(screen.getByText("동의 내용을 한 번만 확인해 주세요")).toBeInTheDocument();
  expect(screen.getByText("확인하면 이 칸은 다시 보이지 않아요")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "내용 보기" }));
  await userEvent.click(screen.getByRole("button", { name: "동의 내역" }));
  await userEvent.click(screen.getByRole("button", { name: "확인했어요" }));
  expect([open.mock.calls.length, seen.mock.calls.length]).toEqual([2, 1]);
});
