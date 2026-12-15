// 화면 시험 도우미: 2단계 앱 시작 → 연결 → 동의를 화면으로 지나간다 (이슈 #120).
// 연결 뒤 단계(소개 · 예약 확인 중 …)만 볼 시험은 이 함수로 온보딩을 끝내고 시작한다.
import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { createMemoryMock, DEMO_CODE, type Mock } from "../mock";
import { APP_CONS_VERSION } from "../rules/check/consent";

/** consent: all = 전체 동의 · required = 필수만 · minor = '만 14세 미만이에요'(동의는 체크에서) */
export async function onboard(user: UserEvent, { name = "김지수", phone = "010-1234-5678", consent = "all" }: { name?: string; phone?: string; consent?: "all" | "required" | "minor" } = {}) {
  await user.click(await screen.findByRole("link", { name: "이름 · 전화번호로 시작" }));
  await user.type(await screen.findByRole("textbox", { name: "이름" }), name);
  await user.type(screen.getByRole("textbox", { name: "휴대폰 번호" }), phone);
  await user.click(screen.getByRole("button", { name: "인증번호 받기" }));
  await user.type(await screen.findByRole("textbox", { name: "인증번호 6자리" }), DEMO_CODE);
  await user.click(screen.getByRole("button", { name: "확인" }));
  await screen.findByRole("heading", { level: 1, name: /동의 설정을 해 주세요/ });
  if (consent === "minor") {
    await user.click(screen.getByRole("link", { name: /만 14세 미만이에요/ }));
  } else {
    if (consent === "all") await user.click(screen.getByRole("checkbox", { name: "전체 동의 (선택 포함)" }));
    else for (const n of [/만 14세 이상입니다/, /앱 이용 · 개인정보 수집/, /건강 관련 민감정보/]) await user.click(screen.getByRole("checkbox", { name: n }));
    await user.click(screen.getByRole("button", { name: "동의하고 시작" }));
  }
  await screen.findByTestId("intro");
}

/** 소개 화면에서 예약 화면으로 */
export async function toBook(user: UserEvent) {
  await user.click(await screen.findByRole("link", { name: "맞춤 한약 상담 예약" }));
  await screen.findByRole("heading", { level: 1, name: "상담 예약" });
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
