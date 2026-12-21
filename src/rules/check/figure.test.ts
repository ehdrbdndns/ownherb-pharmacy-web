// 몸 그림 (티켓 #132) — 원문 목각인형 SVG 자료 · 조각 ↔ 부위 · 조각 색. 기대값은 원문 줄에서 손으로 적었다.
// 근거: PIECES :22107-22112 · 조각 13 → 부위 7 (조각을 눌러도 그 부위를 고름) v12.79 :28069-28086 · bodyState :22172-22173
//       · pieceMax :22118 · HEAT :22131 · '자주 놓치는 것' :22177 · 분야로 시작하면 앞서 답한 곳 색 v1.5 :59165-59200
import type { CheckAnswers } from "../../api/check";
import { newAnswers } from "./order";
import { FIG_BODY, FIG_HEAT, FIG_PIECES } from "./figureData";
import { figureInk } from "../../design/tokens";
import { FIG_PARTS, figureParts, heatOf, missedFor, partLabel, preList, regionOfPart } from "./figure";

const withBody = (body: Partial<CheckAnswers["body"]>, extra: Partial<CheckAnswers> = {}): CheckAnswers => ({
  ...newAnswers(),
  ...extra,
  body: { ...newAnswers().body, ...body },
});

describe("몸 그림 자료 (원문 :22128 BODY · :22107 PIECES)", () => {
  it("viewBox 0 0 200 490 · 조각 12개(+ 몸 전체) · 조각마다 자르기 다각형", () => {
    expect(FIG_BODY.vb).toEqual([0, 0, 200, 490]);
    expect(FIG_PIECES.map((p) => p.k)).toEqual(["head", "face", "neck", "shoulder", "chest", "belly", "uarm", "hand", "lower", "thigh", "knee", "calf", "whole"]);
    expect(FIG_PARTS.map((p) => p.k).sort()).toEqual(Object.keys(FIG_BODY.PC).sort());
    expect(FIG_HEAT).toEqual(["#2B6CD4", "#3B8BD3", "#4AA7C6", "#6FBCA4", "#A9C46B", "#E0BE45", "#EE9F3B", "#EC7834", "#DE4F2C", "#C42A20"]);
  });

  it("조각 이름은 원문 aria-label 그대로 ('머리 頭'), 마음(몸 전체)은 몸 그림에 조각이 없다", () => {
    expect(FIG_PARTS.map(partLabel)).toEqual(["머리 頭", "얼굴 面", "목 頸", "어깨 肩", "가슴 胸", "배 腹", "위팔 · 팔꿈치 臂", "아래팔 · 손 手", "아랫배 · 허리 腰腹", "허벅지 股", "무릎 膝", "종아리 · 발 足"]);
    expect(FIG_PARTS.some((p) => p.ri === 6)).toBe(false);
  });

  it("조각을 누르면 그 조각의 부위(7개 중 하나)를 고른다", () => {
    expect(["head", "face", "neck", "shoulder", "chest", "belly", "uarm", "hand", "lower", "thigh", "knee", "calf"].map(regionOfPart)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 5]);
  });
});

describe("조각 상태 (원문 bodyState :22172)", () => {
  it("부위 고르기: 고른 부위의 조각이 모두 켜진다 · 색은 없다", () => {
    const st = figureParts(withBody({ regions: [0, 2] }), "pick");
    expect(Object.entries(st).filter(([, s]) => s.on).map(([k]) => k)).toEqual(["head", "face", "chest", "belly"]);
    expect(Object.values(st).every((s) => !s.color)).toBe(true);
  });

  it("다른 부위 화면: 켜짐은 없고, 답한 부위에서 고른 증상이 든 조각만 가장 센 강도의 색 (두통 6 → 머리만)", () => {
    const a = withBody({ regions: [0], done: [0], picks: { "0.0.0": { since: 1, days: 2, intensity: 6 } } });
    const st = figureParts(a, "more");
    expect(Object.values(st).some((s) => s.on)).toBe(false);
    // 눌림(aria-pressed)은 고른 부위 그대로 (켜짐 색 없이)
    expect(st.head).toEqual({ pressed: true, done: true, color: "#E0BE45", value: 6 });
    expect(st.face).toEqual({ pressed: true, done: true });
    expect(st.neck).toEqual({});
  });

  it("한 조각에 여럿이면 가장 센 값 · 강도를 아직 안 매겼으면 1의 색", () => {
    const a = withBody({ regions: [0], done: [0], picks: { "0.0.0": { intensity: 3 }, "0.0.3": { intensity: 9 }, "0.4.0": {} } });
    const st = figureParts(a, "more");
    expect(st.head.value).toBe(9);
    expect(st.face).toMatchObject({ done: true, value: 1, color: FIG_HEAT[0] });
  });

  it("아직 답하지 않은 부위(새로 고른 곳)는 강도 색 없이 켜짐 색 (사용자 결정 2026-12-21 — 원문은 꺼져 눌러도 그림이 그대로)", () => {
    const a = withBody({ regions: [0], picks: { "0.0.0": { intensity: 6 } }, done: [] });
    expect(figureParts(a, "more").head).toEqual({ pressed: true, on: true });
    expect(figureParts(withBody({ regions: [0], picks: { "0.0.0": { intensity: 6 } }, done: [0] }), "more").head).toMatchObject({ value: 6 });
    expect(figureParts(withBody({ regions: [0], picks: { "0.0.0": { intensity: 6 } }, done: [0] }), "more").head.on).toBeUndefined();
  });

  it("강도 색: 1 파랑 → 10 빨강, 밖의 값은 끝으로", () => {
    expect([1, 5, 10].map(heatOf)).toEqual(["#2B6CD4", "#A9C46B", "#C42A20"]);
    expect(heatOf(0)).toBe("#2B6CD4");
    expect(heatOf(12)).toBe("#C42A20");
  });
});

describe("고민 분야로 시작: 분야 체크에서 답한 부위에 색 (원문 preMap :59165-59200)", () => {
  it("켠 분야 체크 칸을 모두 센다 · 부위마다 가장 센 칸 한 줄(칸 글 그대로) · 7 이상 빨강 · 4 이상 주황 · 그 밑 노랑 · 값 없으면 귤색", () => {
    // 소화: 식후 더부룩함(4) · 트림·신물이 올라옴(신물 8) · 배에 가스가 참(강도 없음)
    const a = withBody(
      { picks: { "2.3.0": { fromGoalCheck: true, intensity: 4 }, "2.3.3": { fromGoalCheck: true, intensity: 8 }, "2.5.0": { fromGoalCheck: true } } },
      { start: "goal", goal: "소화" },
    );
    expect(preList(a)).toEqual({ n: 3, rows: [{ ri: 2, t: "트림·신물이 올라옴", value: 8, color: figureInk.preHigh }] });
  });

  it("몸 그림과 안 이어진 칸(체크만 하는 칸)도 칸 글로 부위를 찾아 센다 (원문 RX :59168) · 끝 괄호는 뺀다", () => {
    const a = withBody({ picks: { "4.4.0": { fromGoalCheck: true, intensity: 2 } } }, { start: "goal", goal: "여성", sex: "여", chk: ["fm.heavy", "fm.etc"] });
    // 생리통이 있음(2) · 생리량이 많아짐(값 없음) — 같은 부위(아랫배 · 허리), '기타'는 부위를 못 찾아 안 셈
    expect(preList(a)).toEqual({ n: 2, rows: [{ ri: 4, t: "생리통이 있음", value: 2, color: figureInk.preLow }] });
    const b = withBody({}, { start: "goal", goal: "여성", sex: "여", chk: ["fm.heavy"] });
    expect(preList(b).rows).toEqual([{ ri: 4, t: "생리량이 많아짐", color: figureInk.preNone }]);
  });

  it("불편한 곳으로 시작하면 없다", () => {
    expect(preList(withBody({ picks: { "2.3.0": { fromGoalCheck: true, intensity: 4 } } }, { start: "body" }))).toEqual({ n: 0, rows: [] });
  });
});

describe("자주 놓치는 것 (원문 :22177)", () => {
  it("잠 · 대변 · 생리(여자만) · 추위 · 더위 · 소변 — 누르면 그 부위에서 그 말로 찾는다", () => {
    expect(missedFor("여")).toEqual([
      { t: "잠", ri: 6, q: "잠" },
      { t: "대변", ri: 4, q: "대변" },
      { t: "생리", ri: 4, q: "생리" },
      { t: "추위 · 더위", ri: 6, q: "추위" },
      { t: "소변", ri: 4, q: "소변" },
    ]);
    expect(missedFor("남").map((m) => m.t)).toEqual(["잠", "대변", "추위 · 더위", "소변"]);
  });
});
