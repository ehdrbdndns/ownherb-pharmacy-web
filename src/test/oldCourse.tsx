// 옛 6단계 화면(복약 중 홈 · 상담 목록 · 경과 리포트)의 시험용 그리기 — #146이 옛 화면과 함께 지운다.
// 손님은 이제 새 네 탭을 본다(#145, 시험은 app/stage6/CourseTabs.test.tsx). 옛 화면 코드는 #146이 지울 때까지 남아 있어서, 그 시험도 내용을 바꾸지 않고 남겨 둔다:
// '복약 정보 받기'만 없는 것으로 두면 앱은 옛 화면으로 간다. 그러면 탭 틀은 앱 연결 · 동의를 마친 사람에게만
// 나오므로, 연결하지 않은 채 수령 완료부터 하는 시험은 같은 이름(김지수)으로 연결 · 동의해 둔다.
import { createMemoryMock } from "../mock";
import { linkedMock } from "./onboard";
import { renderApp } from "./renderApp";

export function renderOldCourse({ now, mock = createMemoryMock(now ? { now } : { now: new Date("2026-12-14T00:00:00Z") }), ...rest }: Parameters<typeof renderApp>[0] = {}) {
  mock.api.course.info = async () => null;
  const link = () => {
    if (!mock.store.get("course.current") || mock.store.get("link.status")) return;
    const seed = linkedMock({ now: mock.clock.now() });
    for (const key of ["link.status", "link.consent"]) mock.store.set(key, seed.store.get(key));
  };
  link();
  const { completePickup } = mock.demo;
  mock.demo.completePickup = (input) => {
    const doc = completePickup(input);
    link();
    mock.notify();
    return doc;
  };
  return renderApp({ now, mock, ...rest });
}
