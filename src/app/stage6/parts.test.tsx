// 6단계 공용 부품 (티켓 #138) — 손님이 보고 누르는 것만 본다. 크기 · 색은 e2e 견주기(#144)가 잰다.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import {
  AllNoButton, CallButton, ChoicePair, Fold, FootButton, GoldButton, OverallChip, OverallPicker, PillButton, S6Field, S6Frame, S6Shell, ScoreBar, ScorePicker, StepFoot, StepProgress, SwitchRow, TabHead, TimeStepper, YesNoPicker,
} from ".";

const css = (f: string) => readFileSync(join(__dirname, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const lit = (el: HTMLElement) => el.querySelectorAll("[data-on]").length;

describe("틀", () => {
  it("네 탭 화면: 로고 + 본문 + 아래 탭 넷, 지금 탭만 고른 상태", () => {
    render(<MemoryRouter initialEntries={["/me"]}><S6Frame pad="tab" tab="/me"><TabHead title="내 정보" /></S6Frame></MemoryRouter>);
    const nav = screen.getByRole("navigation", { name: "아래 메뉴" });
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(["홈", "상담", "내 경과", "내 정보"]);
    expect(within(nav).getByRole("link", { current: "page" })).toHaveTextContent("내 정보");
    expect(screen.getByRole("heading", { level: 1, name: "내 정보" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "뒤로" })).not.toBeInTheDocument();
  });

  it("제목 · 뒤로가 있는 화면: ‹ 를 누르면 onBack", async () => {
    const back = vi.fn();
    render(<MemoryRouter><S6Frame pad="condition" title="지금 컨디션" onBack={back}>본문</S6Frame></MemoryRouter>);
    expect(screen.getByText("지금 컨디션")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "뒤로" }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("단계 화면: 진행 줄 1 / 4 · 구간 이름, 답하기 전 다음은 막힘", async () => {
    const next = vi.fn();
    const foot = (ready: boolean) => <StepFoot onPrev={() => {}} nextLabel="다음" ready={ready} onNext={next} />;
    const { rerender } = render(<MemoryRouter><S6Frame pad="step" title="7일째 · 중간 점검" foot={foot(false)}><StepProgress step={1} total={4} section="리포트의 불편" /></S6Frame></MemoryRouter>);
    expect(screen.getByRole("progressbar", { name: "리포트의 불편" })).toHaveAttribute("aria-valuetext", "4 가운데 1");
    expect(screen.getByRole("button", { name: "다음" })).toBeDisabled();
    rerender(<MemoryRouter><S6Frame pad="step" foot={foot(true)}>x</S6Frame></MemoryRouter>);
    await userEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("PC 틀: 지금 왼쪽 메뉴(주 메뉴) 안에 휴대폰 모양이 들어간다", () => {
    render(<MemoryRouter><S6Shell><S6Frame pad="home" tab="/">x</S6Frame></S6Shell></MemoryRouter>);
    expect(screen.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByRole("navigation", { name: "아래 메뉴" })).toBeInTheDocument();
  });
});

describe("단추", () => {
  it("큰 금 단추 · 끝 단추는 눌리고, 막힌 기록하기는 눌리지 않는다", async () => {
    const go = vi.fn(), rec = vi.fn(), home = vi.fn();
    render(<><GoldButton onClick={go}>오늘 상태 답하기</GoldButton><PillButton disabled onClick={rec}>기록하기</PillButton><FootButton ready onClick={home}>처음으로</FootButton></>);
    for (const n of ["오늘 상태 답하기", "기록하기", "처음으로"]) await userEvent.click(screen.getByRole("button", { name: n }));
    expect([go.mock.calls.length, rec.mock.calls.length, home.mock.calls.length]).toEqual([1, 0, 1]);
  });
  it("전화 단추는 전화 링크 (알림 글 없이 바로)", () => {
    render(<CallButton href="tel:0317000000" note="10:30~20:00 · 한약사가 받아요">판교점에 전화하기</CallButton>);
    expect(screen.getByRole("link", { name: /판교점에 전화하기/ })).toHaveAttribute("href", "tel:0317000000");
  });
});

describe("꼬리표 · 막대", () => {
  it("전반 답 셋은 원문 글자 그대로", () => {
    render(<><OverallChip overall="better" /><OverallChip overall="same" /><OverallChip overall="worse" /></>);
    for (const t of ["편해졌어요", "비슷해요", "불편해졌어요"]) expect(screen.getByText(t)).toBeInTheDocument();
  });
  it.each([[0, 0], [3, 3], [9, 9], [10, 10], [null, 0]] as const)("점수 %s → 열 칸 가운데 %s칸 켜짐", (value, on) => {
    const { container } = render(<ScoreBar kind="home" value={value} />);
    expect(container.querySelectorAll("i")).toHaveLength(10);
    expect(lit(container)).toBe(on);
  });
  // 사용자 결정(2026-12-22): 원문은 첫 불편의 켜진 칸이 꺼진 칸과 같은 색이라 안 보인다 → 둘째 불편의 켜짐 색으로
  it("리포트 막대의 켜진 칸은 꺼진 칸과 다른 색 #F08A4B", () => {
    expect(css("parts.css")).toMatch(/\.s6-bar\[data-kind="report"\] i\[data-on\]\s*\{\s*background:\s*var\(--s6-paper-on\);/);
    expect(css("tokens.css")).toMatch(/--s6-paper-on:\s*#F08A4B;/);
  });
});

describe("스위치", () => {
  // 사용자 결정(2026-12-22): '글자 크게 보기'도 켜면 켜진 모양 — 모든 스위치가 같은 모양 하나만 쓴다
  it.each(["점검 알림 받기", "글자 크게 보기"])("'%s' 줄을 누르면 켜짐 ↔ 꺼짐이 바뀌고 모양도 따라간다", async (label) => {
    const T = () => { const [on, set] = useState(false); return <SwitchRow label={label} checked={on} onChange={set} />; };
    const { container } = render(<T />);
    const sw = screen.getByRole("switch", { name: label });
    expect(sw).not.toBeChecked();
    expect(container.querySelector(".s6-switch")).not.toHaveAttribute("data-on");
    await userEvent.click(sw);
    expect(sw).toBeChecked();
    expect(container.querySelector(".s6-switch")).toHaveAttribute("data-on");
    await userEvent.click(sw);
    expect(sw).not.toBeChecked();
  });
});

describe("고르기", () => {
  const Score = ({ kind, start = null }: { kind: "grid" | "row"; start?: number | null }) => { const [v, set] = useState<number | null>(start); return <ScorePicker kind={kind} label="① 아침 얼굴 붓기" value={v} onChange={set} />; };

  it.each(["grid", "row"] as const)("0~10(%s): 열한 칸, 누르면 그 칸만 고름", async (kind) => {
    render(<Score kind={kind} />);
    const g = screen.getByRole("radiogroup", { name: "① 아침 얼굴 붓기" });
    expect(within(g).getAllByRole("radio").map((r) => r.textContent)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(within(g).queryByRole("radio", { checked: true })).not.toBeInTheDocument();
    await userEvent.click(within(g).getByRole("radio", { name: "7" }));
    expect(within(g).getAllByRole("radio", { checked: true }).map((r) => r.textContent)).toEqual(["7"]);
  });

  it("0~10 키보드: Tab 한 번에 들어가 화살표 · Home · End로 고르고, 0에서 왼쪽은 그대로", async () => {
    render(<Score kind="grid" />);
    const checked = () => screen.queryByRole("radio", { checked: true })?.textContent;
    await userEvent.tab();
    expect(screen.getByRole("radio", { name: "0" })).toHaveFocus();
    expect(checked()).toBeUndefined();
    await userEvent.keyboard(" ");
    expect(checked()).toBe("0");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(checked()).toBe("2");
    expect(screen.getByRole("radio", { name: "2" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(checked()).toBe("10");
    await userEvent.keyboard("{Home}{ArrowLeft}");
    expect(checked()).toBe("0");
  });

  it("전반 답: 셋 가운데 하나", async () => {
    const pick = vi.fn();
    render(<OverallPicker label="전반적으로 어떠세요?" value="same" onChange={pick} />);
    expect(screen.getByRole("radio", { checked: true })).toHaveTextContent("비슷해요");
    await userEvent.click(screen.getByRole("radio", { name: "불편해졌어요" }));
    expect(pick).toHaveBeenCalledWith("worse");
  });

  it("아니요 / 예 · 모두 아니요", async () => {
    const pick = vi.fn(), all = vi.fn();
    render(<><AllNoButton pressed={false} onClick={all} /><YesNoPicker label="새로 생긴 이상이 있었나요?" note="두근거림 · 발진" value={null} onChange={pick} /></>);
    const g = screen.getByRole("radiogroup", { name: "새로 생긴 이상이 있었나요?" });
    await userEvent.click(within(g).getByRole("radio", { name: "예" }));
    await userEvent.click(within(g).getByRole("radio", { name: "아니요" }));
    expect(pick.mock.calls).toEqual([[true], [false]]);
    await userEvent.click(screen.getByRole("button", { name: "모두 아니요" }));
    expect(all).toHaveBeenCalledTimes(1);
  });
});

describe("v13.69R 새 부품", () => {
  it("접는 칸: 누르면 펼쳐지고 상태를 알린다", async () => {
    const onToggle = vi.fn();
    const { rerender } = render(<Fold label="복용법" open={false} onToggle={onToggle}>내용</Fold>);
    const b = screen.getByRole("button", { name: "복용법" });
    expect(b).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("내용")).toBeNull();
    fireEvent.click(b);
    expect(onToggle).toHaveBeenCalledWith(true);
    rerender(<Fold label="복용법" open onToggle={onToggle}>내용</Fold>);
    expect(screen.getByText("내용")).toBeVisible();
    expect(screen.getByText("접기")).toBeInTheDocument();
  });

  it("시각 −/+: 10분씩 넘기고, 끝에 닿은 쪽만 막힌다", () => {
    const onStep = vi.fn();
    render(<TimeStepper label="아침" time="05:00" canEarlier={false} onStep={onStep} />);
    expect(screen.getByRole("button", { name: "아침 10분 앞당기기" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "아침 10분 늦추기" }));
    expect(onStep).toHaveBeenCalledWith(10);
  });

  it("둘 중 고르기: 고른 쪽만 눌림으로 알린다", () => {
    const onChange = vi.fn();
    render(<ChoicePair label="받는 방법" options={[{ value: "kakao", label: "알림톡" }, { value: "app", label: "앱 알림" }]} value="kakao" onChange={onChange} />);
    expect(screen.getByRole("button", { name: "알림톡" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "앱 알림" }));
    expect(onChange).toHaveBeenCalledWith("app");
  });

  it("입력칸: 틀린 이유가 칸에 묶인다", () => {
    render(<S6Field label="이름" error="이름을 넣어 주세요" />);
    expect(screen.getByLabelText("이름")).toHaveAccessibleDescription("이름을 넣어 주세요");
  });
});
