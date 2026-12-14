// 시험용 그리기: 메모리 가짜 구현을 끼운 앱 전체를 그린다.
// 화면 시험은 이 함수만 쓴다. 반환값의 api · demo로 결과를 확인하거나 상담실 동작을 흉내 낸다.
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { App } from "../app/App";
import { AppProviders } from "../app/AppProviders";
import { DemoPanel } from "../demo/DemoPanel";
import { partsRoute } from "../demo/PartsGallery";
import { mockupRoutes } from "../demo/mockups";
import { createMemoryMock, type Mock } from "../mock";

/** mock을 넘기면 그 가짜 구현(저장된 데이터 그대로)으로 다시 그린다 — 새로 고침 흉내 */
export function renderApp({ path = "/", now = new Date("2026-12-14T00:00:00Z"), mock = createMemoryMock({ now }) }: { path?: string; now?: Date; mock?: Mock } = {}) {
  const user = userEvent.setup();
  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <AppProviders api={mock.api} clock={mock.clock}>
        <App overlay={<DemoPanel controls={mock.demo} />} routes={[partsRoute, ...mockupRoutes]} />
      </AppProviders>
    </MemoryRouter>,
  );
  return { ...utils, ...mock, mock, user };
}
