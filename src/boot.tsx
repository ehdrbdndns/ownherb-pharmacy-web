// 끼우는 곳 — 어떤 API 구현 · 시계 · 덧붙임 경로(시연 페이지 · 부품 모음 · 시안)를 쓸지 정하는 유일한 파일.
// 지금: 브라우저 저장소 가짜 구현 + 시연 조정 페이지(/demo) + 부품 모음 화면(/parts) + 6단계 모음(/stage6) + 대표 화면 시안(/mockups).
//   고객 화면 위에는 아무것도 얹지 않는다. 시연은 같은 브라우저의 다른 탭에서 /demo를 열어 조정하고,
//   고객 탭은 storage 이벤트로 새로 고침 없이 바뀐다(가짜 구현) · '처음으로'면 처음 화면으로 간다(followDemoReset).
// 전달 때: src/mock · src/demo 폴더를 지우고 이 파일만 아래처럼 바꾼다 (서버 API는 2단계까지 3개 + 6단계 course 4개 — docs/remove-mock.md).
//   import { systemClock } from "./api/clock";
//   import { createHttpServer } from "./api/http";   // 회사 API가 오면 만든다 (Server, src/api/server.ts)
//   import { browserStore, createClient } from "./client";
//   export function boot(): Boot { return { api: createClient(createHttpServer(), browserStore(), () => systemClock.now()), clock: systemClock }; }
import type { Clock } from "./api/clock";
import type { ExtraRoute } from "./app/App";
import type { PharmacyApi } from "./api/types";
import { demoRoute } from "./demo/DemoPage";
import { partsRoute } from "./demo/PartsGallery";
import { mockupRoutes } from "./demo/mockups";
import { stage6Routes } from "./demo/stage6/Gallery";
import { followDemoReset } from "./demo/sync";
import { createBrowserMock } from "./mock";

export interface Boot {
  api: PharmacyApi;
  clock: Clock;
  /** 주 메뉴 틀 밖에 덧붙이는 경로 (시연 페이지 · 부품 모음 · 시안). 전달 때는 없다. */
  routes?: ExtraRoute[];
}

export function boot(): Boot {
  const mock = createBrowserMock();
  followDemoReset();
  return { api: mock.api, clock: mock.clock, routes: [demoRoute(mock.demo), partsRoute, ...stage6Routes, ...mockupRoutes] };
}
