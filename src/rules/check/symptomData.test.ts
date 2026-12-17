// 증상 자료 원문 대조 (티켓 #131). 두 겹으로 지킨다.
// ① 늘 도는 시험: 앱 자료(symptomData.ts) · 고객 화면 규칙(symptoms.ts) = 브라우저로 원문을 실행해 읽은 고정값(runtime-pin.json)
// ② 원문 파일이 있을 때만: 원문을 다시 뽑아(extract.ts) 고정값 · 앱 자료와 맞춘다 (원문은 저장소 맨 위 raw/에 있다 — pharmacy-web만 따로 받으면 없음)
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CELLS } from "./cells";
import { CORE } from "./core";
import { extractSymptoms } from "./original/extract";
import pin from "./original/runtime-pin.json";
import { SYM_DATA, SYM_SOURCE } from "./symptomData";
import { AUTO, BOWEL, COLD_HOT, FEM_EXTRA, SYMS, SYM_BY_ID, groupsOf, popularOf, topOf } from "./symptoms";

const ORIGINAL = join(__dirname, "../../../..", pin.source);
const HAS_ORIGINAL = existsSync(ORIGINAL);
if (!HAS_ORIGINAL) console.warn(`[symptomData.test] 원문 ${pin.source}이 없어 원문 다시 뽑기 대조는 건너뜀 (고정값 대조는 그대로 돈다)`);

const RI = [0, 1, 2, 3, 4, 5, 6];
const SEXES = ["여", "남"] as const;

describe.skipIf(!HAS_ORIGINAL)(`원문 파일 다시 뽑기 (${pin.source} 있을 때만)`, () => {
  const read = () => readFileSync(ORIGINAL);
  const orig = () => extractSymptoms(read().toString("utf8"));
  it("고정값을 뜬 그 파일이다 (sha256)", () => {
    expect(createHash("sha256").update(read()).digest("hex")).toBe(pin.sha256);
  });
  it("뽑기 = 원문 실행 결과 (IDX 번호 · 이름 · 순서 · pop · 숨김 둘)", () => {
    const o = orig();
    expect(o.rows.map((r) => [r.id, r.name])).toEqual(pin.idx);
    expect(o.pop).toEqual(pin.pop);
    expect([...o.removed].sort()).toEqual(pin.removed);
    expect([...o.removed, ...o.hiddenUnlessPicked].sort()).toEqual(pin.hidden);
  });
  it("앱 자료 = 뽑기 결과 한 칸씩 (만든 뒤 손대지 않음)", () => {
    const o = orig();
    const want = o.rows.map((r) => ({
      ...r,
      pop: o.pop[r.id],
      ...(o.removed.has(r.id) ? { removed: true } : {}),
      ...(o.hiddenUnlessPicked.has(r.id) ? { hiddenUnlessPicked: true } : {}),
      ...(o.periodChips.has(r.id) ? { periodChip: true } : {}),
    }));
    expect(SYM_DATA).toEqual(want);
  });
});

describe("앱 자료 = 원문 실행 고정값", () => {
  it("원문 sha256이 고정값과 같다", () => {
    expect(SYM_SOURCE.sha256).toBe(pin.sha256);
  });
  it("IDX 629칸(증상 601 · 바로 진료 21 · 분야 체크 새 번호 7)의 번호 · 이름 · 순서", () => {
    expect(SYM_DATA.map((o) => [o.id, o.name])).toEqual(pin.idx);
    expect(SYM_DATA.filter((o) => !o.urgent && !o.added)).toHaveLength(601);
    expect(SYM_DATA.filter((o) => o.urgent)).toHaveLength(21);
    expect(SYM_DATA.filter((o) => o.added)).toHaveLength(7);
  });
  it("많이 고른 값(pop)", () => {
    expect(Object.fromEntries(SYM_DATA.map((o) => [o.id, o.pop]))).toEqual(pin.pop);
  });
  it("처방 연결 없음(RM164 최종 337) · 고르기 전 숨김(HIDE118)을 나눠 갖는다 — 합 398", () => {
    expect(SYM_DATA.filter((o) => o.removed).map((o) => o.id).sort()).toEqual(pin.removed);
    expect(SYM_DATA.filter((o) => o.removed || o.hiddenUnlessPicked).map((o) => o.id).sort()).toEqual(pin.hidden);
    expect(SYM_DATA.filter((o) => o.removed && o.hiddenUnlessPicked)).toEqual([]);
  });
  it("생리 답으로 채우는 증상 3개 (:25417 CHIP) — 고객 몸 그림에서 뺌", () => {
    expect(AUTO.map((id) => SYM_BY_ID[id].t).sort()).toEqual(["생리량이 많거나 적음", "생리혈 색이 어두움", "생리혈에 덩어리"].sort());
    expect(AUTO).toHaveLength(3);
  });
  it("부위 이름은 원문 최종 7개 (:28077)", () => {
    expect(SYM_SOURCE.regions).toEqual(["머리 · 얼굴", "목 · 어깨", "가슴 · 배", "팔 · 손", "아랫배 · 허리", "다리 · 발", "마음"]);
  });
  it("모든 칸이 번호로 찾아진다 (고객 화면에 안 보이는 것까지)", () => {
    for (const o of SYM_DATA) expect([o.id, SYM_BY_ID[o.id]?.t]).toEqual([o.id, o.name]);
  });
});

/** 남자 화면: 원문은 생리 관련 두 증상(0.0.14 · 4.1.9)도 보인다 — 앞 티켓(#38)에서 여자만으로 정한 판단만 빼고 같다 */
const forSex = (sex: "여" | "남", ids: string[]) => (sex === "남" ? ids.filter((id) => !FEM_EXTRA.includes(id)) : ids);

describe("부위 묶음 = 원문 휴대폰 화면 (묶음을 펼친 모양, G-ik4 :35637) − 숨긴 증상", () => {
  // 원문 최종 화면은 펼친 묶음에 숨긴 증상까지 보인다(고정값 phoneGroups). 사용자 판단(2026-12-17)으로 원문 버그로 보고 숨긴다:
  // 처방 연결 없음은 늘, 고르기 전 숨김(HIDE118)은 고르기 전에만. 묶음 이름 · 순서 · 남은 증상 순서는 원문 그대로.
  const row = (id: string) => SYM_DATA.find((o) => o.id === id)!;
  const keep = (picked: string[]) => (id: string) => !row(id).removed && (!row(id).hiddenUnlessPicked || picked.includes(id));
  const want = (sex: "여" | "남", picked: string[] = []) =>
    pin.phoneGroups[sex].map((r) => r.map(([g, ids]) => [g, forSex(sex, ids as string[]).filter(keep(picked))]).filter(([, ids]) => ids.length));
  for (const sex of SEXES) {
    it(`${sex}: 묶음 이름 · 순서 · 증상이 실행 화면에서 숨긴 증상만 뺀 것과 같다`, () => {
      expect(RI.map((ri) => groupsOf(ri, sex).map((g) => [g.g, g.items.map((s) => s.id)]))).toEqual(want(sex));
    });
  }
  it("고르기 전 숨김(HIDE118)은 고르면 제 자리에 보이고, 처방 연결 없음은 골라도 안 보인다", () => {
    const picked = ["3.0.12", "3.2.1", "3.1.0"];
    expect(groupsOf(3, "여", picked).map((g) => [g.g, g.items.map((s) => s.id)])).toEqual(want("여", picked)[3]);
    const ids = groupsOf(3, "여", picked).flatMap((g) => g.items.map((s) => s.id));
    expect(ids).toContain("3.0.12");
    expect(ids).not.toContain("3.1.0");
  });
  it("고객 화면 증상 이름은 원문 이름 그대로", () => {
    for (const s of SYMS) expect([s.id, s.t]).toEqual([s.id, SYM_DATA.find((o) => o.id === s.id)!.name]);
  });
});

describe("많이 고른 증상 8개 (원문 topR(ri, sex, 8) :22121)", () => {
  it("부위 · 성별마다 원문 8개와 순서까지 같다", () => {
    for (const sex of SEXES) expect(RI.map((ri) => popularOf(ri, sex).map((s) => s.id))).toEqual(pin.topR8[sex]);
  });
  it("확인 뒤 고른 증상마다 1을 더해 다시 줄 세운다 (원문 popAdd :22104 · :22224)", () => {
    const adds: Record<string, number> = {};
    for (const call of pin.popAdd.adds) for (const id of call) adds[id] = (adds[id] ?? 0) + 1;
    for (const [ri, after] of Object.entries(pin.popAdd.after)) expect(popularOf(Number(ri), "여", adds).map((s) => s.id)).toEqual(after);
  });
});

describe("맨 위 '자주 고르는 증상' (원문 휴대폰 :25647-25652)", () => {
  it("아무것도 안 골랐으면 앞 4칸 가운데 보이는 것만", () => {
    for (const sex of SEXES) expect(RI.map((ri) => topOf(ri, sex).map((s) => s.id))).toEqual(pin.phoneTop[sex]);
  });
  it("5~8번째는 고른 것만 보이고, 고르기 전 숨김(HIDE118)은 고르면 보이고, 처방 연결 없음은 골라도 숨김", () => {
    const { ri, sex, picks, shown } = pin.topPicked;
    expect(topOf(ri, sex as "여", picks).map((s) => s.id)).toEqual(shown);
  });
});

describe("핵심 18문항 · 분야 체크 연결", () => {
  it("원문 k 표시 17개 = CORE 문항의 증상 번호 (A02는 '대변 불편')", () => {
    const k = Object.fromEntries(SYM_DATA.filter((o) => o.coreKey).map((o) => [o.coreKey, o.id]));
    expect(Object.keys(k)).toHaveLength(17);
    for (const c of CORE) expect([c.id, c.symptomId]).toEqual([c.id, c.id === "A02" ? k.K15 : k[c.id]]);
    expect(BOWEL).toBe(SYM_DATA.find((o) => o.name === "대변 불편")!.id);
    expect(COLD_HOT).toBe(k.A01);
  });
  it("분야 체크 85칸의 증상 번호 · '어느 쪽' · 합쳐 읽기가 원문 실행 값(CHK6.T6)과 같다", () => {
    const T6 = pin.T6 as unknown as Record<string, { ids: string[]; sub?: [string, string][] | null; alt?: string[] }>;
    expect(CELLS.map((c) => c.key).sort()).toEqual(Object.keys(T6).sort());
    for (const c of CELLS) {
      const o = T6[c.key];
      expect({ key: c.key, ids: c.ids, sub: c.sub ?? null, alt: c.alt ?? null }).toEqual({ key: c.key, ids: o.ids, sub: o.sub ?? null, alt: o.alt ?? null });
    }
  });
});
