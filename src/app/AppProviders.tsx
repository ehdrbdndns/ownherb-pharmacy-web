import type { ReactNode } from "react";
import type { Clock } from "../api/clock";
import { ApiContext, ClockContext } from "../api/context";
import type { PharmacyApi } from "../api/types";

/** API 묶음과 시계를 화면 전체에 넣는다. 어떤 구현을 넣을지는 src/boot.tsx(또는 시험 도구)가 정한다. */
export function AppProviders({ api, clock, children }: { api: PharmacyApi; clock: Clock; children: ReactNode }) {
  return (
    <ApiContext.Provider value={api}>
      <ClockContext.Provider value={clock}>{children}</ClockContext.Provider>
    </ApiContext.Provider>
  );
}
