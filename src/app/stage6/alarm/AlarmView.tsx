// 6단계 복용 시간 알림 (내 정보 → 복용 시간 알림). 원문 v13.69R F36 pageHTML :62985-63022
// 원문에 없는 것(사용자 결정(2026-12-28)): 처음에 꺼짐 · 앱 알림은 안내만 · 보호자 등록 칸(GuardianForm) · 복용법이 없을 때
// 값과 저장은 밖에서 받는다. 누르면 바로 바뀌고, 저장하지 못하면 부르는 쪽이 앞 값으로 되돌리고 알린다.
import { useState } from "react";
import type { AlarmSettings, CourseStore, Dosing, IntakeRecord } from "../../../api/stage6";
import { kstDate } from "../../../rules/date";
import { checkDate } from "../../../rules/course/schedule";
import { alarmRows, guardianLabel, intakeCount, MEAL_LABEL, mealBasis, mealsFor, shiftTime, stepAlarm } from "../../../rules/stage6/alarm";
import { shortDate } from "../../../rules/stage6/home";
import { CardNote, CardTitle, ChoicePair, S6Card, S6Frame, S6Toast, SwitchRow, TabHead, TimeStepper, useInFrame, useToast } from "..";
import { ChatPreview } from "./ChatPreview";
import { GuardianForm } from "./GuardianForm";
import "./alarm.css";
import "./alarm.tokens.css";

type Mode = "times" | "meals" | "guardian";

export interface AlarmViewProps {
  name: string;
  store: CourseStore;
  /** 없으면 켤 수 없다 */
  dosing: Dosing | null;
  alarm: AlarmSettings;
  intake: readonly IntakeRecord[];
  startDate: string;
  supplyDays: number;
  /** 오늘이 며칠째 */
  today: number;
  now: Date;
  /** 바꾼 것만 */
  onChange: (changes: Partial<AlarmSettings>) => void;
  onBack: () => void;
  /** 처음부터 이 모습으로 그린다 — 모음에서 상태를 하나씩 볼 때만 */
  start?: { mode?: Mode; chat?: boolean };
}

const APP_ALARM = "앱 알림은 아직 준비하고 있어요 · 지금은 카카오톡으로만 받을 수 있어요";
const AGAIN = "한 번 더 누르면 바꾸거나 지울 수 있어요";
const PREVIEW = "미리 보기라 기록되지 않아요 · 실제로 온 알림톡에서 눌러 주세요";

export function AlarmView(props: AlarmViewProps) {
  const { name, store, dosing, alarm, now, onChange, onBack, start } = props;
  const [mode, setMode] = useState<Mode>(start?.mode ?? "times");
  const [chat, setChat] = useState(start?.chat ?? false);
  const [toast, setToast] = useToast();
  const { findFrame, inFrame } = useInFrame();
  const { guardian } = alarm;
  const toGuardian = alarm.to === "guardian" && !!guardian;

  if (!dosing)
    return (
      <S6Frame pad="tab" tab="/me">
        <div className="s6-alarm">
          <TabHead title="복용 시간 알림" onBack={onBack} />
          <S6Card>
            <SwitchRow label="알림 받기" note="한약사가 복용법을 정하면 켤 수 있어요" checked={false} disabled onChange={() => {}} />
          </S6Card>
          <S6Card>
            <CardTitle size="dim">아직 정해진 복용 시간이 없어요</CardTitle>
            <CardNote>궁금하면 상담에서 한약사에게 물어봐 주세요</CardNote>
          </S6Card>
        </div>
      </S6Frame>
    );

  const rows = alarmRows(dosing, alarm);
  const first = rows[0];
  const amount = dosing.amount.replace(/\s*\(.*\)/, "");
  const pickPerson = (to: AlarmSettings["to"]) => {
    // 없으면 등록, 이미 보호자가 받고 있으면 한 번 더 눌러 바꾸기 · 지우기
    if (to === "guardian" && (!guardian || (toGuardian && mode !== "guardian"))) return setMode("guardian");
    setMode((m) => (m === "guardian" ? "times" : m));
    if (to === alarm.to) return;
    onChange({ to });
    if (to === "guardian") setToast(AGAIN);
  };

  return (
    <S6Frame pad="tab" tab="/me">
      <div className="s6-alarm" ref={findFrame}>
        <TabHead title="복용 시간 알림" onBack={onBack} />
        <S6Card grow justify="evenly">
          <SwitchRow label="알림 받기" checked={alarm.on} onChange={(on) => onChange({ on })} />
          <ChoicePair
            label="받는 곳"
            options={[{ value: "kakao", label: "카카오톡 알림톡" }, { value: "app", label: "앱 알림" }]}
            value="kakao"
            onChange={(v) => v === "app" && setToast(APP_ALARM)}
          />
          <ChoicePair
            low
            label="받는 사람"
            options={[{ value: "self", label: "본인" }, { value: "guardian", label: guardian ? `보호자 · ${guardianLabel(guardian)}` : "보호자 등록" }]}
            value={mode === "guardian" || toGuardian ? "guardian" : "self"}
            onChange={pickPerson}
          />
        </S6Card>
        {mode === "guardian" ? (
          <GuardianForm
            guardian={guardian}
            now={now}
            onCancel={() => setMode("times")}
            onSave={(g) => {
              onChange({ guardian: g, to: "guardian" });
              setMode("times");
              setToast(AGAIN);
            }}
            onDelete={() => {
              onChange({ guardian: null, to: "self" });
              setMode("times");
              setToast("보호자를 지웠어요 · 알림은 본인이 받아요");
            }}
          />
        ) : (
          <>
            {mode === "meals" ? (
              <S6Card grow justify="evenly">
                <h2 className="s6-label s6-alarm-meals">
                  식사 · 잠 시각 <small>바꾸면 알림 시각이 같이 움직여요</small>
                </h2>
                {mealsFor(dosing).map((m) => (
                  <div key={m} className="s6-alarm-row">
                    <span className="s6-alarm-text">
                      <b>{MEAL_LABEL[m]}</b>
                    </span>
                    <TimeStepper label={MEAL_LABEL[m]} time={alarm.meals[m]} onStep={(by) => onChange({ meals: { ...alarm.meals, [m]: shiftTime(alarm.meals[m], by) } })} />
                  </div>
                ))}
                <button type="button" className="s6-alarm-done" onClick={() => setMode("times")}>
                  다 됐어요
                </button>
              </S6Card>
            ) : (
              <S6Card grow justify="evenly">
                <button type="button" className="s6-alarm-basis" onClick={() => setMode("meals")}>
                  <span>알림 시각</span>
                  <small>{mealBasis(dosing, alarm.meals)} · 바꾸기 ›</small>
                </button>
                {rows.map((r) => (
                  <div key={r.slot} className="s6-alarm-row" data-off={!alarm.on || undefined}>
                    <span className="s6-alarm-text">
                      <b>
                        {r.label} <i className="s6-alarm-via">알림톡</i>
                      </b>
                      <small>
                        {r.when} · {amount}
                        {r.moved && (
                          <>
                            {" · "}
                            <span className="s6-alarm-moved">직접 바꿈 · 정한 때 {r.fixed}</span>
                          </>
                        )}
                      </small>
                    </span>
                    <TimeStepper label={r.label} time={r.time} onStep={(by) => onChange({ manual: stepAlarm(dosing, alarm, r.slot, by) })} />
                  </div>
                ))}
              </S6Card>
            )}
            <button type="button" className="s6-card s6-alarm-preview" aria-haspopup="dialog" onClick={() => setChat(true)}>
              <span>
                <b>카카오톡으로 오는 모양 보기</b>
                <small>
                  {toGuardian && "보호자께 · "}
                  {first.label} {first.time} 알림
                </small>
              </span>
              <i aria-hidden="true">›</i>
            </button>
          </>
        )}
        <Record {...props} />
      </div>
      {inFrame(
        <>
          {chat && (
            <ChatPreview
              name={name}
              guardian={toGuardian ? guardian : null}
              row={first}
              store={store}
              date={kstDate(now)}
              onClose={() => setChat(false)}
              onPress={() => {
                setChat(false);
                setToast(PREVIEW);
              }}
            />
          )}
          {toast && mode !== "guardian" && <S6Toast>{toast}</S6Toast>}
        </>,
      )}
    </S6Frame>
  );
}

/** 맨 아래: 먹었어요 · 답 없음 횟수 / 언제까지 오나. 꺼져 있으면 '와요'라고 하지 않는다 (사용자 결정(2026-12-28): 처음에 꺼짐) */
function Record({ alarm, intake, startDate, supplyDays, today }: AlarmViewProps) {
  const { total, taken, missed } = intakeCount(intake);
  const days = new Set(intake.map((x) => x.day)).size;
  const until = shortDate(checkDate(startDate, supplyDays));
  const next = today > supplyDays
    ? alarm.on
      ? "약을 다 드셔서 지금은 쉬어요 · 다음 약부터 이 시각으로 와요"
      : "약을 다 드셨어요 · 켜면 다음 약부터 이 시각으로 와요"
    : `남은 ${supplyDays - today + 1}일 · ${alarm.on ? "" : "켜면 "}${until}까지 와요`;
  return (
    <p className="s6-alarm-record">
      {total > 0 && (
        <>
          {days}일 기록 · 먹었어요{" "}
          <b>
            {taken} / {total}번
          </b>
          {missed > 0 && ` · 답 없음 ${missed}번`}
          <br />
        </>
      )}
      {next}
    </p>
  );
}
