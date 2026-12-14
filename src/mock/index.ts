// 가짜 구현 (Mock) — 전달 때 이 폴더를 통째로 지운다. src/boot.tsx와 시험 도구(src/test)만 이 폴더를 가져온다.
import type { Clock } from "../api/clock";
import type { PharmacyApi } from "../api/types";
import { browserStore, memoryStore, type MockStore } from "./store";

const DAY_MS = 24 * 60 * 60 * 1000;

/** 시연 판이 쓰는 상담실 흉내 동작. 상담실 티켓들이 여기에 함수를 더한다(예약 승인 · 수령 완료 …). */
export interface DemoControls {
  /** 저장된 데이터를 모두 지우고 시계도 처음으로 */
  reset(): void;
  /** 시계를 days일 앞으로 */
  advanceDays(days: number): void;
}

export interface Mock {
  api: PharmacyApi;
  clock: Clock;
  demo: DemoControls;
  /** 가짜 구현의 저장소 (시험에서 미리 채울 때) */
  store: MockStore;
}

/** 저장소 위에 가짜 API · 시계 · 시연 동작을 만든다. base는 '실제' 시각(시험은 고정값). */
export function createMock(store: MockStore, base: () => Date): Mock {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  const offsetMs = () => store.get<number>("clock.offsetMs") ?? 0;

  const clock: Clock = {
    now: () => new Date(base().getTime() + offsetMs()),
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };

  const api: PharmacyApi = {
    booking: {},
    link: {},
    check: {},
    course: {},
    notices: {
      list: async () => store.get("notices") ?? [],
    },
  };

  const demo: DemoControls = {
    reset: () => {
      store.clear();
      notify();
    },
    advanceDays: (days) => {
      store.set("clock.offsetMs", offsetMs() + days * DAY_MS);
      notify();
    },
  };

  return { api, clock, demo, store };
}

/** 시험용: 메모리에만 두고 시각은 now에 고정 */
export function createMemoryMock({ now = new Date() }: { now?: Date } = {}): Mock {
  const fixed = now.getTime();
  return createMock(memoryStore(), () => new Date(fixed));
}

/** 시연용: 브라우저 저장소(localStorage)에 두고 시각은 실제 시각 + 넘긴 날짜 */
export function createBrowserMock(storage: Storage = localStorage): Mock {
  return createMock(browserStore(storage), () => new Date());
}
