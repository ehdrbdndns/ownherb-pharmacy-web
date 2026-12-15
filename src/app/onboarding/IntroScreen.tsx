// 1단계 소개 화면 (이슈 #120): 앱을 연결했고 예약 기록이 없는 사람이 보는 첫 화면. 탭 없음.
// 오너브 · 한약사 맞춤 상담 · 현대백화점 판교점 / 상담 뒤 약 조제 → 조제 끝나면 바로 수령 · 약 17분 / 주소 · 영업시간 · 전화
// / 서랍 3개 / 의료행위 아님 / 재방문 안내 / [맞춤 한약 상담 예약] · [전화]. 휴대폰 한 줄, PC 두 칸. 글은 intro.ts (원문 그대로).
import { useState } from "react";
import { Link } from "react-router";
import { bookPath } from "../booking/flow";
import { Drawer } from "./Drawer";
import {
  INTRO_ADDRESS,
  INTRO_BOOK,
  INTRO_DEX,
  INTRO_DEX_LEAD,
  INTRO_DRAWERS,
  INTRO_EYEBROW,
  INTRO_FIG,
  INTRO_FLOW,
  INTRO_HOURS,
  INTRO_NOTE,
  INTRO_PHONE,
  INTRO_REVISIT,
  INTRO_TRUST,
  INTRO_USES,
  type IntroDrawerId,
} from "./intro";
import "./onboarding.css";

function DrawerBody({ id }: { id: IntroDrawerId }) {
  if (id === "uses")
    return (
      <>
        <ul className="intro-list" aria-label="이런 분들이 찾아요">
          {INTRO_USES.map(([t, d]) => (
            <li key={t}>
              <strong>{t}</strong>
              <span>{d}</span>
            </li>
          ))}
        </ul>
        <h3 className="intro-sub-h">오너브 약재 도감</h3>
        <p className="intro-muted">{INTRO_DEX_LEAD}</p>
        <ul className="intro-dex">
          {INTRO_DEX.map((h) => (
            <li key={h.name}>
              <strong>
                {h.name} <span lang="zh-Hant">{h.hanja}</span>
              </strong>
              <span>{h.line}</span>
            </li>
          ))}
        </ul>
      </>
    );
  if (id === "trust")
    return (
      <dl className="intro-trust">
        {INTRO_TRUST.map(([t, d]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{d}</dd>
          </div>
        ))}
      </dl>
    );
  return (
    <ol className="intro-flow">
      {INTRO_FLOW.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ol>
  );
}

/** showBook=false: 위에 따로 주 단추(거절 · 만료 뒤 '다른 시간 고르기')가 있을 때 — 주 단추는 화면에 하나 */
export function IntroScreen({ showBook = true }: { showBook?: boolean }) {
  const [open, setOpen] = useState<IntroDrawerId | null>(null);
  const drawer = INTRO_DRAWERS.find((d) => d.id === open);

  return (
    <div className="intro" data-testid="intro">
      <div className="intro-col">
        <header className="intro-hero glow">
          <p className="intro-eyebrow">{INTRO_EYEBROW}</p>
          <h1 className="intro-title">
            오너브 <span className="intro-wm" lang="en">OWNHERB PHARMACY</span>
          </h1>
        </header>
        <section className="intro-fig" aria-label="방문 시간 흐름">
          <p className="intro-fig-top">
            <span>{INTRO_FIG.top[0]}</span>
            <span aria-hidden="true">→</span>
            <span>{INTRO_FIG.top[1]}</span>
          </p>
          <p className="intro-fig-big">
            <strong>{INTRO_FIG.big}</strong>
            <span>{INTRO_FIG.unit}</span>
          </p>
        </section>
        <dl className="intro-info">
          <div>
            <dt>주소</dt>
            <dd>
              {INTRO_ADDRESS.text} <span className="intro-muted">{INTRO_ADDRESS.note}</span>
            </dd>
          </div>
          <div>
            <dt>영업시간</dt>
            <dd>
              {INTRO_HOURS.text} <span className="intro-muted">{INTRO_HOURS.note}</span>
            </dd>
          </div>
          <div>
            <dt>전화</dt>
            <dd>
              {INTRO_PHONE.text} <span className="intro-muted">{INTRO_PHONE.note}</span>
            </dd>
          </div>
        </dl>
      </div>
      <div className="intro-col">
        <ul className="intro-rows" aria-label="더 알아보기">
          {INTRO_DRAWERS.map((d) => (
            <li key={d.id}>
              <button type="button" className="intro-row" aria-haspopup="dialog" onClick={() => setOpen(d.id)}>
                <span>{d.label}</span>
                <span aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="intro-note">{INTRO_NOTE}</p>
        <p className="intro-revisit">{INTRO_REVISIT}</p>
        <div className="intro-actions">
          {showBook && (
            <Link to={bookPath()} className="ui-btn ui-btn--primary intro-book">
              {INTRO_BOOK}
            </Link>
          )}
          <a href={INTRO_PHONE.tel} className="ui-btn ui-btn--secondary intro-call">
            전화
          </a>
        </div>
      </div>
      {drawer && (
        <Drawer title={drawer.title} onClose={() => setOpen(null)}>
          <DrawerBody id={drawer.id} />
        </Drawer>
      )}
    </div>
  );
}
