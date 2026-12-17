import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom은 scrollTo를 만들지 않고 'Not implemented'만 찍는다 — 빈 함수로 둔다 (시험은 vi.spyOn으로 부른 것을 본다)
window.scrollTo = (() => {}) as typeof window.scrollTo;

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear(); // 알림톡 링크 예약코드 (app/onboarding/linkCode.ts)
});
