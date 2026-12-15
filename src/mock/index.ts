// 가짜 구현 (Mock) — 전달 때 이 폴더를 통째로 지운다. src/boot.tsx와 시험 도구(src/test)만 이 폴더를 가져온다.
import type { Clock } from "../api/clock";
import type { Course, NoticeCard, PharmacyApi } from "../api/types";
import { nextCheckInDate } from "../rules/course/checkin";
import { daysBetween, kstDate } from "../rules/date";
import { createAskMock, type AskDemo } from "./ask";
import { createBookingMock, type BookingDemo } from "./booking";
import { createCheckMock, type GuardianDemo } from "./check";
import { createCheckInMock } from "./checkin";
import type { MockContext } from "./context";
import { createContinueMock, type ContinueDemo } from "./continue";
import { createCourseMock, type CourseDemo } from "./course";
import { createReportMock, type ReportDemo } from "./report";
import { browserStore, memoryStore, type MockStore } from "./store";

export { DEMO_CODE } from "./booking";
export { DEMO_PICKUP_PRESETS, type PickupInput } from "./course";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 시연 페이지가 쓰는 상담실 흉내 동작. 영역 파일이 자기 동작 묶음(예: BookingDemo)을 만들고 여기에 & 로 잇는다.
 * 데이터를 바꾸는 동작은 화면에 보일 결과 글을 돌려주고, 끝에 ctx.notify()로 화면을 다시 불러오게 한다.
 */
export interface DemoControls extends BookingDemo, CourseDemo, AskDemo, ContinueDemo, GuardianDemo, ReportDemo {
  /** 저장된 데이터를 모두 지우고 시계도 처음으로 */
  reset(): void;
  /** 시계를 days일 앞으로 */
  advanceDays(days: number): void;
  /** 시계를 다음 점검 날로 (2026-12-14 결정 R1). 결과 글을 돌려준다 */
  toNextCheckIn(): string;
}

export interface Mock {
  api: PharmacyApi;
  clock: Clock;
  demo: DemoControls;
  /** 가짜 구현의 저장소 (시험에서 미리 채울 때) */
  store: MockStore;
  /** 저장소가 밖에서 바뀌었다고 화면에 알린다 — 시연 페이지 동작 뒤와 같은 길(시계 리스너 → useApiData 다시 불러오기) */
  notify(): void;
}

/** 저장소 위에 가짜 API · 시계 · 시연 동작을 만든다. base는 '실제' 시각(시험은 고정값). seedDemo = 시연용 예시 데이터(다른 고객 예약 …)를 채움 */
export function createMock(store: MockStore, base: () => Date, { seedDemo = false }: { seedDemo?: boolean } = {}): Mock {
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

  type StoredNotice = NoticeCard & { dismissed?: boolean };
  const notices = () => store.get<StoredNotice[]>("notices") ?? [];
  let seq = 0;
  const ctx: MockContext = {
    store,
    now: clock.now,
    notify,
    newId: (prefix) => `${prefix}-${clock.now().getTime().toString(36)}-${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    addNotice: (card) => store.set("notices", [...notices(), { ...card, id: ctx.newId("n"), createdAt: clock.now().toISOString() }]),
  };

  const bookingMock = createBookingMock(ctx, { seedDemo });
  const courseMock = createCourseMock(ctx);
  const askMock = createAskMock(ctx);
  const continueMock = createContinueMock(ctx);
  const checkInMock = createCheckInMock(ctx);
  const reportMock = createReportMock(ctx, checkInMock.api.submitCheckIn);
  const checkMock = createCheckMock(ctx, { bookings: bookingMock.api.booking.mine, linkStatus: bookingMock.api.link.status });

  const api: PharmacyApi = {
    ...bookingMock.api,
    link: { ...bookingMock.api.link, ...checkMock.api.link },
    check: checkMock.api.check,
    course: { ...courseMock.api.course, ...askMock.api, ...continueMock.api, ...checkInMock.api, ...reportMock.api },
    notices: {
      list: async () =>
        notices()
          .filter((n) => !n.dismissed)
          .reverse()
          .map(({ dismissed: _d, ...n }) => n),
      dismiss: async (id) => store.set("notices", notices().map((n) => (n.id === id ? { ...n, dismissed: true } : n))),
    },
  };

  const demo: DemoControls = {
    ...bookingMock.demo,
    ...courseMock.demo,
    ...askMock.demo,
    ...continueMock.demo,
    ...checkMock.demo,
    ...reportMock.demo,
    reset: () => {
      store.clear();
      notify();
    },
    advanceDays: (days) => {
      store.set("clock.offsetMs", offsetMs() + days * DAY_MS);
      notify();
    },
    toNextCheckIn: () => {
      const course = store.get<Course>("course.current");
      if (!course) return "복약 중일 때 쓸 수 있어요";
      const today = kstDate(clock.now());
      const next = nextCheckInDate(course, today);
      if (!next) return "남은 점검 날이 없어요";
      demo.advanceDays(daysBetween(today, next.date));
      return `점검 날(${next.day}일째 · ${next.stage})로 넘겼어요`;
    },
  };

  return { api, clock, demo, store, notify };
}

/** 시험용: 메모리에만 두고 시각은 now에 고정 */
export function createMemoryMock({ now = new Date() }: { now?: Date } = {}): Mock {
  const fixed = now.getTime();
  return createMock(memoryStore(), () => new Date(fixed));
}

/**
 * 시연용: 브라우저 저장소(localStorage)에 두고 시각은 실제 시각 + 넘긴 날짜.
 * 다른 탭(시연 페이지 /demo)이 같은 저장소를 바꾸면 브라우저가 이 탭에 storage 이벤트를 보낸다 →
 * 시연 페이지 동작 뒤와 같은 notify()로 화면이 새로 고침 없이 다시 불러온다. 한 동작이 키 여러 개를 바꾸므로 잠깐 모아 한 번만 알린다.
 */
export function createBrowserMock(storage: Storage = localStorage, { win = typeof window === "undefined" ? undefined : window }: { win?: Window } = {}): Mock {
  const mock = createMock(browserStore(storage, STORE_PREFIX), () => new Date(), { seedDemo: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  win?.addEventListener("storage", (e) => {
    if (e.storageArea !== storage || (e.key !== null && !e.key.startsWith(STORE_PREFIX))) return;
    clearTimeout(timer);
    timer = setTimeout(mock.notify, TAB_SYNC_MS);
  });
  return mock;
}

/** 브라우저 저장소 키 앞에 붙는 것 */
const STORE_PREFIX = "pharmacy-web:";
/** 다른 탭의 바뀜을 모으는 시간 */
const TAB_SYNC_MS = 30;
