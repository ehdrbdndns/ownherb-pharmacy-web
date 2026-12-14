import { formatKstDate } from "../../api/clock";
import { useNow } from "../../api/context";

export function HomePage() {
  const now = useNow();
  return (
    <section>
      <h1>홈</h1>
      <p data-testid="today">{formatKstDate(now)}</p>
    </section>
  );
}
