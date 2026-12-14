import { createBrowserMock } from ".";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("브라우저 저장소 가짜 구현 (시연용)", () => {
  it("새로 고침(새 인스턴스) 뒤에도 넘긴 날짜와 데이터가 남는다", async () => {
    const first = createBrowserMock(localStorage);
    first.demo.advanceDays(3);
    first.store.set("notices", [{ id: "n1", title: "예약이 확정됐어요", createdAt: "2026-12-14T00:00:00Z" }]);

    const reloaded = createBrowserMock(localStorage);
    const diff = reloaded.clock.now().getTime() - Date.now();
    expect(Math.round(diff / DAY_MS)).toBe(3);
    expect(await reloaded.api.notices.list()).toHaveLength(1);
  });

  it("'처음으로'는 이 앱이 넣은 것만 지우고 다른 사이트 데이터는 남긴다", async () => {
    localStorage.setItem("other-app", "keep");
    const mock = createBrowserMock(localStorage);
    mock.demo.advanceDays(5);
    mock.store.set("notices", [{ id: "n1", title: "x", createdAt: "2026-12-14T00:00:00Z" }]);

    mock.demo.reset();

    const reloaded = createBrowserMock(localStorage);
    expect(Math.round((reloaded.clock.now().getTime() - Date.now()) / DAY_MS)).toBe(0);
    expect(await reloaded.api.notices.list()).toEqual([]);
    expect(localStorage.getItem("other-app")).toBe("keep");
  });
});
