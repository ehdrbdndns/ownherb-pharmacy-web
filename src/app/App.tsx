import type { ReactNode } from "react";
import { Route, Routes } from "react-router";
import { AppShell } from "./AppShell";
import { HomePage } from "./pages/HomePage";
import { PlaceholderPage } from "./pages/PlaceholderPage";

/** 고객 웹 화면 전체. overlay는 시연 판처럼 화면 위에 얹는 것(전달 때는 비운다). */
export function App({ overlay }: { overlay?: ReactNode }) {
  return (
    <>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="consult" element={<PlaceholderPage title="상담" />} />
          <Route path="progress" element={<PlaceholderPage title="내 경과" />} />
          <Route path="me" element={<PlaceholderPage title="내 정보" />} />
        </Route>
      </Routes>
      {overlay}
    </>
  );
}
