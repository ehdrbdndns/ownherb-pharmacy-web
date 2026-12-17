// /r/:code — 예약 확정 알림톡의 링크 (#127 · ADR 0003). 링크를 열 수 있으면 예약코드를 기억하고, 아니면(틀림 · 취소 · 오래됨) 잊는다.
// 어느 쪽이든 오류 화면 없이 처음 화면(/)으로 간다 — 연결 전이면 앱 시작, 이미 연결했으면 홈. 까닭은 화면에 드러내지 않는다.
import { Navigate, useParams } from "react-router";
import { useApiData } from "../../api/context";
import { SkeletonScreen } from "../../ui";
import { forgetLinkCode, rememberLinkCode } from "./linkCode";

export function LinkOpenPage() {
  const { code = "" } = useParams();
  const { data } = useApiData(
    async (api) => {
      const link = await api.link.status();
      if (link.linked) return "linked" as const;
      const ok = await api.link.openLink(code).catch(() => false);
      if (ok) rememberLinkCode(code);
      else forgetLinkCode();
      return ok ? ("open" as const) : ("none" as const);
    },
    [code],
  );
  if (data === undefined) return <SkeletonScreen label="앱을 여는 중" />;
  return <Navigate to="/" replace />;
}
