// 화면 시험 도우미: 2단계 앱 시작 → 연결 → 동의를 화면으로 지나간다 (이슈 #120 → #123).
// 예약이 없으면 동의 뒤 예약 없는 홈('아직 예약이 없어요' + '상담 예약하기' 칸, #124)이다. 연결 뒤 단계(상담까지 n일 …)만 볼 시험은 이 함수로 온보딩을 끝내고 시작한다.
// 예약은 네이버 예약으로만 들어온다(ADR 0003) — 시험은 시연 동작 demo.naverBooking(또는 시연 판 [네이버 예약 들어옴])으로 확정 예약을 넣는다.
import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { createMemoryMock, DEMO_CODE, type Mock } from "../mock";
import { APP_CONS_VERSION } from "../rules/check/consent";

/** consent: all = 전체 동의 · required = 필수만 */
export async function onboard(user: UserEvent, { name = "김지수", phone = "010-1234-5678", consent = "all" }: { name?: string; phone?: string; consent?: "all" | "required" } = {}) {
  await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
  await user.type(await screen.findByRole("textbox", { name: "이름" }), name);
  await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), phone);
  await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
  await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), DEMO_CODE);
  await user.click(screen.getByRole("button", { name: "확인" }));
  await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
  if (consent === "all") await user.click(screen.getByRole("checkbox", { name: "전체 동의 (선택 포함)" }));
  else for (const n of [/만 14세 이상입니다/, /앱 이용 · 개인정보 수집/, /건강 관련 민감정보/]) await user.click(screen.getByRole("checkbox", { name: n }));
  await user.click(screen.getByRole("button", { name: "동의하고 시작" }));
  await screen.findByRole("heading", { level: 1, name: "아직 예약이 없어요" });
}

/** 앱 연결 · 앱 동의까지 끝낸 메모리 가짜 구현 (연결 뒤 단계부터 볼 시험용) */
export function linkedMock({ now, name = "김지수", phone = "010-1234-5678", consent = true }: { now: Date; name?: string; phone?: string; consent?: boolean }): Mock {
  const mock = createMemoryMock({ now });
  mock.store.set("link.status", { linked: true, name, phone });
  if (consent)
    mock.store.set("link.consent", {
      ver: APP_CONS_VERSION,
      req: { age: true, basic: true, sens: true },
      opt: { noti: false, track: false, hq: false, mkt: false, wear: false },
      at: now.toISOString(),
      updatedAt: now.toISOString(),
    });
  return mock;
}

/** 앱 연결 · 동의를 마치고 네이버 예약(확정)이 들어온 메모리 가짜 구현 — 기본은 내일(12월 15일) 11:00 */
export function bookedMock({ now, date = "2026-12-15", time = "11:00", ...rest }: { now: Date; date?: string; time?: string; name?: string; phone?: string; consent?: boolean }): Mock {
  const mock = linkedMock({ now, ...rest });
  mock.demo.naverBooking({ date, time });
  return mock;
}
