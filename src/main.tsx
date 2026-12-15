import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./app/App";
import { AppProviders } from "./app/AppProviders";
import { boot } from "./boot";
// 글꼴 셀프 호스팅 (#121 — Google 서버 요청 없음). 원문 A 얼굴: 본문 Noto Sans KR 400 · 500, 제목 · 큰 숫자 Noto Serif KR 300.
// 한글은 유니코드 범위 조각(woff2)으로 나뉘어 화면에 나온 글자의 조각만 받는다. font-display: swap (fontsource 기본)
import "@fontsource/noto-sans-kr/400.css";
import "@fontsource/noto-sans-kr/500.css";
import "@fontsource/noto-serif-kr/300.css";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/ui.css";
import "./app/booking/booking.css";

const { api, clock, overlay, routes } = boot();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProviders api={api} clock={clock}>
        <App overlay={overlay} routes={routes} />
      </AppProviders>
    </BrowserRouter>
  </StrictMode>,
);
