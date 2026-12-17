// 전체 여정 하나 — API 묶음(메모리 가짜 구현) 위에서 2 → 6단계를 끝까지 (리뷰 지적, 2026-12-14 · ADR 0003).
// 네이버 예약 들어옴(시연 · 알림톡 링크) → 링크 열기 → 이름 · 번호로 앱 연결 → 상담 전 체크 → 보내기 → 수령 완료 → 점검 → 경보 → 연락 완료 → 경과 리포트.
// 화면은 보지 않는다 — 고객 화면이 부르는 API와 상담실이 하는 시연 동작만 쓴다 (화면 여정은 e2e journey.ego.js).
import type { CheckAnswers, CheckInAnswers } from "../api/types";
import { createMemoryMock } from ".";
import { setAllNo, setDx } from "../rules/check/life";
import { newAnswers } from "../rules/check/order";
import { recordBars } from "../rules/course/report";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김민지", phone: "010-1234-5678" };
const K = ["K01", "K02", "K03", "K04", "K05", "K06", "K07", "K08", "K09", "K10", "K11", "K12", "K13", "K14", "K15"];

it("네이버 예약 → 링크 → 연결 → 동의 → 체크 → 보내기 → 수령 완료 → 점검 → 경보 → 연락 완료 → 경과 리포트", async () => {
  const { api, demo } = createMemoryMock({ now: NOW });

  // 네이버 예약이 들어와 약국이 확인함(시연 '네이버 예약 들어옴') → 예약 확정 알림톡의 링크(/r/예약코드) → 링크 열기 → 이름 · 번호로 연결 (인증번호 없음)
  const booked = demo.naverBooking({ ...ME, date: "2026-12-15", time: "11:00" });
  expect(booked.text).toMatch(/확정/);
  const code = booked.link!.slice("/r/".length);
  expect(await api.link.openLink(code)).toBe(true);
  await expect(api.link.connect({ linkCode: code, name: ME.name, phone: "010-1234-0000" })).rejects.toMatchObject({ code: "no-match" });
  expect(await api.link.connect({ linkCode: code, ...ME })).toEqual({ linked: true, name: ME.name, phone: "01012345678" }); // 저장은 숫자만 (#129)
  expect(await api.booking.mine()).toMatchObject([{ date: "2026-12-15", time: "11:00", status: "확정", target: "본인", name: ME.name }]);

  // 2단계 상담 전 체크: 앱 동의 → 이어서 하기 저장 → 보내기 (잠들기 2 · 1순위 고민 '잠들기 어려움' 4)
  expect(await api.check.status()).toMatchObject({ state: "ready", target: "self" });
  await api.link.saveConsent({ req: { age: true, basic: true, sens: true }, opt: { noti: true, track: true, hq: false, mkt: false, wear: false } });
  const answers: CheckAnswers = {
    ...newAnswers(),
    birth: "19900501",
    sex: "남",
    height: 140,
    weight: 35,
    start: "body",
    body: { none: false, regions: [6], picks: { "6.1.0": { since: 2, days: 2, intensity: 4 } } },
    priority: { id: "6.1.0", value: 4 },
    health: setAllNo({ answers: setDx(newAnswers(), "없음"), age: 36, sex: "남" }).health,
  };
  await api.check.saveDraft(answers);
  expect(await api.check.status()).toMatchObject({ state: "in-progress" });
  await api.check.submit(answers);
  expect(await api.check.status()).toMatchObject({ state: "sent" });

  // 방문 날 매장 수령 완료(2일치) → 복약 문서 · 복용 전 기준
  demo.advanceDays(1);
  expect(demo.completePickup({ preset: "tang-2", days: 2, receivedOn: "2026-12-15" })).not.toMatch(/골라|넣어|뒤예요/);
  const course = (await api.course.current())!;
  expect(course.baseline).toMatchObject({ priority: { label: "잠들기 어려움", value: 4 } });
  expect(course.checks.map((c) => `${c.day} ${c.stage}`)).toEqual(["9 다 드신 뒤"]);

  // 점검: 다음 점검 날(9일째)로 → 다 드신 뒤 점검, 하루 3번 이상 묽은 변 '예' → 안전 신호 '오늘 연락' · 경보
  expect(demo.toNextCheckIn()).toBe("점검 날(9일째 · 다 드신 뒤)로 넘겼어요");
  const checkIn: CheckInAnswers = {
    sideAny: false,
    side: [],
    core: { ...Object.fromEntries(K.map((k) => [k, { days: 0 }])), A02: { direction: 1 } },
    priority: 1,
    overall: 2,
    loose: true,
    newMed: false,
    surgery: false,
  };
  const { record, alert } = await api.course.submitCheckIn(9, checkIn);
  expect(record).toMatchObject({ kind: "check-in", day: 9, stage: "다 드신 뒤", safety: "today", sum: 0 });
  expect(alert).toMatchObject({ status: "연락 필요", reasons: [{ kind: "loose" }] });

  // 경보: 연락 완료 전에는 리포트 없음 · 내 경과 막대에도 다 드신 뒤 기록이 없다
  expect(await api.course.report()).toBeNull();
  expect(recordBars(course, await api.course.checkIns(), await api.course.alerts())).toMatchObject({ before: { value: 2 }, latest: null, held: true });

  // 연락 완료(상담실) → 경과 리포트 발송
  expect(demo.contactAlerts()).toBe("경보 1건 연락 완료 · 경과 리포트를 보냈어요");
  expect((await api.course.alerts())[0]).toMatchObject({ status: "연락 완료" });
  const report = await api.course.report();
  expect(report).toMatchObject({
    day: 9,
    from: { label: "복용 전" },
    priority: { label: "잠들기 어려움", from: 4, to: 1 },
    sum: { from: 2, to: 0 },
    changed: [{ id: "K05", from: 2, to: 0 }],
  });
  expect(recordBars(course, await api.course.checkIns(), await api.course.alerts())).toMatchObject({ latest: { label: "9일째", value: 0 }, held: false });
});
