import { useEffect, type ReactNode } from "react";
import { Route, Routes } from "react-router";
import { Frame } from "./Frame";
import { AskedPage } from "./ask/AskedPage";
import { AskPage } from "./ask/AskPage";
import { ConsultPage } from "./ask/ConsultPage";
import { BookConfirmPage } from "./booking/BookConfirmPage";
import { BookLinkPage } from "./booking/BookLinkPage";
import { BookPage } from "./booking/BookPage";
import { CheckPage } from "./check/CheckPage";
import { CheckInPage, ConditionPage } from "./checkin/CheckInPages";
import { MePage } from "./me/MePage";
import { applySavedTextSize } from "./me/textSizePref";
import { StartConsentPage, StartLinkPage, StartPage } from "./onboarding/StartPages";
import { HomePage } from "./pages/HomePage";
import { ProgressPage } from "./progress/ProgressPage";

/** 주 메뉴 틀 밖에 덧붙이는 경로 (부품 모음처럼 시연 · 개발용). src/boot.tsx가 정하고 전달 때는 없다. */
export interface ExtraRoute {
  path: string;
  element: ReactNode;
}

/** 고객 웹 화면 전체. overlay는 시연 판처럼 화면 위에 얹는 것, routes는 덧붙이는 경로(전달 때는 둘 다 비운다). */
export function App({ overlay, routes = [] }: { overlay?: ReactNode; routes?: ExtraRoute[] }) {
  // 저장해 둔 글자 크게 보기를 처음 한 번 적용한다 (me/textSizePref.ts)
  useEffect(applySavedTextSize, []);
  return (
    <>
      <Routes>
        {/* 틀: 6단계(수령 완료) 전에는 탭 없는 온보딩 틀, 뒤에는 탭 틀 (Frame.tsx · 이슈 #120) */}
        <Route element={<Frame />}>
          {/* 홈 = 단계마다 다른 화면: 앱 연결 전 → /start, 소개 · 예약 확인 중 · 상담까지 n일, 수령 뒤 복약 중 홈 */}
          <Route index element={<HomePage />} />
          {/* 2단계 앱 시작 → 연결 → 동의 */}
          <Route path="start" element={<StartPage />} />
          <Route path="start/link" element={<StartLinkPage />} />
          <Route path="start/consent" element={<StartConsentPage />} />
          {/* 상담 탭 = 한약사에게 묻기 (#116) */}
          <Route path="consult" element={<ConsultPage />} />
          <Route path="consult/ask" element={<AskPage />} />
          <Route path="consult/asked/:id" element={<AskedPage />} />
          {/* 내 경과 = 경과 리포트 · 내 기록 막대 (#115) */}
          <Route path="progress" element={<ProgressPage />} />
          <Route path="me" element={<MePage />} />
          {/* 6단계 오늘의 점검 · 지금 컨디션 (#114) — 규칙은 rules/course/checkin.ts · rules/course/safety.ts */}
          <Route path="check-in" element={<CheckInPage />} />
          <Route path="condition" element={<ConditionPage />} />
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
