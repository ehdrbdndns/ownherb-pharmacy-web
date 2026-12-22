// 6단계 모음 (티켓 #138) — 공용 부품의 모든 상태 + 다섯 화면. 시연 · 개발용: src/boot.tsx에서만 끼우고 전달 때 src/demo와 함께 지운다.
//   /stage6                  공용 부품 + 화면마다 상태 틀을 나란히
//   /stage6/:screen/:state   그 상태 하나만 390 × 800 (재기 · 스크린샷용). 왼쪽 위 0,0에 놓인다 → 우리 y = 원문 y − 44
//   ?big=1                   글자 크게
// /parts(1 · 2단계 부품 모음)와 섞지 않는다 — 그 화면의 e2e는 14px · 44px 기준이고 6단계는 원문 크기 그대로다.
import { useEffect, type ReactNode, type SyntheticEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import type { ExtraRoute } from "../../app/App";
import { getTextSize, setTextSize } from "../../design/textSize";
import { PartsBoard, partsScreen } from "./parts";
import type { GalleryScreen } from "./types";
import "./stage6.css";

const files = import.meta.glob<{ default: GalleryScreen }>("./screens/*.tsx", { eager: true });
export const SCREENS: [id: string, screen: GalleryScreen][] = [["parts", partsScreen], ...Object.entries(files).map(([path, m]): [string, GalleryScreen] => [path.replace(/^.*\/|\.tsx$/g, ""), m.default])];

/** 틀 안의 링크(아래 탭 · 전화)를 눌러도 모음을 떠나지 않는다 */
const stay = (e: SyntheticEvent) => {
  if ((e.target as Element).closest("a")) e.preventDefault();
};
const Phone = ({ children }: { children: ReactNode }) => (
  <div className="stage6-phone" data-testid="stage6-phone" onClickCapture={stay}>
    {children}
  </div>
);

function useBig() {
  const [q, setQ] = useSearchParams();
  const big = q.get("big") === "1";
  useEffect(() => {
    // App이 처음에 저장된 글자 크기를 적용한 다음에 덮는다
    const before = getTextSize();
    const t = setTimeout(() => setTextSize(big ? "large" : "normal"));
    return () => {
      clearTimeout(t);
      setTextSize(before);
    };
  }, [big]);
  return [big, (on: boolean) => setQ(on ? { big: "1" } : {}, { replace: true })] as const;
}

function Board() {
  const [big, setBig] = useBig();
  return (
    <div className="stage6-board">
      <h1>6단계 모음</h1>
      <label>
        <input type="checkbox" checked={big} onChange={(e) => setBig(e.target.checked)} /> 글자 크게
      </label>
      <PartsBoard />
      {SCREENS.map(([id, s]) => (
        <section key={id} aria-label={s.title}>
          <h2>{s.title}</h2>
          {s.states.length === 0 && <p>아직 없음 — screens/{id}.tsx</p>}
          <div className="stage6-row">
            {s.states.map((st) => (
              <figure key={st.id}>
                <figcaption>
                  <Link to={`/stage6/${id}/${st.id}`}>{st.name}</Link>
                </figcaption>
                {!st.wide && <Phone>{st.element}</Phone>}
              </figure>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function One() {
  const { screen, state } = useParams();
  useBig();
  const st = SCREENS.find(([id]) => id === screen)?.[1].states.find((x) => x.id === state);
  if (st?.wide) return <div onClickCapture={stay}>{st.element}</div>;
  return st ? <Phone key={st.id}>{st.element}</Phone> : <p>없는 상태예요: {`${screen}/${state}`}</p>;
}

export const stage6Routes: ExtraRoute[] = [
  { path: "stage6", element: <Board /> },
  { path: "stage6/:screen/:state", element: <One /> },
];
