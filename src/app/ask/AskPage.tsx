// /consult/ask — 질문 보내기 두 단계: ① 무엇이 궁금한지(분야) ② 질문 쓰기 → 보냄 화면.
// 근거: 새 기준 raw/assignment/v3/ownherb-pharmacy-v13.15R.html:47388-47423 (한 화면 한 단계 · 1/2 · 2/2 · [다음] · [질문 보내기]) · :6234-6247 (분야 · 자주 묻는 문장 · 안내).
// 사진 첨부는 새 기준에서 확인하지 못해 넣지 않았다 (노트 02).
import { useId, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useApi, useApiData } from "../../api/context";
import { errorMessage } from "../../api/errors";
import type { QuestionCategory } from "../../api/types";
import { QUESTION_CATEGORIES } from "../../rules/course/ask";
import { Button, Chip, Notice, SkeletonScreen } from "../../ui";
import { consultAskedPath, CONSULT_PATH } from "./flow";
import "./ask.css";

export function AskPage() {
  const api = useApi();
  const navigate = useNavigate();
  const { data: course } = useApiData((a) => a.course.current());
  const [step, setStep] = useState<1 | 2>(1);
  const [cat, setCat] = useState<QuestionCategory>();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const textId = useId();

  if (course === undefined) return <SkeletonScreen label="질문 화면을 불러오는 중" />;
  if (course === null) {
    return (
      <section className="ask">
        <h1>한약사에게 묻기</h1>
        <p>복약이 시작되면 질문할 수 있어요.</p>
        <Link to={CONSULT_PATH} className="ui-btn ui-btn--secondary">
          상담으로 돌아가기
        </Link>
      </section>
    );
  }

  const category = QUESTION_CATEGORIES.find((c) => c.id === cat);
  const send = async () => {
    if (!cat) return;
    setBusy(true);
    setError(undefined);
    try {
      const q = await api.course.ask({ cat, text });
      navigate(consultAskedPath(q.id), { replace: true });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <section className="ask">
      <h1>한약사에게 묻기</h1>
      <Notice tone="danger" title="숨이 차거나 얼굴 · 입술이 붓는다면 질문을 기다리지 말고 119 또는 가까운 응급실로 가세요" />

      <div className="ask-progress">
        <p className="ask-step">
          <b>{step} / 2</b>
          <span>{step === 1 ? "무엇을 물어볼까요" : "질문 쓰기"}</span>
        </p>
        <progress className="ask-bar" value={step} max={2} aria-label="질문 단계" />
      </div>

      {step === 1 ? (
        <fieldset className="ask-group">
          <legend>무엇이 궁금하세요?</legend>
          <div className="ask-chips">
            {QUESTION_CATEGORIES.map((c) => (
              <Chip key={c.id} selected={cat === c.id} onChange={() => setCat(c.id)}>
                {c.label}
              </Chip>
            ))}
          </div>
        </fieldset>
      ) : (
        <>
          <fieldset className="ask-group">
            <legend>자주 묻는 문장</legend>
            <div className="ask-chips">
              {category?.examples.map((t) => (
                <Chip key={t} selected={text === t} onChange={() => setText(t)}>
                  {t}
                </Chip>
              ))}
            </div>
          </fieldset>
          <div className="ui-field">
            <label className="ui-field-label" htmlFor={textId}>
              질문 내용
            </label>
            <textarea
              id={textId}
              className="ui-field-input ask-text"
              rows={4}
              maxLength={500}
              placeholder="예: 저녁 약을 빼먹었어요"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <p className="ui-field-hint">
              {cat === "side" ? "불편 · 부작용 질문은 30분 안에 한약사가 먼저 확인해요." : "영업시간(10:30~20:00) 기준 2시간 안에 답해요."} 답은 이 화면에서 볼 수 있고, 오면 알림으로도 알려 드려요.
            </p>
          </div>
        </>
      )}

      {error && (
        <p className="ask-error" role="alert">
          {error}
        </p>
      )}
      <div className="ask-actions">
        {step === 1 ? (
          <Button block disabled={!cat} onClick={() => setStep(2)}>
            다음
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={() => setStep(1)}>
              이전
            </Button>
            <Button block disabled={busy || !text.trim()} onClick={send}>
              질문 보내기
            </Button>
          </>
        )}
        <Link to={CONSULT_PATH} className="ui-btn ui-btn--quiet">
          그만하기
        </Link>
      </div>
    </section>
  );
}
