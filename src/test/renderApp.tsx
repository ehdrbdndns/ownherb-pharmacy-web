// 시험용 그리기: 메모리 가짜 구현을 끼운 앱 전체를 그린다.
// 화면 시험은 이 함수만 쓴다. 반환값의 api · demo로 결과를 확인하거나 상담실 동작을 흉내 낸다.
// 시연 페이지(/demo)의 조작 묶음(DemoActions)을 고객 화면 옆에 함께 그린다 — 브라우저에서 다른 탭에 연 시연 페이지를 누르는 것과 같은 흉내.
// (실제 브라우저의 탭 사이 잇기 = storage 이벤트는 src/mock/browserMock.test.ts · e2e가 본다)
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { App } from "../app/App";
import { AppProviders } from "../app/AppProviders";
import { DemoActions, demoRoute } from "../demo/DemoPage";
import { partsRoute } from "../demo/PartsGallery";
import { mockupRoutes } from "../demo/mockups";
import { createMemoryMock, type Mock } from "../mock";

/** mock을 넘기면 그 가짜 구현(저장된 데이터 그대로)으로 다시 그린다 — 새로 고침 흉내. path가 /demo(시연 페이지 자체)면 옆 조작 묶음은 그리지 않는다 */
export function renderApp({ path = "/", now = new Date("2026-12-14T00:00:00Z"), mock = createMemoryMock({ now }) }: { path?: string | { pathname: string; state?: unknown }; now?: Date; mock?: Mock } = {}) {
  const user = userEvent.setup();
  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <AppProviders api={mock.api} clock={mock.clock}>
        <App routes={[demoRoute(mock.demo), partsRoute, ...mockupRoutes]} />
        {path !== "/demo" && (
          <aside aria-label="시연 조정 (다른 탭 흉내)" data-testid="demo-side">
            <DemoActions controls={mock.demo} />
          </aside>
        )}
      </AppProviders>
    </MemoryRouter>,
  );
  return { ...utils, ...mock, mock, user };
}
