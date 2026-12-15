// 가짜 구현 — 이어서 받기 광고 수신(선택) · 조제 보류 / 진료 뒤 재방문 (티켓 #117). 전달 때 src/mock과 함께 지운다.
// 저장 키: course.marketing(고른 것) · course.hold(보류 안내) · link.consent(앱 동의 기록, 체크 티켓 #109 몫 — 있으면 opt.mkt에 함께 저장)
// 규칙 근거: raw/assignment/v3/ownherb-pharmacy-v13.15R.html:59775-59810 (ap19Mkt: 받을게요 → 앱 동의 mkt = 1, 괜찮아요 → 다시 안 묻고 기록) · :59861-59869 (holdState)
import type { ContinueMarketing, CourseApi, CourseHold } from "../api/types";
import type { MockContext } from "./context";

/** 앱 동의 기록(link.consent)에서 이 시험이 읽고 쓰는 부분만 — 나머지 모양은 체크 티켓이 정한다 */
interface ConsentLike {
  opt?: Record<string, boolean>;
  updatedAt?: string;
}

export interface ContinueDemo {
  /** 시연 페이지: 조제 보류('hold', 확인할 답 N건) · 진료 뒤 재방문('defer')을 건다. 결과 글을 돌려준다 */
  setHold(kind: CourseHold["kind"], checkCount?: number): string;
  /** 시연 페이지: 보류를 푼다 */
  clearHold(): string;
}

export function createContinueMock(ctx: MockContext) {
  const { store } = ctx;
  const consent = () => store.get<ConsentLike>("link.consent") ?? null;

  const api: Pick<CourseApi, "continueMarketing" | "setContinueMarketing" | "hold"> = {
    continueMarketing: async (): Promise<ContinueMarketing> => {
      const c = consent();
      const picked = store.get<"agree" | "decline">("course.marketing");
      // 앱 동의 기록이 있으면 그 값이 기준 (내 정보에서 끄면 다시 묻는다). 없으면 여기서 고른 것
      if (c) return c.opt?.mkt ? "agree" : picked === "decline" ? "decline" : "unset";
      return picked ?? "unset";
    },
    setContinueMarketing: async (agree) => {
      store.set("course.marketing", agree ? "agree" : "decline");
      const c = consent();
      if (c) store.set("link.consent", { ...c, opt: { ...c.opt, mkt: agree }, updatedAt: ctx.now().toISOString() });
    },
    hold: async () => store.get<CourseHold>("course.hold") ?? null,
  };

  const demo: ContinueDemo = {
    setHold: (kind, checkCount = 3) => {
      store.set("course.hold", kind === "hold" ? { kind, checkCount } : { kind });
      ctx.notify();
      return kind === "hold" ? `조제 보류로 바꿨어요 (확인할 답 ${checkCount}건)` : "진료 뒤 재방문으로 미뤘어요";
    },
    clearHold: () => {
      if (!store.get("course.hold")) return "풀 보류가 없어요";
      store.set("course.hold", null);
      ctx.notify();
      return "보류를 풀었어요";
    },
  };

  return { api, demo };
}
