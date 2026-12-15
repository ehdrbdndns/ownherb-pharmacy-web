// 시연 페이지(/demo) ↔ 고객 화면 탭 잇기 — 전달 때 src/demo와 함께 지운다. src/boot.tsx만 부른다.
// 데이터 바뀜은 가짜 구현이 storage 이벤트로 받는다(src/mock/index.ts createBrowserMock). 여기는 '처음으로' 뒤 고객 탭을 처음 화면으로 보내는 것 하나.
// 예전 시연 판은 '처음으로' 뒤 navigate("/")를 했다. 다른 탭은 라우터를 못 만지므로 표시 키를 남기고, 고객 탭이 그것을 듣고 주소를 / 로 옮긴다.

/** 가짜 구현 키(pharmacy-web:…)와 다른 앞말 — '처음으로'(store.clear)가 지우지 않고, 가짜 구현의 storage 듣기에도 걸리지 않는다 */
const RESET_KEY = "pharmacy-web-demo:reset";

/** 시연 페이지: '처음으로'를 눌렀다고 다른 탭에 알린다 (값을 매번 바꿔야 storage 이벤트가 난다) */
export function announceReset(storage: Storage = localStorage, at = Date.now()) {
  storage.setItem(RESET_KEY, String(at));
}

/**
 * 고객 탭: 시연 페이지가 '처음으로'를 누르면 처음 화면(/)으로 간다. 새로 고침 없이 — 라우터(BrowserRouter)가 듣는 popstate로 옮긴다.
 * 시연 페이지 자신의 탭(/demo)은 그대로 둔다. 데이터는 같은 순간 가짜 구현이 다시 불러온다.
 */
export function followDemoReset(win: Window = window) {
  win.addEventListener("storage", (e) => {
    if (e.key !== RESET_KEY) return;
    const { pathname } = win.location;
    if (pathname === "/" || pathname.startsWith("/demo")) return;
    const idx = ((win.history.state as { idx?: number } | null)?.idx ?? 0) + 1;
    win.history.pushState({ usr: null, key: `demo-${Date.now().toString(36)}`, idx }, "", "/");
    win.dispatchEvent(new PopStateEvent("popstate", { state: win.history.state }));
  });
}
