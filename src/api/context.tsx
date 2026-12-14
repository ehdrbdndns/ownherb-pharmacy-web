// 화면이 API 묶음과 시계를 꺼내 쓰는 곳. 구현은 AppProviders가 위에서 넣는다.
import { createContext, useContext, useEffect, useReducer } from "react";
import type { Clock } from "./clock";
import type { PharmacyApi } from "./types";

export const ApiContext = createContext<PharmacyApi | null>(null);
export const ClockContext = createContext<Clock | null>(null);

export function useApi(): PharmacyApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error("API 묶음이 없어요 — AppProviders로 감싸 주세요");
  return api;
}

export function useClock(): Clock {
  const clock = useContext(ClockContext);
  if (!clock) throw new Error("시계가 없어요 — AppProviders로 감싸 주세요");
  return clock;
}

/** 지금 시각. 시계가 바뀌면(날짜 넘기기 · 처음으로) 다시 그린다. */
export function useNow(): Date {
  const clock = useClock();
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => clock.subscribe(rerender), [clock]);
  return clock.now();
}
