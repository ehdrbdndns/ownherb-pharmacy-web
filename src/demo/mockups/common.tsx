// 시안 공용: 예시 데이터 · 틀 · 작은 조각 (티켓 #105). 시안끼리 내용은 같고 꼴만 다르게 하려고 한 곳에 둔다.
// 시각 기준: 2026-12-14 (월) 오후 2시, 12월 7일 수령(1일째) · 30일치 → 8일째.
import type { ReactNode } from "react";

export const NAME = "김지수";
/** 처방 이름 대신 쓰는 말 (설계서 #102 사용자 이야기 42) */
export const MEDICINE = `${NAME}님을 위한 맞춤 한약`;
export const COURSE = { day: 8, total: 30, start: "12월 7일 (월)", end: "1월 5일 (화)" };
export const NEXT_CHECK = { date: "12월 21일 (월)", day: 15, stage: "중간 점검", left: 7 };
/** 30일치 점검 날 (3 · 7 · 15 · 30일째) + 다 드신 뒤 (마지막 날 + 7 = 37일째) */
export const CHECK_DAYS = [3, 7, 15, 30];
export const AFTER_CHECK = { day: 37, date: "1월 12일 (화)" };
export const RENEW_FROM = "1월 3일 (토)";

export interface Dose {
  when: string;
  time: string;
  amount: string;
  /** 지금 시각 기준 표시 (먹었는지 기록하는 단추는 없다 — 원문과 같음) */
  state: "지난 시간" | "다음";
}
export const DOSES: Dose[] = [
  { when: "아침 식후", time: "오전 8:00", amount: "1포", state: "지난 시간" },
  { when: "저녁 식후", time: "오후 7:00", amount: "1포", state: "다음" },
];

export const percent = (day = COURSE.day, total = COURSE.total) => Math.round((day / total) * 100);

/** 주 메뉴 흉내 (실제 AppShell과 같은 클래스 · 같은 반응형: 휴대폰 아래 탭, 1024px 이상 왼쪽 메뉴) */
const TABS = ["홈", "상담", "내 경과", "내 정보"] as const;
export function MockShell({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <main className="shell-main">{children}</main>
      <nav className="shell-nav" aria-label="주 메뉴">
        <ul>
          {TABS.map((t) => (
            <li key={t}>
              <a href="#" className="shell-tab" aria-current={t === "홈" ? "page" : undefined} onClick={(e) => e.preventDefault()}>
                {t}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** 오늘 복약 시간표 — 누르는 곳 없음 */
export function DoseList({ layout = "rows" }: { layout?: "rows" | "columns" }) {
  return (
    <ol className={`mk-doses mk-doses--${layout}`}>
      {DOSES.map((d) => (
        <li key={d.when} className="mk-dose" data-state={d.state}>
          <span className="mk-dose-time">{d.time}</span>
          <span className="mk-dose-when">
            {d.when} · {d.amount}
          </span>
          <span className="mk-dose-state">{d.state === "다음" ? "▶ 다음" : "지난 시간"}</span>
        </li>
      ))}
    </ol>
  );
}

/** 진행 막대 + 글 (색만으로 전하지 않음) */
export function ProgressBar() {
  return (
    <div className="mk-progress">
      <div className="mk-progress-track" aria-hidden="true">
        <div className="mk-progress-fill" style={{ width: `${percent()}%` }} />
      </div>
      <p className="mk-muted">
        {COURSE.total}일 가운데 {COURSE.day}일째 · {COURSE.end}에 끝나요
      </p>
    </div>
  );
}

/** '이어서 받기' 카드 자리 — 약이 끝나기 3일 전 ~ 다 드신 뒤 14일에만 보인다. 8일째라 자리만 표시 */
export function RenewSlot({ className }: { className?: string }) {
  return (
    <section className={["mk-slot", className].filter(Boolean).join(" ")} aria-label="이어서 받기 자리">
      <p className="mk-slot-tag">이어서 받기 카드 자리</p>
      <p className="mk-muted">
        {RENEW_FROM}부터 여기에 &lsquo;이어서 받기 · 다음 상담 예약&rsquo; 카드가 보여요.
      </p>
    </section>
  );
}
