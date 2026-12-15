import { waitFor } from "@testing-library/react";
import { createBrowserMock } from ".";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("브라우저 저장소 가짜 구현 (시연용)", () => {
  it("새로 고침(새 인스턴스) 뒤에도 넘긴 날짜와 데이터가 남는다", async () => {
    const first = createBrowserMock(localStorage);
    first.demo.advanceDays(3);
    first.store.set("link.status", { linked: true, name: "김지수", phone: "010-1234-5678" });

    const reloaded = createBrowserMock(localStorage);
    const diff = reloaded.clock.now().getTime() - Date.now();
    expect(Math.round(diff / DAY_MS)).toBe(3);
    expect(await reloaded.api.link.status()).toMatchObject({ linked: true, name: "김지수" });
  });

  it("'처음으로'는 이 앱이 넣은 것만 지우고 다른 사이트 데이터는 남긴다", async () => {
    localStorage.setItem("other-app", "keep");
    const mock = createBrowserMock(localStorage);
    mock.demo.advanceDays(5);
    mock.store.set("link.status", { linked: true, name: "김지수", phone: "010-1234-5678" });

    mock.demo.reset();

    const reloaded = createBrowserMock(localStorage);
    expect(Math.round((reloaded.clock.now().getTime() - Date.now()) / DAY_MS)).toBe(0);
    expect((await reloaded.api.link.status()).linked).toBe(false);
    expect(localStorage.getItem("other-app")).toBe("keep");
  });

  it("시연용은 날마다 마감 칸이 미리 있고, '처음으로' 뒤에도 다시 생긴다", async () => {
    const mock = createBrowserMock(localStorage);
    const taken = async () => (await mock.api.booking.days()).flatMap((d) => d.slots).filter((s) => s.state === "taken").length;
    expect(await taken()).toBeGreaterThan(0);
    mock.demo.reset();
    expect(await taken()).toBeGreaterThan(0);
  });

  it("다른 탭(시연 페이지)이 저장소를 바꾸면 storage 이벤트로 화면을 다시 불러오게 알린다 — 여러 키는 한 번으로", async () => {
    const mock = createBrowserMock(localStorage);
    const heard = vi.fn();
    mock.clock.subscribe(heard);
    // 다른 탭이 바꾼 것: 브라우저는 바꾼 탭이 아닌 다른 탭에만 storage 이벤트를 보낸다
    for (const key of ["pharmacy-web:course.current", "pharmacy-web:booking.list"]) window.dispatchEvent(new StorageEvent("storage", { key, storageArea: localStorage }));
    await waitFor(() => expect(heard).toHaveBeenCalledTimes(1));
    // 이 앱 것이 아닌 키는 듣지 않는다
    window.dispatchEvent(new StorageEvent("storage", { key: "other-app", storageArea: localStorage }));
    await new Promise((r) => setTimeout(r, 60));
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
