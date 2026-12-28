// 복용법 (한약사가 정한 값) 읽기. 순수 함수 — 상담 · 점검 · 복용 시간 알림이 같이 쓴다.
// 근거: 원문 v13.69R F35 :62536-62789 (때 이름 · '잠들기 30분 전' · 한 줄 요약) · 상담 칸 :62044
import type { DoseSlot, Dosing, DoseTiming, Prescription } from "../../api/stage6";

export const DOSE_SLOTS: readonly DoseSlot[] = ["아침", "점심", "저녁", "자기 전"];

export interface DosingRow {
  slot: DoseSlot;
  /** 화면에 쓰는 때 이름 — 저녁 약이라도 '자기 전 30분'이면 '자기 전' */
  label: string;
  /** 화면에 쓰는 시점 ('식후 30분' · '잠들기 30분 전') */
  when: string;
  timing: DoseTiming;
}

/** 때마다 한 줄, 아침부터 */
export const dosingRows = ({ slots }: Pick<Dosing, "slots">): DosingRow[] =>
  [...slots]
    .sort((a, b) => DOSE_SLOTS.indexOf(a.slot) - DOSE_SLOTS.indexOf(b.slot))
    .map(({ slot, timing }) => {
      const beforeBed = timing === "자기 전 30분";
      return { slot, timing, label: beforeBed ? "자기 전" : slot, when: beforeBed ? "잠들기 30분 전" : timing };
    });

/** 점검에서 '정한 때 · …': 모두 같으면 '아침 · 저녁 식후 30분', 다르면 '아침 식전 30분 · 저녁 식후 30분' */
export function dosingSummary(dosing: Pick<Dosing, "slots">): string {
  const rows = dosingRows(dosing);
  const same = rows.every((r) => r.timing === rows[0].timing && r.label !== "자기 전");
  return same ? `${rows.map((r) => r.label).join(" · ")} ${rows[0].when}` : rows.map((r) => `${r.label} ${r.when}`).join(" · ");
}

/** 상담 탭 복용법 칸의 두 줄: '하루 2번 · 한 번에 1팩' / '데워서 · 냉장 보관' */
export const dosingLines = ({ slots, amount, how }: Dosing, form: Prescription["form"]) => ({
  times: `하루 ${slots.length}번 · 한 번에 ${amount.replace(/\s*\(.*\)/, "")}`,
  how: how.replace("가볍게 ", "") + (form === "탕" ? " · 냉장 보관" : ""),
});

/** 받은 값을 화면이 쓸 수 있나 — 때가 하나도 없으면 없는 것으로 본다 */
export const usableDosing = (dosing: Dosing | null | undefined): Dosing | null => (dosing?.slots.length ? dosing : null);
