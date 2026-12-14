// 내 정보: 지금은 앱 동의 칸만 (#109). 다음 예약 · 지난 예약 등은 다른 티켓이 이 화면에 더한다.
import { ConsentSettings } from "../check/ConsentSettings";

export function MePage() {
  return (
    <section className="me">
      <h1>내 정보</h1>
      <ConsentSettings />
    </section>
  );
}
