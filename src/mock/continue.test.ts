// API 이음매 시험 (메모리 가짜 구현) — 이어서 받기 광고 수신(선택) · 조제 보류 · 진료 뒤 재방문 · 자녀 복약 문서 (티켓 #117)
// 화면 없이 PharmacyApi와 시연 동작(demo)으로만 확인한다.
import { describe, expect, it } from "vitest";
import { createMemoryMock } from ".";
import { NOW } from "./testKit";

const fresh = () => createMemoryMock({ now: NOW });

describe("이어서 받기 광고 수신(선택)", () => {
  it("처음에는 고르지 않은 상태다", async () => {
    expect(await fresh().api.course.continueMarketing()).toBe("unset");
  });

  it("받을게요 · 괜찮아요를 고르면 그대로 기억한다 (바꿀 수도 있다)", async () => {
    const { api } = fresh();
    await api.course.setContinueMarketing(false);
    expect(await api.course.continueMarketing()).toBe("decline");
    await api.course.setContinueMarketing(true);
    expect(await api.course.continueMarketing()).toBe("agree");
  });

  it("앱 동의 기록이 있으면 그 선택 항목(광고성 정보 받기)에 함께 저장된다", async () => {
    const { api, store } = fresh();
    // 앱 동의 기록 모양은 체크 티켓(#109)이 정한 link.consent — opt.mkt가 '광고성 정보 받기'
    store.set("link.consent", { ver: "v", req: { age: true, basic: true, sens: true }, opt: { noti: true, track: false, hq: false, mkt: false, wear: false }, at: "2026-12-14T00:00:00.000Z", updatedAt: "2026-12-14T00:00:00.000Z" });
    await api.course.setContinueMarketing(true);
    const saved = store.get<{ opt: Record<string, boolean>; updatedAt: string }>("link.consent")!;
    expect(saved.opt.mkt).toBe(true);
    expect(saved.opt.noti).toBe(true); // 다른 선택 항목은 그대로
    expect(saved.updatedAt).toBe(NOW.toISOString());
    await api.course.setContinueMarketing(false);
    expect(store.get<{ opt: Record<string, boolean> }>("link.consent")!.opt.mkt).toBe(false);
  });

  it("내 정보에서 동의를 끄면 (동의 기록 mkt = false) 다시 고르지 않은 상태로 돌아간다", async () => {
    const { api, store } = fresh();
    store.set("link.consent", { ver: "v", req: {}, opt: { mkt: false }, at: "", updatedAt: "" });
    await api.course.setContinueMarketing(true);
    store.set("link.consent", { ver: "v", req: {}, opt: { mkt: false }, at: "", updatedAt: "" }); // 내 정보에서 끔
    expect(await api.course.continueMarketing()).toBe("unset");
  });

  it("앱 동의 기록에서 이미 받겠다고 했으면 다시 묻지 않는다", async () => {
    const { api, store } = fresh();
    store.set("link.consent", { ver: "v", req: {}, opt: { mkt: true }, at: "", updatedAt: "" });
    expect(await api.course.continueMarketing()).toBe("agree");
  });
});

describe("조제 보류 · 진료 뒤 재방문", () => {
  it("처음에는 보류가 없다", async () => {
    expect(await fresh().api.course.hold()).toBeNull();
  });

  it("조제 보류: 확인할 답 건수가 따라온다", async () => {
    const { api, demo } = fresh();
    expect(demo.setHold("hold", 3)).toMatch(/조제 보류/);
    expect(await api.course.hold()).toEqual({ kind: "hold", checkCount: 3 });
  });

  it("진료 뒤 재방문은 조제 보류와 다른 종류다", async () => {
    const { api, demo } = fresh();
    demo.setHold("defer");
    expect(await api.course.hold()).toEqual({ kind: "defer" });
  });

  it("보류가 풀리면 없어진다", async () => {
    const { api, demo } = fresh();
    demo.setHold("hold", 2);
    expect(demo.clearHold()).toMatch(/풀/);
    expect(await api.course.hold()).toBeNull();
  });

  it("처음으로(시연 초기화)에서 보류도 지워진다", async () => {
    const { api, demo } = fresh();
    demo.setHold("defer");
    demo.reset();
    expect(await api.course.hold()).toBeNull();
  });
});

describe("자녀 복약 문서", () => {
  it("수령 완료에 아이 이름을 주면 그 아이의 복약 문서가 생긴다", async () => {
    const { api, demo } = fresh();
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-10", forChild: "서연" });
    const course = (await api.course.current())!;
    expect(course.name).toBe("서연");
    expect(course.forChild).toBe(true);
  });

  it("아이 이름이 없으면 본인 문서다 (자녀 표시 없음)", async () => {
    const { api, demo } = fresh();
    demo.completePickup({ preset: "tang-2", days: 14, receivedOn: "2026-12-10" });
    expect((await api.course.current())!.forChild).toBeFalsy();
  });
});
