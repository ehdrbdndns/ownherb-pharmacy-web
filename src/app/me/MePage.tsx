// 내 정보: 연결 정보 · 글자 크게 보기 · 앱 동의 한 줄(누르면 /me/consent에서 선택 동의 바꾸기, #109).
// 예약 목록은 두지 않는다 — 예약은 네이버 예약에서만 보고 바꾼다 (ADR 0003 · #126).
import { useApiData } from "../../api/context";
import { formatPhoneApp } from "../../rules/phone";
import { Card, SkeletonScreen } from "../../ui";
import { ConsentRow } from "./ConsentRow";
import "./me.css";
import { TextSizeToggle } from "./TextSizeToggle";

export function MePage() {
  const { data } = useApiData((api) => api.link.status());

  return (
    <section className="me">
      <h1>내 정보</h1>
      {!data ? (
        <SkeletonScreen label="내 정보를 불러오는 중" />
      ) : (
        <div className="me-grid">
          <Card title="내 연결">
            {data.linked ? (
              <p>
                {data.name} · {formatPhoneApp(data.phone)}
              </p>
            ) : (
              <p className="me-empty">아직 연결하지 않았어요. 예약하신 이름과 휴대폰 번호로 연결해요.</p>
            )}
          </Card>
          <Card title="보기 설정">
            <TextSizeToggle />
          </Card>
          <ConsentRow />
        </div>
      )}
    </section>
  );
}
