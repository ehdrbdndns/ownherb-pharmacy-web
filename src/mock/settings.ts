// 가짜 구현 — 6단계 '설정 바꾸기'(선택 동의 · 복용 시간 알림) + 시연 페이지 '복용 기록 · 저장 실패'. 전달 때 src/mock과 함께 지운다.
// 저장 키: course.consents (체크를 보낸 뒤 바뀐 선택 동의 — 항목마다 마지막 값) · course.alarm (알림 설정, 바꾼 적이 없으면 없음) · course.intake (복용 기록) · demo.failSettings (다음 저장 한 번 실패)
import { ApiError } from "../api/errors";
import type { AlarmSettings, CourseApi, CourseDocument, IntakeRecord, LinkStatus, OptionalConsents } from "../api/types";
import { dayNumber } from "../rules/course/schedule";
import { kstDate } from "../rules/date";
import { phoneOk } from "../rules/link";
import { DEFAULT_ALARM, keepManual } from "../rules/stage6/alarm";
import { DOSE_SLOTS, usableDosing } from "../rules/stage6/dosing";
import type { MockContext } from "./context";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 서버가 받을 수 있는 설정인가. 아니면 까닭 */
function alarmError(a: AlarmSettings, hasDosing: boolean): string | null {
  if (a.on && !hasDosing) return "한약사가 복용법을 정하면 켤 수 있어요";
  if (![...Object.values(a.meals), ...Object.values(a.manual)].every((t) => TIME.test(t))) return "시각을 확인해 주세요";
  if (a.to === "guardian" && !a.guardian) return "보호자를 먼저 등록해 주세요";
  const g = a.guardian;
  if (g && (!g.name.trim() || !g.relation.trim() || !g.agreedAt)) return "보호자의 이름 · 관계 · 동의를 확인해 주세요";
  if (g && !phoneOk(g.phone)) return "휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)";
  return null;
}

/** 시연 페이지가 부르는 동작 (src/mock/index.ts DemoControls가 잇는다) */
export interface SettingsDemo {
  /** 어제까지의 복용 기록을 채운다 — 6일째 저녁 · 11일째 아침은 답 없음 (원문 시연 손님) */
  fillIntake(): string;
  /** 다음 '설정 바꾸기'(알림 · 동의 저장)를 한 번 실패시킨다 */
  failNextSettings(): string;
}

export function createSettingsMock(ctx: MockContext, document: () => CourseDocument | null) {
  const { store } = ctx;

  const api: Pick<CourseApi, "changeSettings"> = {
    changeSettings: async ({ consents, alarm }) => {
      if (store.get<boolean>("demo.failSettings")) {
        store.set("demo.failSettings", null);
        throw new Error("시연: 저장 실패");
      }
      const doc = document();
      // 시연에서는 연결하지 않고도 [수령 완료]를 누를 수 있다
      if (!store.get<LinkStatus>("link.status")?.linked && !doc) throw new ApiError("not-linked", "먼저 앱을 연결해 주세요");
      if (alarm) {
        if (!doc) throw new ApiError("conflict", "약을 받은 뒤에 바꿀 수 있어요");
        const dosing = usableDosing(doc.dosing);
        const next = { ...DEFAULT_ALARM, ...store.get<AlarmSettings>("course.alarm"), ...alarm };
        const error = alarmError(next, !!dosing);
        if (error) throw new ApiError("invalid-input", error);
        store.set("course.alarm", { ...next, manual: keepManual(dosing, next.manual) });
      }
      if (consents) store.set("course.consents", { ...store.get<OptionalConsents>("course.consents"), ...consents });
    },
  };

  const demo: SettingsDemo = {
    fillIntake: () => {
      const doc = document();
      const dosing = doc && usableDosing(doc.dosing);
      if (!dosing) return "약을 받고 복용법이 있을 때 쓸 수 있어요";
      const days = Math.min(doc.days, dayNumber(doc.startDate, kstDate(ctx.now())) - 1);
      if (days < 1) return "하루 지난 뒤부터 채울 수 있어요";
      const slots = DOSE_SLOTS.filter((s) => dosing.slots.some((x) => x.slot === s));
      const missed = ["6저녁", "11아침"];
      const intake = Array.from({ length: days }, (_, i) => i + 1).flatMap((day) => slots.map((slot): IntakeRecord => ({ day, slot, result: missed.includes(day + slot) ? "no-answer" : "taken" })));
      store.set("course.intake", intake);
      ctx.notify();
      return `${days}일치 복용 기록을 넣었어요 (${intake.length}번)`;
    },
    failNextSettings: () => {
      store.set("demo.failSettings", true);
      return "다음 알림 · 동의 저장이 한 번 실패해요";
    },
  };

  return { api, demo };
}
