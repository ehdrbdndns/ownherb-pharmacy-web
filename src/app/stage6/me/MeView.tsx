// 6단계 내 정보 탭 (티켓 #142). 원문 raw/assignment/v3/ownherb-pharmacy-v13.37R.html H37.me :61831-61845
// 값과 동작은 밖에서 받는다. 켜기 셋은 누르면 바로 바뀐다 (저장 단추 · 확인 창 없음). 전화는 전화 링크로 바로 (설계서 #137).
import type { CourseStore } from "../../../api/stage6";
import { shortDate } from "../../../rules/stage6/home";
import { CallButton, CardNote, CardTitle, S6Card, S6Frame, OpenRow, SmallButton, SwitchRow, TabHead, TextButton } from "..";
import "./me.css";

export interface MeViewProps {
  name: string;
  phoneLast4: string;
  age: number | null;
  store: CourseStore;
  /** 담당 한약사 이름 */
  pharmacist: string;
  /** 첫 상담 날 'YYYY-MM-DD' */
  firstVisit: string;
  /** 복용 시간 알림 줄: 켜졌나 · '카카오톡 · 아침 07:30 …' (rules/stage6/alarm.ts alarmSummary) */
  alarm: { on: boolean; note: string };
  alerts: boolean;
  bigText: boolean;
  healthApp: boolean;
  onAlerts: (on: boolean) => void;
  onBigText: (on: boolean) => void;
  onHealthApp: (on: boolean) => void;
  onOpenAlarm: () => void;
  onOpenConsents: () => void;
  /** 주면 맨 위에 동의 확인 칸이 뜬다 — 동의 기록이 없고 아직 '확인했어요'를 누르지 않은 손님에게만 준다 */
  onConfirmConsents?: () => void;
}

export function MeView({ name, phoneLast4, age, store, pharmacist, firstVisit, alarm, alerts, bigText, healthApp, onAlerts, onBigText, onHealthApp, onOpenAlarm, onOpenConsents, onConfirmConsents }: MeViewProps) {
  const tight = !!onConfirmConsents;
  return (
    <S6Frame pad="tab" tab="/me">
      <div className="s6-me" data-tight={tight || undefined}>
        <TabHead title="내 정보" />
        {onConfirmConsents && (
          <S6Card tone="once">
            <CardTitle>동의 내용을 한 번만 확인해 주세요</CardTitle>
            <CardNote>확인하면 이 칸은 다시 보이지 않아요</CardNote>
            <div className="s6-me-once">
              <SmallButton onClick={onOpenConsents}>내용 보기</SmallButton>
              <SmallButton gold onClick={onConfirmConsents}>
                확인했어요
              </SmallButton>
            </div>
          </S6Card>
        )}
        <S6Card grow justify="evenly">
          <OpenRow compact={tight} label="복용 시간 알림" note={alarm.note} state={alarm.on ? "켜짐" : "꺼짐"} onClick={onOpenAlarm} />
          <SwitchRow compact={tight} label="점검 알림 받기" note="점검 날 저녁 알림톡" checked={alerts} onChange={onAlerts} />
          <SwitchRow compact={tight} label="글자 크게 보기" checked={bigText} onChange={onBigText} />
          <SwitchRow compact={tight} label="건강 앱 연결" note={healthApp ? "걸음 · 수면 기록 가져오기" : "연결 안 함"} checked={healthApp} onChange={onHealthApp} />
        </S6Card>
        <CallButton href={`tel:${store.tel}`} note={`${store.hours} · 한약사가 받아요`}>
          {store.branch}에 전화하기
        </CallButton>
        <S6Card>
          <p className="s6-me-info">
            <b>{name}</b>
            <span>{[phoneLast4 && `휴대폰 끝 ${phoneLast4}`, age !== null && `${age}세`].filter(Boolean).join(" · ")}</span>
          </p>
          <p className="s6-me-info">
            <span>{`${store.name} · ${pharmacist} 한약사 · 첫 상담 ${shortDate(firstVisit)}`}</span>
          </p>
        </S6Card>
        <TextButton foot onClick={onOpenConsents}>
          동의 내역
        </TextButton>
      </div>
    </S6Frame>
  );
}
