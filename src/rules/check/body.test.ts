// 몸 그림 '바로 진료가 먼저인 증상'(위험 신호) · '그 밖에 · 직접 쓰기' 시험 (티켓 #110, #109에서 빠진 것).
// 근거(N:): 부위마다 '바로 진료가 먼저인 증상' + 고르면 안내 N:22182 · 확인 화면 안내 N:22198 · '그 밖에 · 직접 쓰기' N:22183 · 증상 id 'ri.w.n' N:22094.
import { newAnswers, pickedIds } from "./order";
import { answerPick, doneOf, finishBody, markDone, regionTap, setEtc, setNone, toggleRegion, togglePick, toggleTod, toggleUrgent, undoneRegions, urgentIn, urgentPicked, URGENT_ADVICE, SUICIDE_HOTLINE } from "./body";
import { TOD, URGENT, urgentOf } from "./symptoms";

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

// ── #132 하루 중 언제 · 답한 부위 · 다시 눌러도 답이 남음 ──
describe("하루 중 언제 (원문 TOD :22089 · 누르기 :22216-22217)", () => {
  it("보기는 아침 · 오후 · 저녁 · 밤 · 식후 · 때 없음, 여러 개 고른다", () => {
    expect(TOD).toEqual(["아침", "오후", "저녁", "밤", "식후", "때 없음"]);
    let a = togglePick(newAnswers(), "0.0.0");
    a = toggleTod(toggleTod(a, "0.0.0", 0), "0.0.0", 2);
    expect(a.body.picks["0.0.0"].tod).toEqual([0, 2]);
    expect(toggleTod(a, "0.0.0", 0).body.picks["0.0.0"].tod).toEqual([2]);
  });

  it("'때 없음'은 혼자만: 고르면 다른 때를 지우고, 다른 때를 고르면 '때 없음'이 빠진다", () => {
    let a = togglePick(newAnswers(), "0.0.0");
    a = toggleTod(toggleTod(a, "0.0.0", 1), "0.0.0", 5);
    expect(a.body.picks["0.0.0"].tod).toEqual([5]);
    expect(toggleTod(a, "0.0.0", 5).body.picks["0.0.0"].tod).toEqual([]);
    expect(toggleTod(a, "0.0.0", 3).body.picks["0.0.0"].tod).toEqual([3]);
  });
});

describe("답한 부위 (원문 doneR)", () => {
  it("부위를 마치면 답한 부위가 되고, 부위를 빼거나 '불편한 곳 없어요'면 풀린다", () => {
    let a = markDone(togglePick(newAnswers(), "0.0.0"), 0);
    expect(a.body.done).toEqual([0]);
    expect(markDone(a, 0).body.done).toEqual([0]);
    expect(undoneRegions(toggleRegion(a, 2))).toEqual([2]);
    expect(toggleRegion(a, 0).body.done).toEqual([]);
    expect(setNone(a).body.done).toEqual([]);
  });

  it("버그 고침: 증상을 고른 부위는 다시 눌러도 지우지 않는다 — 고칠 곳으로 연다(원문 '다른 부위' :22206). 아무것도 안 고른 부위만 끈다", () => {
    const a = answerPick(togglePick(newAnswers(), "0.0.0"), "0.0.0", { since: 1, days: 2, intensity: 6 });
    expect(regionTap(a, 0)).toEqual({ kind: "open", ri: 0 });
    expect(regionTap(toggleUrgent(newAnswers(), "2.w.0"), 2)).toEqual({ kind: "open", ri: 2 });
    expect(regionTap(setEtc(newAnswers(), 1, "결림"), 1)).toEqual({ kind: "open", ri: 1 });
    const b = toggleRegion(newAnswers(), 3);
    expect(regionTap(b, 3)).toEqual({ kind: "toggle", answers: toggleRegion(b, 3) });
    expect(regionTap(newAnswers(), 3)).toEqual({ kind: "toggle", answers: b });
  });

  it("다른 부위 화면에서는 답한 부위를 증상이 없어도 연다 — 끄지 않는다 (원문 b81R :22207)", () => {
    const a = markDone(toggleRegion(newAnswers(), 3), 3);
    expect(regionTap(a, 3, "more")).toEqual({ kind: "open", ri: 3 });
    expect(regionTap(a, 3, "pick")).toEqual({ kind: "toggle", answers: toggleRegion(a, 3) });
    const b = toggleRegion(a, 2); // 새로 고른(아직 안 한) 부위는 다른 부위 화면에서도 켜고 끈다
    const t = regionTap(b, 2, "more");
    expect(t.kind === "toggle" && t.answers.body.regions).toEqual([3]);
  });

  it("옛 저장(답한 부위 표시 없음)은 증상 · 바로 진료 · 직접 쓴 글이 있는 부위를 답한 부위로 본다", () => {
    const a = toggleRegion(setEtc(togglePick(newAnswers(), "0.0.0"), 1, "결림"), 3);
    expect(a.body.done).toBeUndefined();
    expect(doneOf(a)).toEqual([0, 1]);
    expect(undoneRegions(a)).toEqual([3]);
    expect(markDone(a, 3).body.done).toEqual([0, 1, 3]);
  });

  it("'없어요 · 몸 그림 확인'(원문 b81None :22209)은 고른 부위 · 답을 지우지 않고 남은 부위를 마친 것으로 둔다", () => {
    const a = toggleRegion(answerPick(togglePick(newAnswers(), "0.0.0"), "0.0.0", { days: 2 }), 3);
    const f = finishBody(a);
    expect(f.body.regions).toEqual([0, 3]);
    expect(f.body.picks).toEqual(a.body.picks);
    expect(undoneRegions(f)).toEqual([]);
  });
});
