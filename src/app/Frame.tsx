// 틀 고르기 (이슈 #120): 복약 문서가 생긴 뒤(6단계, 수령 완료)에만 탭 틀(AppShell). 그 전에는 탭 없는 온보딩 틀.
// 모든 경로가 이 틀 안에 있다 — 같은 주소(/me · /check …)도 단계에 따라 틀만 바뀐다.
import { Link, Outlet, useLocation } from "react-router";
import { useApiData } from "../api/context";
import { SkeletonScreen } from "../ui";
import { AppShell } from "./AppShell";
import { TextSizeToggle } from "./me/TextSizeToggle";
import "./onboarding/onboarding.css";

export function Frame() {
  const { pathname } = useLocation();
  // 주소가 바뀔 때마다 다시 본다 (연결 · 수령 완료 뒤 틀이 바로 바뀌게). 불러오는 동안은 앞 틀을 그대로 둔다
  const { data } = useApiData(async (api) => {
    const [course, link] = await Promise.all([api.course.current(), api.link.status()]);
    return { inCourse: !!course, linked: link.linked };
  }, [pathname]);
  if (!data)
    return (
      <main className="onb-main" id="main">
        <SkeletonScreen label="앱을 여는 중" />
      </main>
    );
  return data.inCourse ? <AppShell /> : <OnboardingShell linked={data.linked} />;
}

/** 탭 없는 틀: 위에 오너브 이름 · 글자 크게 보기(연결 전 화면에서도 켠다) · (연결한 뒤) '내 정보'. 내 정보 화면에는 같은 토글이 이미 있어 위쪽 것은 뺀다 */
function OnboardingShell({ linked }: { linked: boolean }) {
  const { pathname } = useLocation();
  return (
    <div className="onb" data-testid="onboarding-frame">
      <header className="onb-head">
        <Link to="/" className="onb-brand" aria-label="오너브 처음 화면">
          OWNHERB
        </Link>
        <div className="onb-tools">
          {pathname !== "/me" && <TextSizeToggle compact className="onb-text-size" />}
          {linked && pathname !== "/me" && (
            <Link to="/me" className="ui-btn ui-btn--quiet onb-me">
              내 정보
            </Link>
          )}
        </div>
      </header>
      <main className="onb-main" id="main">
        <Outlet />
      </main>
    </div>
  );
}
