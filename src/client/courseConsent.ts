// 약을 받은 뒤 '내 정보'의 켜기 · '동의 내역' (#145) — 이 휴대폰 안에 둔다. 서버에도 알리는 일은 index.ts가 한다 (#146).
// 앱 동의(link.consent)에 같은 항목이 있으면 그 기록이 기준이고, 없는 항목(카카오 계정) · 바뀐 기록 · '확인했어요'만 link.course에 둔다.
// 앱 동의 기록이 아예 없으면 고른 것을 모두 link.course에 둔다 — 받지 않은 필수 동의를 만들어 내지 않는다.
import type { AppConsent, AppOptKey, ConsentChanges, ConsentKey, ConsentRecord, CourseConsents, OptionalConsents } from "../api/types";
import { APP_OPT } from "../rules/check/consent";
import { kstTime } from "../rules/date";
import { CONSENT_ITEMS } from "../rules/stage6/consents";
import type { KeyStore } from "./store";

/** 바꾼 것 가운데 선택 동의만 — 필수는 바뀌지 않는다 */
export const optionalOf = (changes: ConsentChanges) =>
  Object.fromEntries(CONSENT_ITEMS.filter((x) => !x.required && changes[x.key] !== undefined).map((x) => [x.key, changes[x.key]])) as OptionalConsents;

interface Saved {
  opt?: ConsentChanges;
  history?: ConsentRecord[];
  seen?: boolean;
}

export function createCourseConsent(store: KeyStore, now: () => Date) {
  const app = () => store.get<AppConsent>("link.consent");
  const saved = () => store.get<Saved>("link.course") ?? {};

  return {
    /** guard = 받아 둔 보호자 동의가 있나. 필요 없는 손님이면 undefined */
    read(guard: boolean | undefined): CourseConsents {
      const c = app();
      const { opt, history = [], seen } = saved();
      return {
        consents: {
          pi: !!c?.req.basic,
          health: !!c?.req.sens,
          ...(guard === undefined ? {} : { guard }),
          ...{ kakao: false, noti: false, track: false, wear: false, mkt: false, hq: false },
          ...opt,
          ...c?.opt,
        },
        history: [...history, ...(c ? [{ text: "동의 (필수 2) · 오너브 앱" }] : [])],
        ask: !c && !seen && !history.length,
        // 원문 consentOff(:60664) = 기록이 있고 그 값이 꺼짐일 때만
        alertsOff: (c?.opt.noti ?? opt?.noti) === false,
      };
    },
    save(changes: ConsentChanges, from: "list" | "switch") {
      const c = app();
      const old = saved();
      const picked = optionalOf(changes);
      const optional = CONSENT_ITEMS.filter((x) => x.key in picked);
      // 글과 '때'는 원문 그대로: 동의 내역에서 저장하면 때가 있고(:6330), 내 정보의 켜기는 때가 없다(:61538)
      const records = optional.map((x): ConsentRecord => {
        const word = changes[x.key] ? "동의" : "철회";
        return from === "list" ? { at: kstTime(now()), text: `${x.title} · ${word} · 카카오 질문 페이지` } : { text: `${x.title} ${word} · 오너브 앱` };
      });
      if (c) {
        const inApp = Object.fromEntries(Object.entries(picked).filter(([k]) => (APP_OPT as ConsentKey[]).includes(k as ConsentKey))) as Partial<Record<AppOptKey, boolean>>;
        if (Object.keys(inApp).length) store.set("link.consent", { ...c, opt: { ...c.opt, ...inApp }, updatedAt: now().toISOString() });
      }
      store.set("link.course", { ...old, opt: { ...old.opt, ...picked }, history: [...records.reverse(), ...(old.history ?? [])] });
    },
    confirm() {
      store.set("link.course", { ...saved(), seen: true });
    },
  };
}
