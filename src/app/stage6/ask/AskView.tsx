// 6단계 질문 쓰기 두 단계 (티켓 #140) — 원문 v13.37R 바탕 :6410-6417 · 단계 나눔 G-app6 :47380-47800 · 종류 아이콘 · 함께 가는 불편 · 119 문구 :61076-61082. 모양 값은 ask.css.
// 자료와 동작은 모두 밖에서 받는다 (앱에 잇는 곳은 ../CourseTabs.tsx).
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { errorMessage } from "../../../api/errors";
import type { QuestionCategory } from "../../../api/types";
import { ASK_CATEGORIES, ASK_MAX } from "../../../rules/stage6/ask";
import { NUM, S6Frame, S6Toast, StepFoot, StepProgress, StepQuestion } from "..";
import "./ask.tokens.css";
import "./ask.css";

export interface AskDraft {
  cat: QuestionCategory;
  /** 앞뒤 빈칸을 뺀 글 */
  text: string;
}

export interface AskViewProps {
  /** 질문과 함께 가는 리포트 불편과 가장 최근 점수 (없으면 null → '—') */
  discomforts: { name: string; score: number | null }[];
  /** 지점 영업시간 '10:30~20:00' */
  hours: string;
  /** 들어온 탭으로: ‹ 와 1단계의 [이전] */
  onBack: () => void;
  /** 질문 보내기. 실패하면 던진다 — 쓴 글은 그대로 남고 까닭이 뜬다 */
  onSend: (draft: AskDraft) => Promise<void>;
  defaultStep?: 1 | 2;
  defaultCategory?: QuestionCategory;
  defaultText?: string;
}

/** 처음 고르면 저절로 2단계로 가기까지 (누른 뒤 자동으로 다음 칸 — G-app6 끝, 420ms) */
const AUTO_NEXT_MS = 420;
/** 알림이 떠 있는 시간 */
const TOAST_MS = 2200;

export function AskView({ discomforts, hours, onBack, onSend, defaultStep = 1, defaultCategory, defaultText = "" }: AskViewProps) {
  const [step, setStep] = useState(defaultStep);
  const [cat, setCat] = useState(defaultCategory);
  const [text, setText] = useState(defaultText);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heading = useRef<HTMLSpanElement>(null);
  const headingId = useId();
  const textId = useId();
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [error]);

  // 누른 단추가 사라지므로 단계가 바뀌면 새 제목으로 초점을 옮긴다 (키보드 · 화면 읽기. 보이는 모양은 그대로)
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    const body = heading.current?.closest(".s6-body");
    if (body) body.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const go = (to: 1 | 2) => {
    clearTimeout(timer.current);
    setStep(to);
  };
  const pick = (id: QuestionCategory) => {
    // 이미 고른 채 바꿀 때는 저절로 넘기지 않는다 (원문 had)
    if (!cat) timer.current = setTimeout(() => setStep(2), AUTO_NEXT_MS);
    setCat(id);
  };

  const send = async () => {
    if (!cat || sending) return;
    setSending(true);
    try {
      await onSend({ cat, text: text.trim() });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const category = ASK_CATEGORIES.find((c) => c.id === cat);
  const ready = !!cat && !!text.trim() && !sending;
  const foot =
    step === 1 ? (
      <StepFoot onPrev={onBack} nextLabel="다음" ready={!!cat} onNext={() => go(2)} />
    ) : (
      <StepFoot onPrev={() => go(1)} nextLabel="질문 보내기" ready={ready} onNext={send} />
    );
  const headingText = (t: string) => (
    <span ref={heading} id={headingId} tabIndex={-1} className="s6-ask-heading">
      {t}
    </span>
  );

  return (
    <S6Frame pad="step" title="한약사에게 묻기" onBack={onBack} foot={foot}>
      <StepProgress step={step} total={2} section={step === 1 ? "무엇을 물어볼까요" : "질문 쓰기"} />
      <p className="s6-ask-warn">
        <Icon>{ALERT}</Icon>
        <span>숨 차거나 입술 · 목이 부으면 질문 말고 바로 119</span>
      </p>
      {discomforts.length > 0 && <Carried discomforts={discomforts} />}
      {step === 1 ? (
        <div className="s6-ask-part" key="1">
          <StepQuestion>{headingText("무엇이 궁금하세요?")}</StepQuestion>
          <div className="s6-ask-cats" role="group" aria-labelledby={headingId}>
            {ASK_CATEGORIES.map((c) => (
              <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => pick(c.id)}>
                <Icon>{ICONS[c.id]}</Icon>
                {c.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="s6-ask-part" key="2">
          <h1 className="s6-ask-sub s6-glow">{headingText("자주 묻는 문장")}</h1>
          <div className="s6-ask-examples" role="group" aria-labelledby={headingId}>
            {category?.examples.map((t) => (
              <button key={t} type="button" aria-pressed={text === t} onClick={() => setText(t)}>
                {t}
              </button>
            ))}
          </div>
          <label className="s6-ask-label" htmlFor={textId}>
            질문 내용
          </label>
          <textarea id={textId} className="s6-ask-text" maxLength={ASK_MAX} placeholder="예: 저녁 약을 빼먹었어요" value={text} onChange={(e) => setText(e.target.value)} />
          {/* 사용자 결정(2026-12-22) 결정 14: 원문의 '사진 1장 첨부' 줄은 사진 기능을 만들 때까지 숨긴다 (원문 :6569-6570) */}
          {cat === "side" ? (
            <p className="s6-ask-note" data-side>
              불편·부작용 질문은 30분 안에 한약사가 먼저 확인해요. 질문과 답변은 다음 상담에서 함께 봐요.
            </p>
          ) : (
            <p className="s6-ask-note">{hours} · 2시간 안에 답해요</p>
          )}
        </div>
      )}
      {error && <S6Toast>{error}</S6Toast>}
    </S6Frame>
  );
}

/** 질문과 함께 가는 리포트 불편 (:61080) */
function Carried({ discomforts }: Pick<AskViewProps, "discomforts">) {
  const id = useId();
  return (
    <div className="s6-ask-carried">
      <p id={id}>질문과 함께 가요</p>
      <ul aria-labelledby={id}>
        {discomforts.map((d, i) => (
          <li key={d.name}>
            <em>{NUM[i]}</em>
            {d.name} <b>{d.score ?? "—"}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

/** 원문 ico()의 path 그대로 (stage6-notes/svg/icon-ask-*) */
const ALERT = <path d="M12 3L2 20h20zM12 10v4M12 17h.01" />;
const ICONS: Record<QuestionCategory, ReactNode> = {
  how: <path d="M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 10l7 7" />,
  side: ALERT,
  drug: <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3" />,
  life: <path d="M4 20C4 10 12 4 20 4c0 8-6 16-16 16zM6 18c4-4 7-8 11-12" />,
  order: <path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" />,
  etc: <path d="M4 5h16v11H9l-5 4z" />,
};
