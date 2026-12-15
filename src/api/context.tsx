// 화면이 API 묶음과 시계를 꺼내 쓰는 곳. 구현은 AppProviders가 위에서 넣는다.
import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from "react";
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

/**
 * API 묶음에서 데이터를 불러온다. 시계 리스너(날짜 넘기기 · 처음으로 · 시연 페이지 동작)와 창으로 돌아올 때 다시 불러온다.
 * load는 useApi()로 받은 api를 쓰는 함수. deps가 바뀌면 다시 불러온다.
 * data가 undefined면 아직 불러오는 중 — 화면은 SkeletonScreen을 보인다.
 */
export function useApiData<T>(load: (api: PharmacyApi) => Promise<T>, deps: unknown[] = []): { data: T | undefined; reload: () => Promise<void> } {
  const api = useApi();
  const clock = useClock();
  const [data, setData] = useState<T>();
  const loadRef = useRef(load);
  loadRef.current = load;
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++seq.current;
    const next = await loadRef.current(api);
    if (mine === seq.current) setData(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ...deps]);
  useEffect(() => {
    void reload();
    const onVisible = () => document.visibilityState === "visible" && void reload();
    document.addEventListener("visibilitychange", onVisible);
    const off = clock.subscribe(() => void reload());
    return () => {
      off();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [clock, reload]);
  return { data, reload };
}
