// 가짜 구현 시험이 함께 쓰는 도우미 (시험에서만 가져온다)
import type { ApiError } from "../api/errors";
import type { PharmacyApi } from "../api/types";
import { DEMO_CODE } from ".";

/** 2026-12-14 월 14:00 KST */
export const NOW = new Date("2026-12-14T05:00:00Z");

/** 앱 연결까지 끝낸 상태로 */
export async function linked(api: PharmacyApi, name = "김민지", phone = "010-1234-5678") {
  await api.link.requestCode({ name, phone });
  await api.link.confirm({ name, phone, code: DEMO_CODE });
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
