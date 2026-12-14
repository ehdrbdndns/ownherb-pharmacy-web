// 끼우는 곳 — 어떤 API 구현 · 시계 · 덧붙임 화면(시연 판)을 쓸지 정하는 유일한 파일.
// 지금: 브라우저 저장소 가짜 구현 + 시연 판 + 부품 모음 화면(/parts) + 대표 화면 시안(/mockups).
// 전달 때: src/mock · src/demo 폴더를 지우고 이 파일만 아래처럼 바꾼다.
//   import { systemClock } from "./api/clock";
//   import { createHttpApi } from "./api/http";   // 회사 API 목록이 오면 만든다
//   export function boot(): Boot { return { api: createHttpApi(), clock: systemClock }; }
import type { ReactNode } from "react";
import type { Clock } from "./api/clock";
import type { ExtraRoute } from "./app/App";
import type { PharmacyApi } from "./api/types";
import { DemoPanel } from "./demo/DemoPanel";
import { partsRoute } from "./demo/PartsGallery";
import { mockupRoutes } from "./demo/mockups";
import { createBrowserMock } from "./mock";

export interface Boot {
  api: PharmacyApi;
  clock: Clock;
  /** 화면 위에 얹는 것 (시연 판). 전달 때는 없다. */
  overlay?: ReactNode;
  /** 주 메뉴 틀 밖에 덧붙이는 경로 (부품 모음 · 시안). 전달 때는 없다. */
  routes?: ExtraRoute[];
}

export function boot(): Boot {
  const mock = createBrowserMock();
  return { api: mock.api, clock: mock.clock, overlay: <DemoPanel controls={mock.demo} />, routes: [partsRoute, ...mockupRoutes] };
}
