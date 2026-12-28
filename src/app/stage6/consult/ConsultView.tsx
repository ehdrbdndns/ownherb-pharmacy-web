// 6단계 상담 탭 (티켓 #140) — 원문 v13.69R H37.cs :62028-62056 · 다 드신 뒤 접기 :63790-63826. 모양 값은 consult.css.
// 자료와 동작은 모두 밖에서 받는다 (앱에 잇는 곳은 ../CourseTabs.tsx). 처방 이름은 자료에도 화면에도 없다 — 늘 '맞춤 한약'.
import { useId, useState } from "react";
import type { CourseStore, Dosing, Prescription } from "../../../api/stage6";
import { dosingLines, dosingRows } from "../../../rules/stage6/dosing";
import { shortDate } from "../../../rules/stage6/home";
import { CardLabel, CardNote, CardRow, CardTitle, GoldButton, S6Card, S6Frame, SmallButton, TabHead, TextButton } from "..";
import "./consult.css";

export interface ConsultQuestion {
  id: string;
  text: string;
  /** 물은 날 '9/20' */
  askedOn: string;
  /** 답변 대기일 때 언제 답하나: '30분 안에' · '9/25 12:30까지'. 없으면 원문 글 '2시간 안에' */
  due?: string;
  /** 없으면 답변 대기. at = 화면에 쓰는 글 '9/20 16:12' */
  answer?: { by: string; at: string; text: string };
}

export interface ConsultViewProps {
  /** 아직 받은 처방이 없으면 null */
  prescription: Prescription | null;
  supplyDays: number;
  /** 한약사가 정한 복용법. 아직 없으면 null */
  dosing: Dosing | null;
  /** 약을 다 드셨나 — 맨 위에 안내가 나오고 복용법은 접힌다 */
  finished: boolean;
  /** 담당 한약사 이름 ('박○○') */
  pharmacist: string;
  /** 가장 최근 문의 하나 */
  question: ConsultQuestion | null;
  /** 그 앞의 질문 수. 있으면 [지난 질문 n개 보기]가 나온다 */
  pastCount?: number;
  /** 지난 질문에 아직 보지 않은 답이 있나 */
  pastNew?: boolean;
  onPast?: () => void;
  /** 약을 받은 지점 */
  store: Pick<CourseStore, "branch" | "tel" | "hours">;
  /** 지금 물으면 영업시간 때문에 2시간 안에 답하지 못하나 (askReceipt late) */
  askLate?: boolean;
  onAsk: () => void;
  /** 약재를 펼친 채 시작 */
  defaultHerbsOpen?: boolean;
  /** 다 드신 뒤의 복용법을 펼친 채 시작 */
  defaultDoseOpen?: boolean;
}

export function ConsultView({ prescription, supplyDays, dosing, finished, pharmacist, question, pastCount = 0, pastNew = false, onPast, store, askLate = false, onAsk, defaultHerbsOpen = false, defaultDoseOpen = false }: ConsultViewProps) {
  const dose = prescription && <DoseCard form={prescription.form} dosing={dosing} {...store} />;
  const done = finished && !!prescription;
  return (
    <S6Frame pad="tab" tab="/consult">
      <TabHead title="상담" side={prescription ? `${pharmacist} 한약사` : undefined} />
      {done && (
        <S6Card className="s6-consult-fin">
          <CardLabel>다 드셨어요</CardLabel>
          <CardNote>이어 드실지 한약사와 상담해요 · 궁금한 점은 아래에 남겨 주세요</CardNote>
        </S6Card>
      )}
      {prescription ? <PrescriptionCard rx={prescription} supplyDays={supplyDays} pharmacist={pharmacist} defaultOpen={defaultHerbsOpen} /> : (
        <S6Card>
          <CardLabel>내 약처방</CardLabel>
          <CardTitle size="dim">아직 받은 처방이 없어요</CardTitle>
        </S6Card>
      )}
      {!done && dose}
      <S6Card grow>
        <CardLabel>나의 문의 · 한약사 답변</CardLabel>
        {question ? <LatestQuestion q={question} /> : <CardNote>아직 문의가 없어요 · {askLate ? `${store.hours}에` : "2시간 안에"} 답해 드려요</CardNote>}
        {/* 사용자 결정(2026-12-23): 원문은 가장 최근 하나만 보여(:61798) 지난 질문과 답을 볼 길이 없었다 → 새 화면(QuestionsView)에서 모두 본다 */}
        {pastCount > 0 && (
          <button type="button" className="s6-consult-past" onClick={onPast}>
            지난 질문 {pastCount}개 보기
            {pastNew && <span className="s6-consult-new">새 답변</span>}
            <i aria-hidden="true">›</i>
          </button>
        )}
      </S6Card>
      {done && (
        <details className="s6-fold" open={defaultDoseOpen}>
          <summary>복용법 · 주의사항 다시 보기</summary>
          {dose}
        </details>
      )}
      <GoldButton onClick={onAsk}>질문 쓰기</GoldButton>
    </S6Frame>
  );
}

/** 답할 때는 접수 화면과 같게 — 불편·부작용은 30분, 영업시간을 따른다 (사용자가 맡겨 정함(2026-12-23). 원문은 늘 '2시간 안') */
export const dueLine = (q: ConsultQuestion) => `${q.due ?? "2시간 안에"} 답해 드려요`;

/** 내 약처방 (:61788-61792) */
function PrescriptionCard({ rx, supplyDays, pharmacist, defaultOpen }: { rx: Prescription; supplyDays: number; pharmacist: string; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <S6Card>
      <CardLabel>내 약처방</CardLabel>
      <CardTitle>맞춤 한약 {rx.form}</CardTitle>
      <CardNote>
        {shortDate(rx.date)} 조제 · {supplyDays}일치 · {pharmacist} 한약사
      </CardNote>
      {open && (
        <ul className="s6-consult-herbs" id={id} aria-label="약재">
          {rx.herbs.map((h) => (
            <li key={h.name} data-raised={h.raised || undefined}>
              {h.name}
              {h.raised && " ↑"}
            </li>
          ))}
        </ul>
      )}
      <TextButton aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        약재 {rx.herbs.length}가지 {open ? "접기" : "보기"} <span aria-hidden="true">{open ? "‹" : "›"}</span>
      </TextButton>
    </S6Card>
  );
}

/** 복용법 · 주의사항 — 한약사가 정한 값 (원문 v13.69R :62044). 정한 복용법이 없으면 복약 안내서 안내와 전화만 */
function DoseCard({ form, dosing, branch, tel }: { form: Prescription["form"]; dosing: Dosing | null } & ConsultViewProps["store"]) {
  if (!dosing)
    return (
      <S6Card>
        <CardLabel>복용법 · 주의사항</CardLabel>
        <CardNote>받으실 때 드린 복약 안내서를 확인해 주세요</CardNote>
        <SmallButton height={30} href={`tel:${tel}`}>
          {branch}에 전화하기
        </SmallButton>
      </S6Card>
    );
  const { times, how } = dosingLines(dosing, form);
  const rows = dosingRows(dosing);
  return (
    <S6Card>
      <CardRow>
        <CardLabel>복용법 · 주의사항</CardLabel>
        <SmallButton height={30} href={`tel:${tel}`}>
          전화하기
        </SmallButton>
      </CardRow>
      <p className="s6-consult-times">
        <b>{times}</b>
        <span>{how}</span>
      </p>
      <ul className="s6-consult-dose" data-count={rows.length} aria-label="드시는 때">
        {rows.map((r) => (
          <li key={r.slot}>
            <b>{r.label}</b>
            <span>{r.when}</span>
          </li>
        ))}
      </ul>
      <ul className="s6-consult-warn">
        <li>설사 · 발진 · 속쓰림이 생기면 멈추고 연락 주세요</li>
        <li>다른 약과는 1~2시간 띄워 드세요</li>
      </ul>
    </S6Card>
  );
}

/** 가장 최근 문의 하나 (:61799) */
const LatestQuestion = ({ q }: { q: ConsultQuestion }) => (
  <div className="s6-consult-qa">
    <CardRow>
      <p className="s6-consult-q">{q.text}</p>
      <span className="s6-consult-status" data-answered={!!q.answer || undefined}>
        {q.answer ? "답변 완료" : "답변 대기"}
      </span>
    </CardRow>
    {q.answer && <p className="s6-consult-answer">{q.answer.text}</p>}
    <p className="s6-consult-by">{q.answer ? `${q.answer.by} · ${q.answer.at}` : dueLine(q)}</p>
  </div>
);
