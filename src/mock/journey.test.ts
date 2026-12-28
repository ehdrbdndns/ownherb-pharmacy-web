// 전체 여정 하나 — API 묶음(메모리 가짜 구현) 위에서 2 → 6단계를 끝까지 (리뷰 지적, 2026-12-14 · ADR 0003).
// 네이버 예약 들어옴(시연 · 알림톡 링크) → 링크 열기 → 이름 · 번호로 앱 연결 → 상담 전 체크 → 보내기 → 수령 완료 → 점검 알림 → 점검 → 지금 컨디션 → 질문과 답.
// 화면은 보지 않는다 — 고객 화면이 부르는 API와 상담실이 하는 시연 동작만 쓴다 (화면 여정은 e2e journey.ego.js).
import type { CheckAnswers } from "../api/types";
import { createMemoryMock } from ".";
import { setAllNo, setDx } from "../rules/check/life";
import { newAnswers } from "../rules/check/order";

// 2026-12-14 (월) 14:00 KST
const NOW = new Date("2026-12-14T05:00:00Z");
const ME = { name: "김민지", phone: "010-1234-5678" };

it("네이버 예약 → 링크 → 연결 → 동의 → 체크 → 보내기 → 수령 완료 → 점검 알림 → 점검 → 지금 컨디션 → 질문과 답", async () => {
  const { api, demo, store } = createMemoryMock({ now: NOW });

  // 네이버 예약이 들어와 약국이 확인함(시연 '네이버 예약 들어옴') → 예약 확정 알림톡의 링크(/r/예약코드) → 이름 · 번호로 연결 (인증번호 없음)
  const booked = demo.naverBooking({ ...ME, date: "2026-12-15", time: "11:00" });
  expect(booked.text).toMatch(/확정/);
  const code = booked.link!.slice("/r/".length);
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

  // 방문 날 매장 수령 완료(2일치) → 복약 문서
  demo.advanceDays(1);
  expect(demo.completePickup({ preset: "tang-2", days: 2, receivedOn: "2026-12-15" })).not.toMatch(/골라|넣어|뒤예요/);
  const { course } = (await api.course.info())!;
  expect(course).toMatchObject({ name: ME.name, age: 36, sex: "남", firstVisit: "2026-12-15" });
  expect(course.checks.map((c) => `${c.day} ${c.stage}`)).toEqual(["9 다 드신 뒤"]);

  // 점검 알림을 끄고 켜면 서버도 안다 (알림톡은 서버가 보낸다)
  await api.link.saveCourseConsents({ noti: false }, "switch");
  expect(store.get("course.consents")).toEqual({ noti: false });
  await api.link.saveCourseConsents({ noti: true }, "switch");
  expect(store.get("course.consents")).toEqual({ noti: true });

  // 다음 점검 날(9일째)로 → 다 드신 뒤 점검, 묽은 변 '예' → 연락 필요
  expect(demo.toNextCheckIn()).toBe("점검 날(9일째 · 다 드신 뒤)로 넘겼어요");
  expect(await api.course.answer({ kind: "check-in", day: 9, scores: [4, 1], overall: "better", onTime: "mostly", safety: { new: false, dia: true, med: false } })).toEqual({ contact: true });

  // 지금 컨디션 · 질문 → 상담실 답
  expect(await api.course.answer({ kind: "condition", scores: [3, 0] })).toEqual({ contact: false });
  await api.course.ask({ cat: "life", text: "커피 마셔도 되나요?" });
  expect(demo.answerQuestion()).toMatch(/커피/);
  const info = (await api.course.info())!;
  expect(info.answers.map((a) => a.scores)).toEqual([[4, 1], [3, 0]]);
  expect(info.questions).toMatchObject([{ text: "커피 마셔도 되나요?", answer: { by: "박 한약사" } }]);
});
