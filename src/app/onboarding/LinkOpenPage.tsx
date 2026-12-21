// /r/:linkCode — 예약 확정 알림톡의 링크 (#127 · ADR 0003). 예약코드를 기억하고 처음 화면(/)으로 간다 — 연결 전이면 앱 시작, 이미 연결했으면 홈.
// 사용자 결정(2026-12-21): 링크를 따로 서버에 묻지 않는다(API를 줄임). 틀렸거나 취소 · 오래된 링크면 본인 인증(connect) 때 링크 없이 연결한 것처럼 다룬다.
import { Navigate, useParams } from "react-router";
import { useApiData } from "../../api/context";
import { SkeletonScreen } from "../../ui";
import { forgetLinkCode, rememberLinkCode } from "./linkCode";

export function LinkOpenPage() {
  const { linkCode = "" } = useParams();
  const { data: done } = useApiData(
    async (api) => {
      if ((await api.link.status()).linked) return true;
      if (linkCode) rememberLinkCode(linkCode);
      else forgetLinkCode();
      return true;
    },
    [linkCode],
  );
  if (!done) return <SkeletonScreen label="앱을 여는 중" />;
  return <Navigate to="/" replace />;
}
