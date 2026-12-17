// 가짜 구현 시험이 함께 쓰는 도우미 (시험에서만 가져온다)
import type { ApiError } from "../api/errors";
import type { PharmacyApi } from "../api/types";
import type { DemoControls } from ".";
import { LINK_PREFIX } from "../rules/link";

/** 2026-12-14 월 14:00 KST */
export const NOW = new Date("2026-12-14T05:00:00Z");

/**
 * 앱 연결까지 끝낸 상태로 (#127): 시연 [네이버 예약 들어옴]으로 확정 예약을 넣고, 그 예약의 알림톡 링크 코드 + 이름 · 번호로 연결한다.
 * 기본 예약은 내일(12월 15일) 11:00
 */
export async function linked(
  api: PharmacyApi,
  demo: DemoControls,
  { name = "김민지", phone = "010-1234-5678", date = "2026-12-15", time = "11:00" }: { name?: string; phone?: string; date?: string; time?: string } = {},
) {
  const { text, link } = demo.naverBooking({ name, phone, date, time });
  if (!link) throw new Error(`예약이 들어오지 않았어요: ${text}`);
  return api.link.connect({ linkCode: link.slice(LINK_PREFIX.length), name, phone });
}

/** 거절(ApiError)을 받아 돌려준다. 통과하면 실패 */
export async function rejects(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error("거절돼야 하는데 통과했어요");
}
