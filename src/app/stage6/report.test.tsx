// 6단계 리포트 부품 (티켓 #138): 목각인형 · 상담 전/상담 후 · 점 그래프. 기대 값은 원문에서 떠 둔 그림(stage6-notes/svg/progress-*.svg)
import { render, screen, within } from "@testing-library/react";
import type { ReportDiscomfort } from "../../api/stage6";
import type { ProgressMapData } from "../../rules/stage6/progress";
import { AnswerRow, DiscomfortFigure, ProgressMap, ReportHero } from ".";

const face: ReportDiscomfort = { name: "아침 얼굴 붓기", pre: 9, consult: 9, bodyId: "0.7.0" };
const belly: ReportDiscomfort = { name: "식후 더부룩", pre: null, consult: 3, bodyId: "2.3.0" };
const legs: ReportDiscomfort = { name: "저녁 다리 붓기", pre: null, consult: 8, bodyId: "5.0.0" };
const sleep: ReportDiscomfort = { name: "잠들기 어려움", pre: null, consult: 5, bodyId: null };

/** 색칠된 조각: [이름, 색] */
const hot = (el: Element) => [...el.querySelectorAll("[data-hot]")].map((g) => [g.getAttribute("aria-label"), g.querySelector("path")!.getAttribute("fill")]);
const tint = (el: Element) => el.querySelector("[data-tint]")?.getAttribute("fill") ?? null;

describe("목각인형", () => {
  it("불편 넷: 자리마다 점수 색, 그림에 자리가 없는 불편은 몸 전체를 옅게", () => {
    const { container } = render(<DiscomfortFigure when="after" discomforts={[face, belly, legs, sleep]} />);
    expect(hot(container)).toEqual([
      ["얼굴 面 · 가장 센 9", "#DE4F2C"],
      ["배 腹 · 가장 센 3", "#4AA7C6"],
      ["허벅지 股 · 가장 센 8", "#EC7834"],
      ["종아리 · 발 足 · 가장 센 8", "#EC7834"],
    ]);
    expect(tint(container)).toBe("#A9C46B");
  });
  it("상담 전 그림은 상담 전 점수가 있는 불편만 칠한다", () => {
    const { container } = render(<DiscomfortFigure when="before" discomforts={[face, belly, legs, sleep]} />);
    expect(hot(container)).toEqual([["얼굴 面 · 가장 센 9", "#DE4F2C"]]);
    expect(tint(container)).toBeNull();
  });
  it("0점은 칠하지 않고, 같은 자리에 둘이면 센 쪽", () => {
    const { container } = render(<DiscomfortFigure when="after" discomforts={[{ ...face, consult: 0 }, { ...belly, consult: 3 }, { ...belly, consult: 8 }]} />);
    expect(hot(container)).toEqual([["배 腹 · 가장 센 8", "#EC7834"]]);
  });
});

describe("상담 전 · 상담 후", () => {
  it("불편 하나 9 → 8", () => {
    render(<ReportHero discomforts={[{ ...face, consult: 8 }]} />);
    expect(within(screen.getByTestId("hero-before")).getByText("9")).toBeInTheDocument();
    expect(screen.getByTestId("hero-after")).toHaveTextContent("상담 후아침 얼굴 붓기8/109 → 8");
    expect(screen.queryByText("더한 불편")).not.toBeInTheDocument();
  });
  it("둘: 점수가 같으면 '전과 같음', 둘째는 '더한 불편'", () => {
    render(<ReportHero discomforts={[face, belly]} />);
    expect(screen.getByTestId("hero-after")).toHaveTextContent("상담 후아침 얼굴 붓기9/10전과 같음더한 불편식후 더부룩3/10");
  });
  it("넷: '더한 불편' 한 번, 나머지는 짧은 줄", () => {
    render(<ReportHero discomforts={[face, belly, legs, sleep]} />);
    expect(screen.getAllByText("더한 불편")).toHaveLength(1);
    expect(screen.getByTestId("hero-after")).toHaveTextContent("식후 더부룩3저녁 다리 붓기8잠들기 어려움5");
  });
  it("첫 불편에 상담 전 점수가 없으면 왼쪽은 비어 있다", () => {
    render(<ReportHero discomforts={[belly]} />);
    expect(screen.getByTestId("hero-before")).toBeEmptyDOMElement();
  });
  // 사용자 결정(2026-12-22): 첫 불편의 막대도 점수만큼 켜진다 — 둘째 불편과 같은 막대
  it("첫 불편과 둘째 불편의 막대가 같은 모양으로 점수만큼 켜진다", () => {
    render(<ReportHero discomforts={[face, belly]} />);
    const bars = [...screen.getByTestId("hero-after").querySelectorAll(".s6-bar")];
    expect(bars.map((b) => b.querySelectorAll("[data-on]").length)).toEqual([9, 3]);
    expect(bars.map((b) => [b.className, b.getAttribute("data-kind")])).toEqual([["s6-bar", "report"], ["s6-bar", "report"]]);
  });
});

describe("점 그래프", () => {
  const data = (rows: ProgressMapData["rows"], checks: ProgressMapData["columns"]): ProgressMapData => ({ columns: [{ kind: "pre", label: "상담 전" }, { kind: "consult", label: "상담 날" }, ...checks], rows });
  const three: ProgressMapData["columns"] = [
    { kind: "answered", label: "3일째", overall: "same" },
    { kind: "answered", label: "7일째", overall: "better" },
    { kind: "answered", label: "뒤 7일", overall: "better" },
  ];
  const paths = (el: Element) => [...el.querySelectorAll(".s6-map-graph path")].map((p) => p.getAttribute("d"));

  it("선은 원문과 같은 자리를 지난다", () => {
    const { container } = render(<ProgressMap data={data([{ name: "아침 얼굴 붓기", values: [9, 9, 8, 7, 6] }, { name: "식후 더부룩", values: [null, 3, 2, 1, 0] }], three)} />);
    expect(paths(container)).toEqual(["M24.0 20.6 L72.0 20.6 L120.0 23.2 L168.0 25.8 L216.0 28.4", "M72.0 36.2 L120.0 38.8 L168.0 41.4 L216.0 44.0"]);
  });

  it("값이 하나뿐이면 점만 있고 선은 없다", () => {
    const { container } = render(<ProgressMap data={data([{ name: "식후 더부룩", values: [null, 3, null, null, null] }], [{ kind: "next", label: "3일째" }, { kind: "future", label: "7일째" }, { kind: "future", label: "뒤 7일" }])} />);
    expect(paths(container)).toEqual([]);
    expect(container.querySelectorAll(".s6-map-point")).toHaveLength(1);
  });

  it("답함 · 놓침 · 다음 · 아직이 서로 다르고, 화면 읽기도 구분한다", () => {
    const { container } = render(<ProgressMap data={data([{ name: "아침 얼굴 붓기", values: [9, 9, 8, null, null] }], [three[0], { kind: "missed", label: "7일째" }, { kind: "next", label: "15일째" }, { kind: "future", label: "뒤 7일" }])} />);
    expect([...container.querySelectorAll(".s6-map-col")].map((c) => c.getAttribute("data-kind"))).toEqual(["pre", "consult", "answered", "missed", "next", "future"]);
    for (const n of ["3일째 답함, 비슷해요", "7일째 놓침", "15일째 다음 점검", "뒤 7일 아직"]) expect(screen.getByRole("img", { name: n })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "① 아침 얼굴 붓기: 상담 전 9, 상담 날 9, 3일째 8" })).toBeInTheDocument();
  });
});

it("답변 한 줄: 꼬리표 · 날 · 한마디", () => {
  const { container } = render(<AnswerRow overall="better" day="다 드신 뒤 7일" note="생리통은 확실히 덜해요" />);
  expect(container).toHaveTextContent("편해졌어요다 드신 뒤 7일생리통은 확실히 덜해요");
});
