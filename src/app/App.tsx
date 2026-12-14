import type { ReactNode } from "react";
import { Route, Routes } from "react-router";
import { AppShell } from "./AppShell";
import { BookConfirmPage } from "./booking/BookConfirmPage";
import { BookLinkPage } from "./booking/BookLinkPage";
import { BookPage } from "./booking/BookPage";
import { CheckPage } from "./check/CheckPage";
import { HomePage } from "./pages/HomePage";
import { MePage } from "./pages/MePage";
import { PlaceholderPage } from "./pages/PlaceholderPage";

/** 주 메뉴 틀 밖에 덧붙이는 경로 (부품 모음처럼 시연 · 개발용). src/boot.tsx가 정하고 전달 때는 없다. */
export interface ExtraRoute {
  path: string;
  element: ReactNode;
}

/** 고객 웹 화면 전체. overlay는 시연 판처럼 화면 위에 얹는 것, routes는 덧붙이는 경로(전달 때는 둘 다 비운다). */
export function App({ overlay, routes = [] }: { overlay?: ReactNode; routes?: ExtraRoute[] }) {
  return (
    <>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="consult" element={<PlaceholderPage title="상담" />} />
          <Route path="progress" element={<PlaceholderPage title="내 경과" />} />
          <Route path="me" element={<MePage />} />
          {/* 1단계 예약 흐름 — 이동 규칙은 booking/flow.ts */}
          <Route path="book" element={<BookPage />} />
          <Route path="book/link" element={<BookLinkPage />} />
          <Route path="book/confirm" element={<BookConfirmPage />} />
          {/* 2단계 상담 전 체크 — 순서 규칙은 rules/check/order.ts */}
          <Route path="check" element={<CheckPage />} />
        </Route>
        {routes.map((r) => (
          <Route key={r.path} path={r.path} element={r.element} />
        ))}
      </Routes>
      {overlay}
    </>
  );
}
