// 대표 화면 시안 (/mockups) — 화면 3가지 × 서로 다른 꼴 3안 (티켓 #105). 사용자가 고르면 이후 화면 티켓의 기준이 된다.
// 시연 · 개발용: src/boot.tsx에서만 끼우고, 전달 때 src/demo와 함께 지운다.
//   /mockups                 모아 보기 (안마다 휴대폰 390×844 · PC 1440×900 틀을 나란히)
//   /mockups/:screen/:option 시안 하나만 (틀 안 · 스크린샷용)
import { useState, type ComponentType } from "react";
import { useParams } from "react-router";
import type { ExtraRoute } from "../../app/App";
import { Chip } from "../../ui";
import { CheckCardStack, CheckOneByOne, CheckTabs } from "./CheckMockups";
import { HomeBento, HomeCards, HomeRingList } from "./HomeMockups";
import { PcCalendar, PcHeroList, PcTwoColumns } from "./PcMockups";
import "./mockups.css";

export interface MockupOption {
  id: "a" | "b" | "c";
  name: string;
  /** 꼴 */
  form: string;
  good: string;
  weak: string;
  Component: ComponentType;
}
export interface MockupScreen {
  id: "check" | "home" | "pc";
  title: string;
  about: string;
  options: MockupOption[];
}

export const MOCKUPS: MockupScreen[] = [
  {
    id: "check",
    title: "① 상담 전 체크 한 장 — 고른 증상 자세히",
    about: "언제부터(5칸) · 지난 7일 가운데 며칠 · 1~10. 답해야 다음. PC에서도 가운데 한 칸.",
    options: [
      { id: "a", name: "한 문항씩", form: "한 화면 한 가지 크게", good: "질문 하나만 크게 보여 헷갈릴 일이 없어요", weak: "증상 3개면 9번 넘겨야 하고 전체가 안 보여요", Component: CheckOneByOne },
      { id: "b", name: "증상 카드 쌓기", form: "카드 쌓기", good: "한 화면에서 다 답하고 훑어볼 수 있어요", weak: "길게 내려야 하고 빠진 칸을 놓치기 쉬워요", Component: CheckCardStack },
      { id: "c", name: "증상별 탭", form: "탭", good: "어느 증상이 끝났는지 위에서 바로 보여요", weak: "증상이 많으면 탭이 빽빽해지고 탭을 못 보고 지나칠 수 있어요", Component: CheckTabs },
    ],
  },
  {
    id: "home",
    title: "② 복약 중 홈 (휴대폰)",
    about: "진행 n일째 · 오늘 복약 시간표(누르는 곳 없음) · 다음 점검 · 지금 컨디션 · 이어서 받기 자리.",
    options: [
      { id: "a", name: "카드 쌓기", form: "카드 쌓기", good: "익숙하고 위에서 아래로 차례대로 읽혀요", weak: "가장 중요한 '지금 컨디션' 단추가 아래로 밀려요", Component: HomeCards },
      { id: "b", name: "진행 고리 + 목록", form: "한 가지 크게 + 목록형", good: "며칠째인지와 할 일 하나가 첫눈에 들어와요", weak: "복약 시간이 목록 한 줄로 작아져요", Component: HomeRingList },
      { id: "c", name: "벤토 격자", form: "벤토 격자", good: "한 화면에 거의 다 들어가 내릴 일이 적어요", weak: "칸이 작아 글자 크게 보기에서는 빽빽해요", Component: HomeBento },
    ],
  },
  {
    id: "pc",
    title: "③ PC 홈 (왼쪽 메뉴 + 두 칸)",
    about: "② 내용 + 한약사 답변 · 경과 미리보기. 휴대폰 크기에서는 한 줄로 접혀요.",
    options: [
      { id: "a", name: "오늘 | 점검 · 경과 두 칸", form: "두 칸 카드", good: "왼쪽은 할 일, 오른쪽은 기록으로 역할이 나뉘어요", weak: "두 칸 높이가 달라 한쪽 아래가 비어 보여요", Component: PcTwoColumns },
      { id: "b", name: "큰 진행판 + 옆 목록", form: "한 가지 크게 + 목록형", good: "30일 띠에 점검 날까지 넓게 보여 줘요", weak: "오른쪽 목록은 눌러야 내용이 보여요", Component: PcHeroList },
      { id: "c", name: "달력 + 그날 보기", form: "달력 · 상세 (마스터-디테일)", good: "점검 날 · 끝나는 날을 달력으로 미리 봐요", weak: "달력 칸이 많아 휴대폰에서는 빽빽하고 길어요", Component: PcCalendar },
    ],
  },
];

export const DEVICES = {
  mobile: { label: "휴대폰", w: 390, h: 844, scale: 1 },
  pc: { label: "PC", w: 1440, h: 900, scale: 0.5 },
} as const;

const href = (s: string, o: string) => `/mockups/${s}/${o}`;

function Frame({ screen, option, device }: { screen: string; option: MockupOption; device: keyof typeof DEVICES }) {
  const d = DEVICES[device];
  const src = href(screen, option.id);
  return (
    <figure className="mk-frame">
      <div className="mk-frame-box" style={{ width: d.w * d.scale, height: d.h * d.scale }}>
        <iframe src={src} title={`${option.name} · ${d.label}`} loading="lazy" style={{ width: d.w, height: d.h, transform: `scale(${d.scale})` }} />
      </div>
      <figcaption className="mk-muted">
        {d.label} {d.w}×{d.h}
        {d.scale < 1 && " (절반으로 줄임)"} ·{" "}
        <a href={src} target="_blank" rel="noreferrer">
          새 창
        </a>
      </figcaption>
    </figure>
  );
}

export function MockupGallery() {
  const [cur, setCur] = useState<MockupScreen["id"]>("check");
  const screen = MOCKUPS.find((s) => s.id === cur)!;
  return (
    <div className="mk-gallery" data-testid="mockup-gallery">
      <header className="mk-gallery-head">
        <h1>대표 화면 시안</h1>
        <p className="mk-muted">화면마다 꼴이 다른 3안. 하나씩 골라 주세요. (시연 · 개발용, 전달 때 지움)</p>
        <div className="ui-row" role="group" aria-label="화면 고르기">
          {MOCKUPS.map((s) => (
            <Chip key={s.id} selected={s.id === cur} onChange={() => setCur(s.id)}>
              {s.title.split(" — ")[0].split(" (")[0]}
            </Chip>
          ))}
        </div>
      </header>
      <section aria-labelledby="mk-screen-title">
        <h2 id="mk-screen-title">{screen.title}</h2>
        <p className="mk-muted">{screen.about}</p>
        {screen.options.map((o) => (
          <article key={o.id} className="mk-option" aria-labelledby={`mk-opt-${o.id}`}>
            <h3 id={`mk-opt-${o.id}`}>
              {o.id.toUpperCase()}안 · {o.name} <span className="mk-option-form">({o.form})</span>
            </h3>
            <p className="mk-option-desc">
              좋은 점: {o.good} · 약점: {o.weak}
            </p>
            <div className="mk-frames">
              <Frame screen={screen.id} option={o} device="mobile" />
              <Frame screen={screen.id} option={o} device="pc" />
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

export function MockupSolo() {
  const { screen, option } = useParams();
  const s = MOCKUPS.find((x) => x.id === screen);
  const o = s?.options.find((x) => x.id === option);
  if (!s || !o) return <p className="mk-solo">없는 시안이에요.</p>;
  return (
    <div className="mk-solo" data-testid="mockup" data-screen={s.id} data-option={o.id}>
      <o.Component />
    </div>
  );
}

export const mockupRoutes: ExtraRoute[] = [
  { path: "mockups", element: <MockupGallery /> },
  { path: "mockups/:screen/:option", element: <MockupSolo /> },
];
