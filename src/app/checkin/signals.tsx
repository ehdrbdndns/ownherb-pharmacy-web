// 안전 신호 · 경보 표시 — 색만으로 전하지 않는다: Notice의 아이콘 + 종류 글 + 단계 제목('바로 119 · 응급실' · '오늘 바로 연락 · 복용 중단' · '한약사에게 알려 주세요').
import type { SafetyLevel } from "../../api/types";
import { SAFETY } from "../../rules/course/safety";
import { Notice, type NoticeTone } from "../../ui";

const TONE: Record<SafetyLevel, NoticeTone> = { "119": "danger", today: "warn", tell: "info" };

/** 안전 신호 안내 한 장 (단계 이름 · 할 일) */
export function SafetySignal({ level }: { level: SafetyLevel }) {
  const tier = SAFETY[level];
  return (
    <div className="checkin-signal" data-testid="safety-signal" data-level={level} aria-live="polite">
      <Notice tone={TONE[level]} title={`안전 신호 · ${tier.title}`}>
        <p>{tier.act}</p>
      </Notice>
    </div>
  );
}

/** 경보 — 약국이 연락드린다 */
export function AlertNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div className="checkin-alert" data-testid="alert-notice">
      <Notice tone="warn" title="경보 · 약국이 연락드릴게요">
        <p>{compact ? "남겨 주신 답을 한약사가 확인하고 오늘 안에 연락드려요." : "남겨 주신 답을 한약사가 확인하고 오늘 안에 연락드려요. 급하면 매장으로 전화 주세요."}</p>
      </Notice>
    </div>
  );
}
