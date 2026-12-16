// 내 정보: 연결 정보 · 다음 예약(바꾸기 · 취소) · 끝난 예약 · 글자 크게 보기 · 앱 동의 한 줄(누르면 /me/consent에서 선택 동의 바꾸기, #109).
import { Link } from "react-router";
import { formatSlot } from "../../api/clock";
import { nextBookings, pastBookings, targetLabel } from "../../rules/booking";
import { useApiData, useNow } from "../../api/context";
import { Card, SkeletonScreen } from "../../ui";
import { BookingCard } from "../booking/BookingCard";
import { bookPath } from "../booking/flow";
import { ConsentRow } from "./ConsentRow";
import "./me.css";
import { TextSizeToggle } from "./TextSizeToggle";
import { useRefreshFrame } from "../Frame";

export function MePage() {
  const now = useNow();
  const { data, reload } = useApiData(async (api) => {
    const [link, bookings] = await Promise.all([api.link.status(), api.booking.mine()]);
    return { link, bookings };
  });
  const refreshFrame = useRefreshFrame();
  const changed = async () => {
    await reload();
    refreshFrame();
  };

  return (
    <section className="me">
      <h1>내 정보</h1>
      {!data ? (
        <SkeletonScreen label="내 정보를 불러오는 중" />
      ) : (
        <div className="me-grid">
          <div className="me-main">
            <Card title="다음 예약">
              {(() => {
                const next = nextBookings(data.bookings, now);
                return next.length ? (
                  <div className="me-next">
                    {next.map((b) => (
                      <BookingCard key={b.id} booking={b} onChanged={changed} />
                    ))}
                  </div>
                ) : (
                  <p className="me-empty">다음 예약이 없어요</p>
                );
              })()}
              <Link to={bookPath()} className="ui-btn ui-btn--secondary ui-btn--block">
                상담 예약하기
              </Link>
            </Card>
            {/* '끝난 예약': 취소 · 거절 · 만료는 날짜가 아직 안 와도 여기 들어가서 '지난'이 아니다 (QA 12) */}
            <Card title="끝난 예약">
              {(() => {
                const past = pastBookings(data.bookings, now);
                return past.length ? (
                  <ul className="me-past">
                    {past.map((b) => (
                      <li key={b.id} data-testid="past-booking">
                        <span className="me-past-when">{formatSlot(b)}</span>
                        <span className="me-past-who">{targetLabel(b)}</span>
                        <span className="me-past-status">{b.status}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="me-empty">끝난 예약이 없어요</p>
                );
              })()}
            </Card>
          </div>
          <div className="me-side">
            <Card title="내 연결">
              {data.link.linked ? (
                <p>
                  {data.link.name} · {data.link.phone}
                </p>
              ) : (
                <p className="me-empty">아직 연결하지 않았어요. 처음 예약할 때 이름과 휴대폰 번호로 연결해요.</p>
              )}
            </Card>
            <Card title="보기 설정">
              <TextSizeToggle />
            </Card>
            <ConsentRow />
          </div>
        </div>
      )}
    </section>
  );
}
