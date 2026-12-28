import { useEffect, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";
import { Frame } from "./Frame";
import { ConsultPage } from "./ask/ConsultPage";
import { CheckPage } from "./check/CheckPage";
import { ConsentPage } from "./me/ConsentPage";
import { MePage } from "./me/MePage";
import { applySavedTextSize } from "./me/textSizePref";
import { LINK_PREFIX } from "../rules/link";
import { LinkOpenPage } from "./onboarding/LinkOpenPage";
import { StartConsentPage, StartLinkPage, StartPage } from "./onboarding/StartPages";
import { HomePage } from "./pages/HomePage";
import { ProgressPage } from "./progress/ProgressPage";

/** 주 메뉴 틀 밖에 덧붙이는 경로 (시연 페이지 · 부품 모음처럼 시연 · 개발용). src/boot.tsx가 정하고 전달 때는 없다. */
export interface ExtraRoute {
  path: string;
  element: ReactNode;
}

/** 고객 웹 화면 전체. 화면 위에 얹는 것은 없다. routes는 덧붙이는 경로(전달 때는 비운다). */
export function App({ routes = [] }: { routes?: ExtraRoute[] }) {
  // 저장해 둔 글자 크게 보기를 처음 한 번 적용한다 (me/textSizePref.ts)
  useEffect(applySavedTextSize, []);
  return (
    <Routes>
      {/* 틀: 앱 시작 · 연결 · 동의는 탭 없는 온보딩 틀, 연결 · 동의 뒤부터 탭 틀 (Frame.tsx · tabs.ts · 이슈 #120 · #123). 예약은 네이버 예약에서만 (ADR 0003) */}
      <Route element={<Frame />}>
        {/* 홈 = 단계마다 다른 화면: 앱 연결 전 → 앱 시작, 예약 없음 → 예약 없는 홈, 확정 → 상담까지 n일. 수령 뒤의 홈은 Frame.tsx가 고른다 */}
        <Route index element={<HomePage />} />
        {/* 2단계 알림톡 링크 → 앱 시작 → 이름 · 번호 → 동의 (#127) */}
        <Route path={`${LINK_PREFIX.slice(1)}:linkCode`} element={<LinkOpenPage />} />
        <Route path="start" element={<StartPage />} />
        <Route path="start/link" element={<StartLinkPage />} />
        <Route path="start/consent" element={<StartConsentPage />} />
        {/* 약을 받기 전의 상담 · 내 경과 · 내 정보. 약을 받은 뒤에는 같은 주소를 틀(Frame.tsx)이 stage6/CourseTabs.tsx로 그린다 */}
        <Route path="consult" element={<ConsultPage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="me" element={<MePage />} />
        <Route path="me/consent" element={<ConsentPage />} />
        {/* 약을 받은 뒤에만 있는 화면(점검 · 지금 컨디션 · 질문, stage6/CourseTabs.tsx) — 받기 전에 열면 홈으로 */}
        {["me/alarm", "check-in", "condition", "consult/ask", "consult/questions", "consult/asked/:id"].map((path) => (
          <Route key={path} path={path} element={<Navigate to="/" replace />} />
        ))}
        {/* 2단계 상담 전 체크 — 순서 규칙은 rules/check/order.ts */}
        <Route path="check" element={<CheckPage />} />
      </Route>
      {routes.map((r) => (
        <Route key={r.path} path={r.path} element={r.element} />
      ))}
      {/* 없는 주소는 빈 화면 대신 홈으로 */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
