// /progress — 약을 받기 전의 아래 탭 '내 경과': 빈 상태 한 칸 (원문 2단계 내 경과 탭 글 그대로 N:18617). 약을 받은 뒤는 app/stage6/CourseTabs.tsx.
import { Card } from "../../ui";
import "./progress.css";

export const ProgressPage = () => (
  <section className="pg">
    <h1>내 경과</h1>
    <Card title="아직 쌓인 경과가 없어요" data-testid="progress-empty">
      <p>
        <strong>복약을 시작하면 열려요</strong>
      </p>
      <p className="pg-note">복용 중 점검 답과 약국이 보낸 경과 리포트가 여기에 모여요.</p>
    </Card>
  </section>
);
