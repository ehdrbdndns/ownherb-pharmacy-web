// 몸 그림 '바로 진료가 먼저인 증상'(위험 신호) · '그 밖에 · 직접 쓰기' 시험 (티켓 #110, #109에서 빠진 것).
// 근거(N:): 부위마다 '바로 진료가 먼저인 증상' 칩 + 고르면 안내 N:22182 · 확인 화면 안내 N:22198 · '그 밖에 · 직접 쓰기' N:22183 · 증상 id 'ri.w.n' N:22094.
import { newAnswers, pickedIds } from "./order";
import { setEtc, setNone, toggleRegion, toggleUrgent, urgentIn, urgentPicked, URGENT_ADVICE, SUICIDE_HOTLINE } from "./body";
import { URGENT, urgentOf } from "./symptoms";

describe("바로 진료가 먼저인 증상 (위험 신호)", () => {
  it("부위마다 목록이 있다: 머리 · 얼굴 4 · 목 · 어깨 1 · 가슴 · 배 5 · 팔 · 손 1 · 아랫배 · 허리 5 · 다리 · 발 1 · 마음 4", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((ri) => urgentOf(ri).length)).toEqual([4, 1, 5, 1, 5, 1, 4]);
    expect(URGENT).toHaveLength(21);
  });

  it("고르면 그 부위가 켜지고 따로 저장된다 — 자세히 묻는 증상 · 1순위 고민 후보에는 들어가지 않는다", () => {
    const a = toggleUrgent(newAnswers(), "2.w.0");
    expect(a.body.urgent).toEqual(["2.w.0"]);
    expect(a.body.regions).toEqual([2]);
    expect(pickedIds(a)).toEqual([]);
    expect(urgentPicked(a)).toEqual(["2.w.0"]);
    expect(urgentIn(a, 2)).toEqual(["2.w.0"]);
    expect(urgentIn(a, 0)).toEqual([]);
  });

  it("다시 누르면 빼고, 부위를 끄거나 '불편한 곳 없어요'를 누르면 함께 지운다", () => {
    let a = toggleUrgent(toggleUrgent(newAnswers(), "2.w.0"), "2.w.0");
    expect(a.body.urgent).toEqual([]);
    a = toggleUrgent(toggleUrgent(newAnswers(), "2.w.0"), "6.w.3");
    a = toggleRegion(a, 2);
    expect(a.body.urgent).toEqual(["6.w.3"]);
    expect(setNone(a).body.urgent).toEqual([]);
  });

  it("안내: 병원 진료가 먼저이고 체크는 이어서 해도 되며 한약사가 상담 때 꼭 확인한다. 스스로를 해치고 싶은 생각이면 자살예방 상담전화 109", () => {
    expect(URGENT_ADVICE).toBe("고르신 증상은 한약보다 병원 진료가 먼저예요. 체크는 이어서 해도 되고, 한약사가 상담 때 꼭 확인해요.");
    expect(SUICIDE_HOTLINE).toBe("지금 힘드시면 자살예방 상담전화 109(24시간)에 전화해 주세요.");
  });
});

describe("그 밖에 · 직접 쓰기", () => {
  it("부위마다 글을 적어 저장한다 · 지우면 칸도 지운다 · 부위를 끄면 함께 지운다", () => {
    let a = setEtc(newAnswers(), 0, "눈이 자주 시려요");
    expect(a.body.etc).toEqual({ "0": "눈이 자주 시려요" });
    expect(a.body.regions).toEqual([0]);
    a = setEtc(a, 0, "");
    expect(a.body.etc).toEqual({});
    a = toggleRegion(setEtc(newAnswers(), 1, "손목 저림"), 1);
    expect(a.body.etc).toEqual({});
  });

  it("글자 수는 200자까지", () => {
    expect(setEtc(newAnswers(), 0, "가".repeat(300)).body.etc?.["0"]).toHaveLength(200);
  });
});
