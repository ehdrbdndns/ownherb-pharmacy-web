// 증상 자료 원문 대조 (티켓 #131). 원문 파일을 시험 때 읽어 다시 뽑고, 앱에 넣은 자료와 한 칸씩 맞춘다.
// 두 겹으로 지킨다: ① 뽑기(extract.ts) = 브라우저로 원문을 실행해 읽은 값(runtime-pin.json) ② 앱 자료(symptomData.ts) = 뽑기 결과.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CELLS } from "./cells";
import { CORE } from "./core";
import { extractSymptoms } from "./original/extract";
import pin from "./original/runtime-pin.json";
import { SYM_DATA, SYM_SOURCE } from "./symptomData";
import { BOWEL, COLD_HOT, SYMS, SYM_BY_ID, groupsOf, popularOf, topOf } from "./symptoms";

const ORIGINAL = join(__dirname, "../../../..", pin.source);
const html = readFileSync(ORIGINAL, "utf8");
const orig = extractSymptoms(html);

describe("원문 파일", () => {
  it("고정값을 뜬 그 파일이다 (sha256)", () => {
    expect(createHash("sha256").update(readFileSync(ORIGINAL)).digest("hex")).toBe(pin.sha256);
    expect(SYM_SOURCE.sha256).toBe(pin.sha256);
  });
});

describe("뽑기 = 원문 실행 결과", () => {
  it("IDX 629칸(증상 601 · 바로 진료 21 · 분야 체크 새 번호 7)의 번호 · 이름 · 순서", () => {
    expect(orig.rows.map((o) => [o.id, o.t])).toEqual(pin.idx);
    expect(orig.rows.filter((o) => !o.w && !o.added)).toHaveLength(601);
    expect(orig.rows.filter((o) => o.w)).toHaveLength(21);
    expect(orig.rows.filter((o) => o.added)).toHaveLength(7);
  });
  it("많이 고른 값(pop)이 실행 값과 같다", () => {
    expect(orig.pop).toEqual(pin.pop);
  });
  it("고객 화면에서 숨기는 증상 398개가 실행 값과 같다", () => {
    expect([...orig.hidden].sort()).toEqual(pin.hidden);
  });
});

describe("앱 자료 = 원문", () => {
  it("한 칸씩 같다 (번호 · 이름 · 부위 · 묶음 · 핵심 문항 · 성별 · 숨김 · 접힘 · pop)", () => {
    const want = orig.rows.map((o) => ({ ...o, pop: orig.pop[o.id], ...(orig.hidden.has(o.id) ? { hidden: true } : {}), ...(orig.fold.has(o.id) ? { fold: true } : {}) }));
    expect(SYM_DATA).toEqual(want);
  });
  it("부위 이름은 원문 최종 7개 (:28077)", () => {
    expect(SYM_SOURCE.regions).toEqual(["머리 · 얼굴", "목 · 어깨", "가슴 · 배", "팔 · 손", "아랫배 · 허리", "다리 · 발", "마음"]);
  });
});

describe("고객 화면 증상 목록 = 원문 휴대폰 화면", () => {
  for (const sex of ["여", "남"] as const) {
    it(`${sex}: 부위마다 묶음 이름 · 순서 · 증상이 실행 화면과 같다`, () => {
      // 원문은 생리 관련 두 증상(0.0.14 · 4.1.9)을 남자에게도 보인다 — 앞 티켓(#38)에서 여자만으로 정한 판단만 빼고 같다
      const FEM_EXTRA = ["0.0.14", "4.1.9"];
      const want = pin.phoneGroups[sex].map((r) => r.map(([g, ids]) => [g, sex === "남" ? (ids as string[]).filter((id) => !FEM_EXTRA.includes(id)) : ids]).filter(([, ids]) => ids.length));
      const got = [0, 1, 2, 3, 4, 5, 6].map((ri) => groupsOf(ri, sex).map((g) => [g.g, g.items.map((s) => s.id)]));
      expect(got).toEqual(want);
    });
  }
  it("고객 화면 증상 이름은 원문 이름 그대로", () => {
    for (const s of SYMS) expect([s.id, s.t]).toEqual([s.id, SYM_DATA.find((o) => o.id === s.id)!.t]);
  });
});

describe("많이 고른 증상 8개 (원문 topR(ri, sex, 8) :22121)", () => {
  it("부위 · 성별마다 원문 8개와 순서까지 같다", () => {
    for (const sex of ["여", "남"] as const) expect([0, 1, 2, 3, 4, 5, 6].map((ri) => popularOf(ri, sex).map((s) => s.id))).toEqual(pin.topR8[sex]);
  });
  it("고객 휴대폰 화면에는 원문처럼 '자주 고르는 증상' 앞 4칸 중 보이는 것만 (:25647-25652)", () => {
    for (const sex of ["여", "남"] as const) expect([0, 1, 2, 3, 4, 5, 6].map((ri) => topOf(ri, sex).map((s) => s.id))).toEqual(pin.phoneTop[sex]);
  });
});

describe("핵심 18문항 · 분야 체크 연결", () => {
  it("원문 k 표시 17개 = CORE 문항의 증상 번호 (A02는 '대변 불편')", () => {
    const k = Object.fromEntries(SYM_DATA.filter((o) => o.k).map((o) => [o.k, o.id]));
    expect(Object.keys(k)).toHaveLength(17);
    for (const c of CORE) expect([c.id, c.symptomId]).toEqual([c.id, c.id === "A02" ? k.K15 : k[c.id]]);
    expect(BOWEL).toBe(SYM_DATA.find((o) => o.t === "대변 불편")!.id);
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
  it("분야 체크가 가리키는 증상은 모두 자료에 있고 이름이 같다", () => {
    const ids = new Set(CELLS.flatMap((c) => [...c.ids, ...(c.alt ?? []), ...(c.sub ?? []).map(([, id]) => id)]));
    for (const id of ids) {
      const row = SYM_DATA.find((o) => o.id === id);
      expect(row, id).toBeDefined();
      expect(SYM_BY_ID[id]?.t).toBe(row!.t);
    }
  });
});
