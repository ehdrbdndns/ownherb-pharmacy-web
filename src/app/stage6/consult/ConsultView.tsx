// 6단계 상담 탭 (티켓 #140) — 원문 v13.37R H37.cs :61781-61804 · CSS :61853-61889 · :61951-61958. 모양 값은 consult.css.
// 자료와 동작은 모두 밖에서 받는다 (앱에 잇는 곳은 ../CourseTabs.tsx). 처방 이름은 자료에도 화면에도 없다 — 늘 '맞춤 한약'.
import { useEffect, useId, useRef, useState } from "react";
import type { CourseStore, Prescription } from "../../../api/stage6";
import { shortDate } from "../../../rules/stage6/home";
import { CardLabel, CardNote, CardRow, CardTitle, GoldButton, S6Card, S6Frame, SmallButton, TabHead, TextButton } from "..";
import "./consult.css";

export interface ConsultQuestion {
  id: string;
  text: string;
  /** 답변 대기일 때 언제 답하나: '30분 안에' · '9/25 12:30까지'. 없으면 원문 글 '2시간 안에' */
  due?: string;
  /** 없으면 답변 대기. at = 화면에 쓰는 글 '9/20 16:12' */
  answer?: { by: string; at: string; text: string };
}

export interface ConsultViewProps {
  /** 아직 받은 처방이 없으면 null */
  prescription: Prescription | null;
  supplyDays: number;
  /** 탕약 복용법 (rules/stage6/consult.ts tangDose) */
  dose: { times: string; when: string };
  /** 담당 한약사 이름 ('박○○') */
  pharmacist: string;
  /** 나의 문의, 새것부터 */
  questions: ConsultQuestion[];
  /** 약을 받은 지점 */
  store: Pick<CourseStore, "branch" | "tel" | "hours">;
  /** 지금 물으면 영업시간 때문에 2시간 안에 답하지 못하나 (askReceipt late) */
  askLate?: boolean;
  onAsk: () => void;
  /** 약재를 펼친 채 시작 */
  defaultHerbsOpen?: boolean;
}

export function ConsultView({ prescription, supplyDays, dose, pharmacist, questions, store, askLate = false, onAsk, defaultHerbsOpen = false }: ConsultViewProps) {
  return (
    <S6Frame pad="tab" tab="/consult">
      <TabHead title="상담" side={prescription ? `${pharmacist} 한약사` : undefined} />
      {prescription ? <PrescriptionCard rx={prescription} supplyDays={supplyDays} pharmacist={pharmacist} defaultOpen={defaultHerbsOpen} /> : (
        <S6Card>
          <CardLabel>내 약처방</CardLabel>
          <CardTitle size="dim">아직 받은 처방이 없어요</CardTitle>
        </S6Card>
      )}
      {prescription && <DoseCard tang={prescription.form === "탕"} dose={dose} {...store} />}
      <S6Card grow>
        <CardLabel>나의 문의 · 한약사 답변</CardLabel>
        {questions.length ? <Questions list={questions} /> : <CardNote>아직 문의가 없어요 · {askLate ? `${store.hours}에` : "2시간 안에"} 답해 드려요</CardNote>}
      </S6Card>
      <GoldButton onClick={onAsk}>질문 쓰기</GoldButton>
    </S6Frame>
  );
}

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

/** 복용법 · 주의사항 (:61794-61796) — 탕이 아니면 복약 안내서 안내와 전화만 */
function DoseCard({ tang, dose, branch, tel }: { tang: boolean } & Pick<ConsultViewProps, "dose"> & ConsultViewProps["store"]) {
  if (!tang)
    return (
      <S6Card>
        <CardLabel>복용법 · 주의사항</CardLabel>
        <CardNote>받으실 때 드린 복약 안내서를 확인해 주세요</CardNote>
        <SmallButton height={30} href={`tel:${tel}`}>
          {branch}에 전화하기
        </SmallButton>
      </S6Card>
    );
  // 하루 세 번부터의 글은 원문에 없는 우리 글이라 '식후 30분'을 한 줄에 붙여 둔다 ('분'만 다음 줄로 떨어지지 않게). 원문 글인 하루 두 번은 그대로
  const keep = dose.when.split(" · ").length > 2;
  return (
    <S6Card>
      <CardRow>
        <CardLabel>복용법 · 주의사항</CardLabel>
        <SmallButton height={30} href={`tel:${tel}`}>
          전화하기
        </SmallButton>
      </CardRow>
      <div className="s6-consult-dose">
        <div>
          <b>{dose.times}</b>
          <span data-keep={keep || undefined}>{keep ? dose.when.replace(/ (?=\d+분)/g, "\u00a0") : dose.when}</span>
        </div>
        <div>
          <b>1팩 100ml</b>
          <span>냉장 보관 · 데워 드세요</span>
        </div>
      </div>
      <ul className="s6-consult-warn">
        <li>설사 · 발진 · 속쓰림이 생기면 멈추고 연락 주세요</li>
        <li>다른 약과는 1~2시간 띄워 드세요</li>
      </ul>
    </S6Card>
  );
}

/** 처음에 보이는 질문 수 */
const SHOWN = 3;

/**
 * 나의 문의 목록, 새것부터 — 사용자 결정(2026-12-23): 원문은 가장 최근 하나만 보여(:61798) 지난 질문과 답을 볼 길이 없었다.
 * 맨 위 하나는 원문 모양 그대로 펼쳐 두고, 지난 질문은 한 줄로 접어 누르면 펼친다. 넷부터는 [이전 질문 n개 더 보기].
 */
function Questions({ list }: { list: ConsultQuestion[] }) {
  const [all, setAll] = useState(false);
  const ul = useRef<HTMLUListElement>(null);
  const rest = list.length - SHOWN;
  // 누른 단추가 없어지므로 새로 나온 첫 질문으로 포커스를 옮긴다
  useEffect(() => {
    if (all) ul.current?.children[SHOWN]?.querySelector("button")?.focus();
  }, [all]);
  return (
    <>
      <ul className="s6-consult-list" ref={ul} aria-label="나의 문의">
        {(all ? list : list.slice(0, SHOWN)).map((q, i) => (
          <li key={q.id} className="s6-consult-qa">
            {i === 0 ? <LatestQuestion q={q} /> : <PastQuestion q={q} />}
          </li>
        ))}
      </ul>
      {!all && rest > 0 && (
        <TextButton className="s6-consult-more" onClick={() => setAll(true)}>
          이전 질문 {rest}개 더 보기
        </TextButton>
      )}
    </>
  );
}

const Status = ({ q }: { q: ConsultQuestion }) => (
  <span className="s6-consult-status" data-answered={!!q.answer || undefined}>
    {q.answer ? "답변 완료" : "답변 대기"}
  </span>
);

/** 답과 답한 때, 또는 언제 답하나 (:61799). 답할 때는 접수 화면과 같게 — 불편·부작용은 30분, 영업시간을 따른다 (사용자가 맡겨 정함(2026-12-23). 원문은 늘 '2시간 안') */
const Answer = ({ q }: { q: ConsultQuestion }) => (
  <>
    {q.answer && <p className="s6-consult-answer">{q.answer.text}</p>}
    <p className="s6-consult-by">{q.answer ? `${q.answer.by} · ${q.answer.at}` : `${q.due ?? "2시간 안에"} 답해 드려요`}</p>
  </>
);

const LatestQuestion = ({ q }: { q: ConsultQuestion }) => (
  <>
    <CardRow>
      <p className="s6-consult-q">{q.text}</p>
      <Status q={q} />
    </CardRow>
    <Answer q={q} />
  </>
);

function PastQuestion({ q }: { q: ConsultQuestion }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" className="s6-consult-past" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        <span className="s6-consult-q">{q.text}</span>
        <Status q={q} />
        <i aria-hidden="true" />
      </button>
      {open && (
        <div id={id}>
          <Answer q={q} />
        </div>
      )}
    </>
  );
}
