// 화면 시험 도우미: 2단계 알림톡 링크 → 앱 시작 → 이름 · 번호 → 동의를 화면으로 지나간다 (이슈 #120 → #123 → #127).
// 예약은 네이버 예약으로만 들어온다(ADR 0003) — 시험은 시연 동작 demo.naverBooking(또는 시연 판 [네이버 예약 들어옴])으로 확정 예약과 그 예약의 링크(/r/예약코드)를 만든다.
// 연결 뒤 단계(상담까지 n일 …)만 볼 시험은 fromLink + onboard로 온보딩을 끝내고 시작하거나, linkedMock · bookedMock으로 상태를 넣어 둔다.
import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { createMemoryMock, type Mock } from "../mock";
import { APP_CONS_VERSION } from "../rules/check/consent";
import { renderApp } from "./renderApp";

const ME = { name: "김지수", phone: "010-1234-5678" };

/**
 * 시연 [네이버 예약 들어옴]으로 확정 예약을 넣고, 그 예약의 알림톡 링크(/r/예약코드)로 앱을 그린다 — 기본은 김지수 · 내일(12월 15일) 11:00.
 * mock을 넘기면 그 가짜 구현에 예약을 더한다
 */
export function fromLink({
  now,
  mock = createMemoryMock({ now }),
  name = ME.name,
  phone = ME.phone,
  date = "2026-12-15",
  time = "11:00",
}: { now?: Date; mock?: Mock; name?: string; phone?: string; date?: string; time?: string }) {
  const result = mock.demo.naverBooking({ name, phone, date, time });
  const link = mock.demo.latestLink();
  if (!link) throw new Error(`예약이 들어오지 않았어요: ${result}`);
  return { ...renderApp({ mock, path: link }), link };
}

/** 앱 시작 → [이름 · 전화번호로 시작] → 이름 · 번호 → [확인하고 시작] → 동의(처음이면). consent: all = 전체 동의 · required = 필수만 · none = 동의 화면이 나오지 않는다(다시 오는 고객) */
export async function onboard(user: UserEvent, { name = ME.name, phone = ME.phone, consent = "all" }: { name?: string; phone?: string; consent?: "all" | "required" | "none" } = {}) {
  await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
  await user.type(await screen.findByRole("textbox", { name: "이름" }), name);
  await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), phone);
  await user.click(screen.getByRole("button", { name: "확인하고 시작" }));
  if (consent === "none") return;
  await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
  if (consent === "all") await user.click(screen.getByRole("checkbox", { name: "전체 동의 (선택 포함)" }));
  else for (const n of [/만 14세 이상입니다/, /앱 이용 · 개인정보 수집/, /건강 관련 민감정보/]) await user.click(screen.getByRole("checkbox", { name: n }));
  await user.click(screen.getByRole("button", { name: "동의하고 시작" }));
  await screen.findByTestId("stage-confirmed");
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
