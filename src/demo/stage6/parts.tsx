// 6단계 공용 부품의 모든 상태 (보통 · 고름 · 막힘) — 티켓 #138. 포커스는 키보드로(Tab) 본다.
// PartsBoard = 부품만 늘어놓은 판, partsScreen = 부품으로 짜 맞춘 틀(원문 같은 상태와 재서 견준 것). 화면 짜기의 본보기이기도 하다.
import { Fragment, useState, type ReactNode } from "react";
import type { Overall } from "../../api/stage6";
import {
  AllNoButton, AnswerRow, CallButton, CardLabel, CardNote, CardRow, CardTitle, ChoicePair, ConditionScore, DoneMark, Fold, FootButton, GoldButton, NewDot, NUM, OverallChip, OverallPicker, PillButton, ProgressMap, ReportHero, ReportPaper, S6Card, S6Field, S6Frame, S6Shell, S6Strip, S6Toast, ScoreBar, ScorePicker, SmallButton, StepFoot, StepProgress, StepQuestion, SwitchRow, TabHead, TextButton, TimeStepper, YesNoPicker,
} from "../../app/stage6";
import { answeredChecks, checkDayLabel, progressMap } from "../../rules/stage6/progress";
import { demoCustomer, variants, type Stage6Fixture } from "./fixtures";
import type { GalleryScreen } from "./types";

const none = () => {};

function Pick<T>({ start, children }: { start: T; children: (v: T, set: (v: T) => void) => ReactNode }) {
  const [v, set] = useState(start);
  return children(v, set);
}

const Cell = ({ name, children }: { name: string; children: ReactNode }) => (
  <figure>
    <figcaption>{name}</figcaption>
    <div className="s6 stage6-cell">{children}</div>
  </figure>
);

const OVERALLS: Overall[] = ["better", "same", "worse"];

export function PartsBoard() {
  return (
    <section aria-label="공용 부품">
      <h2>공용 부품</h2>
      <div className="stage6-row">
        <Cell name="큰 금 단추 · 작은 단추 · 글자 단추">
          <GoldButton>오늘 상태 답하기</GoldButton>
          <SmallButton>일정 바꾸기</SmallButton> <SmallButton gold>확인했어요</SmallButton>{" "}
          <SmallButton height={30} href="tel:0317000000">
            전화하기
          </SmallButton>{" "}
          <TextButton>약재 6가지 보기 ›</TextButton>
        </Cell>
        <Cell name="알약 단추: 보통 · 막힘 · 둘째">
          <PillButton>기록하기</PillButton>
          <PillButton disabled>기록하기</PillButton>
          <PillButton quiet>홈으로</PillButton>
        </Cell>
        <Cell name="접는 칸: 접음 · 펼침">
          {[false, true].map((start) => (
            <Pick key={String(start)} start={start}>
              {(open, set) => (
                <Fold label="복용법 · 주의사항 다시 보기" open={open} onToggle={set}>
                  <S6Card>
                    <CardNote>데워서 · 냉장 보관</CardNote>
                  </S6Card>
                </Fold>
              )}
            </Pick>
          ))}
        </Cell>
        <Cell name="둘 중 고르기: 고름 · 안 고름 · 막힘">
          {[false, true].map((off) => (
            <Pick key={String(off)} start="kakao">
              {(v, set) => <ChoicePair label="받는 방법" options={[{ value: "kakao", label: "카카오톡 알림톡" }, { value: "app", label: "앱 알림" }]} value={v} onChange={set} disabled={off} />}
            </Pick>
          ))}
          <Pick start="me">{(v, set) => <ChoicePair low label="받는 사람" options={[{ value: "me", label: "본인" }, { value: "guard", label: "보호자" }]} value={v} onChange={set} />}</Pick>
        </Cell>
        <Cell name="시각 −/+: 보통 · 끝에 닿음 · 막힘">
          <TimeStepper label="아침" time="07:30" onStep={none} />
          <TimeStepper label="아침" time="05:00" canEarlier={false} onStep={none} />
          <TimeStepper label="아침" time="07:30" disabled onStep={none} />
        </Cell>
        <Cell name="입력칸: 빈칸 · 적음 · 틀림 · 막힘">
          <S6Field label="이름" placeholder="예: 김지수" />
          <S6Field label="이름" defaultValue="김지수" />
          <S6Field label="휴대폰 번호" defaultValue="010" error="휴대폰 번호를 끝까지 넣어 주세요" />
          <S6Field label="이름" defaultValue="김지수" disabled />
        </Cell>
        <Cell name="새 항목 점: 있음 · 없음">
          <p>
            <NewDot />
            선택 · 카카오 계정 정보 제공
          </p>
          <p>선택 · 복약 점검 알림톡 받기</p>
        </Cell>
        <Cell name="전화 단추">
          <CallButton href="tel:0317000000" note="10:30~20:00 · 한약사가 받아요">
            판교점에 전화하기
          </CallButton>
        </Cell>
        <Cell name="전반 답 꼬리표">
          {OVERALLS.map((o) => (
            <AnswerRow key={o} overall={o} day="7일째" note="잠이 조금 얕아졌어요" />
          ))}
        </Cell>
        <Cell name="열 칸 막대 0 · 6 · 10 (홈 · 지금 컨디션 끝 · 점검 끝)">
          {([0, 6, 10] as const).map((v) => (
            <Fragment key={v}>
              <ScoreBar kind="home" value={v} />
              <ScoreBar kind="condition-done" value={v} />
              <ScoreBar kind="checkin-done" value={v} />
            </Fragment>
          ))}
        </Cell>
        <Cell name="0~10 고르기">
          <Pick<number | null> start={7}>{(v, set) => <ScorePicker kind="grid" label="아침 얼굴 붓기" value={v} onChange={set} />}</Pick>
        </Cell>
        <Cell name="전반 답 고르기">
          <Pick<Overall | null> start="better">{(v, set) => <OverallPicker label="전체적으로 어떠세요?" value={v} onChange={set} />}</Pick>
        </Cell>
        <Cell name="아니요 / 예 · 모두 아니요">
          <Pick start={false}>{(v, set) => <AllNoButton pressed={v} onClick={() => set(!v)} />}</Pick>
          {([null, false, true] as const).map((start) => (
            <Pick<boolean | null> key={String(start)} start={start}>
              {(v, set) => <YesNoPicker label="새로 생긴 이상 증상이 있었나요?" note="두근거림 · 발진 등" value={v} onChange={set} />}
            </Pick>
          ))}
        </Cell>
        <Cell name="스위치: 켬 · 끔 · 막힘 (글자 크게도 켜면 켜진 모양)">
          <Pick<boolean> start>{(v, set) => <SwitchRow label="점검 알림 받기" note="점검 날 저녁 알림톡" checked={v} onChange={set} />}</Pick>
          <Pick start={false}>{(v, set) => <SwitchRow label="글자 크게 보기" checked={v} onChange={set} />}</Pick>
          <Pick<boolean> start>{(v, set) => <SwitchRow label="글자 크게 보기 (켬)" checked={v} onChange={set} />}</Pick>
          <SwitchRow label="막힌 스위치" checked={false} disabled onChange={none} />
        </Cell>
        <Cell name="끝 표시">
          <DoneMark kind="checkin" />
          <DoneMark kind="condition" />
          <DoneMark kind="ask" />
        </Cell>
        <Cell name="칸">
          <S6Card aria-label="보통 칸">
            <CardLabel>다음 예약</CardLabel>
            <CardRow>
              <CardTitle size="xl">오늘 15:00</CardTitle>
              <SmallButton>일정 바꾸기</SmallButton>
            </CardRow>
            <CardTitle size="dim">잡힌 예약이 없어요</CardTitle>
            <CardNote>현대백화점 판교점 지하 1층</CardNote>
          </S6Card>
          <S6Card tone="once">
            <CardNote>동의 확인 칸</CardNote>
          </S6Card>
          <S6Strip items={[{ label: "남은 약", value: "9일치" }, { label: "다음 점검", value: "7일째" }]} />
        </Cell>
      </div>
    </section>
  );
}

/** 내 경과 = 공용 부품만으로 짠 화면 */
const Progress = ({ f }: { f: Stage6Fixture }) => {
  const checks = answeredChecks(f.answers);
  return (
    <S6Frame pad="progress" tab="/progress" onBack={none}>
      <TabHead title="내 경과" side="상담 결과 리포트" />
      <S6Card gap="answers">
        <CardLabel>내 경과 답변</CardLabel>
        {checks.length === 0 && <CardNote>아직 점검 답이 없어요</CardNote>}
        {checks.map((c) => (
          <AnswerRow key={c.day} overall={c.overall} day={checkDayLabel(c.day, f.supplyDays)} note={f.notes[c.day]} />
        ))}
      </S6Card>
      <ReportPaper>
        <ReportHero discomforts={f.discomforts} />
        <ProgressMap data={progressMap(f)} />
      </ReportPaper>
    </S6Frame>
  );
};

const first = demoCustomer.discomforts[0];
const Score = ({ start }: { start: number | null }) => (
  <Pick<number | null> start={start}>
    {(v, set) => (
      <S6Frame pad="step" title="7일째 · 중간 점검" onBack={none} foot={<StepFoot onPrev={none} nextLabel="다음" ready={v != null} onNext={none} />}>
        <StepProgress step={1} total={4} section="상담 때 정한 불편" />
        <StepQuestion note="3일째에는 10점 중 8점이었어요">
          {NUM[0]} {first.name}, 오늘은 얼마나 불편했나요?
        </StepQuestion>
        <ScorePicker kind="grid" label={first.name} value={v} onChange={set} />
      </S6Frame>
    )}
  </Pick>
);

const OverallStep = ({ start }: { start: Overall | null }) => (
  <Pick<Overall | null> start={start}>
    {(v, set) => (
      <S6Frame pad="step" title="7일째 · 중간 점검" onBack={none} foot={<StepFoot onPrev={none} nextLabel="다음" ready={v != null} onNext={none} />}>
        <StepProgress step={3} total={4} section="전체 느낌" />
        <StepQuestion note="한약사가 이 답을 보고 경과를 살펴봐요">지난 점검 뒤로 전체적으로 어떠세요?</StepQuestion>
        <OverallPicker label="전체적으로 어떠세요?" value={v} onChange={set} />
      </S6Frame>
    )}
  </Pick>
);

const SAFETY = [
  ["new", "새로 생긴 이상 증상이 있었나요?", "두근거림 · 발진 · 심한 속 불편 · 어지러움 등"],
  ["dia", "하루 3번 이상 묽은 변을 본 날이 있었나요?", ""],
  ["med", "새로 먹기 시작한 약 · 건강기능식품이 있나요?", "감기약 · 진통제 포함"],
] as const;
const Safety = ({ start }: { start: Record<string, boolean> }) => (
  <Pick start={start}>
    {(v, set) => {
      const all = SAFETY.every(([k]) => v[k] === false);
      return (
        <S6Frame pad="step" title="7일째 · 중간 점검" onBack={none} foot={<StepFoot onPrev={none} nextLabel="보내기" ready={SAFETY.every(([k]) => k in v)} onNext={none} />}>
          <StepProgress step={4} total={4} />
          <StepQuestion tone="safety" note="지난 점검 뒤로 해당하는 일이 있으면 '예'를 눌러 주세요">
            안전 확인
          </StepQuestion>
          <AllNoButton pressed={all} onClick={() => set({ new: false, dia: false, med: false })} />
          {SAFETY.map(([k, label, note]) => (
            <YesNoPicker key={k} label={label} note={note} value={v[k] ?? null} onChange={(x) => set({ ...v, [k]: x })} />
          ))}
        </S6Frame>
      );
    }}
  </Pick>
);

const Condition = ({ f, start }: { f: Stage6Fixture; start: (number | null)[] }) => (
  <Pick start={start}>
    {(v, set) => (
      <S6Frame pad="condition" title="지금 컨디션" onBack={none}>
        <TabHead size="small" title="지금 얼마나 불편하세요?" side="0 없음 · 10 견디기 힘듦" />
        {f.discomforts.map((d, i) => (
          <ConditionScore key={d.name} index={i} name={d.name} consult={d.consult} value={v[i] ?? null} onChange={(x) => set(f.discomforts.map((_, j) => (j === i ? x : (v[j] ?? null))))} />
        ))}
        <PillButton disabled={f.discomforts.some((_, i) => v[i] == null)}>기록하기</PillButton>
      </S6Frame>
    )}
  </Pick>
);

/** 내 정보의 스위치 · 전화 단추 (원문 me-default와 같은 배치) */
const Switches = ({ f }: { f: Stage6Fixture }) => (
  <S6Frame pad="tab" tab="/me">
    <TabHead title="내 정보" />
    <S6Card grow justify="evenly">
      <Pick<boolean> start>{(v, set) => <SwitchRow label="점검 알림 받기" note="점검 날 저녁 알림톡" checked={v} onChange={set} />}</Pick>
      <Pick start={false}>{(v, set) => <SwitchRow label="글자 크게 보기" checked={v} onChange={set} />}</Pick>
      <Pick start={false}>{(v, set) => <SwitchRow label="건강 앱 연결" note="연결 안 함" checked={v} onChange={set} />}</Pick>
    </S6Card>
    <CallButton href={`tel:${f.store.tel}`} note="10:30~20:00 · 한약사가 받아요">
      판교점에 전화하기
    </CallButton>
    <TextButton foot>동의 내역</TextButton>
  </S6Frame>
);

export const partsScreen: GalleryScreen = {
  title: "틀 (공용 부품으로 짠 것)",
  states: [
    { id: "progress-default", name: "네 탭 틀 · 리포트 · 다 답함", element: <Progress f={demoCustomer} /> },
    { id: "progress-one", name: "리포트 · 불편 하나", element: <Progress f={variants.one} /> },
    { id: "progress-two-pre", name: "리포트 · 둘 다 상담 전 점수", element: <Progress f={variants.twoPre} /> },
    { id: "progress-three", name: "리포트 · 불편 셋", element: <Progress f={variants.three} /> },
    { id: "progress-four", name: "리포트 · 불편 넷", element: <Progress f={variants.four} /> },
    { id: "progress-partial", name: "리포트 · 다음 · 아직", element: <Progress f={variants.taking} /> },
    { id: "progress-missed", name: "리포트 · 놓침", element: <Progress f={variants.missed} /> },
    { id: "progress-no-answer", name: "리포트 · 답 없음", element: <Progress f={variants.noAnswer} /> },
    { id: "checkin-score-1", name: "단계 틀 · 0~10 · 다음 막힘", element: <Score start={null} /> },
    { id: "checkin-score-1-picked", name: "단계 틀 · 0~10 고름", element: <Score start={7} /> },
    { id: "checkin-overall", name: "전반 답", element: <OverallStep start={null} /> },
    { id: "checkin-overall-picked", name: "전반 답 고름", element: <OverallStep start="better" /> },
    { id: "checkin-safety", name: "안전 확인", element: <Safety start={{}} /> },
    { id: "checkin-safety-all-no", name: "안전 확인 · 모두 아니요", element: <Safety start={{ new: false, dia: false, med: false }} /> },
    { id: "checkin-safety-yes", name: "안전 확인 · 예", element: <Safety start={{ new: true, dia: false, med: false }} /> },
    { id: "condition-empty", name: "지금 컨디션 틀 · 막힘", element: <Condition f={demoCustomer} start={[]} /> },
    { id: "condition-picked", name: "지금 컨디션 · 고름", element: <Condition f={demoCustomer} start={[5, 1]} /> },
    { id: "me-default", name: "네 탭 틀 · 스위치 · 전화", element: <Switches f={demoCustomer} /> },
    {
      id: "frame-title",
      name: "끝 화면 틀 · 제목만 · 단추 하나 · 알림",
      element: (
        <S6Frame pad="done" title="7일째 · 중간 점검" foot={<FootButton ready>홈으로</FootButton>}>
          <DoneMark kind="checkin" />
          <OverallChip overall="better" />
          <S6Toast>동의 내역을 저장했어요</S6Toast>
        </S6Frame>
      ),
    },
    {
      id: "pc",
      name: "PC 틀 (열어서 1024 이상 창에서)",
      wide: true,
      element: (
        <S6Shell>
          <Progress f={demoCustomer} />
        </S6Shell>
      ),
    },
  ],
};
