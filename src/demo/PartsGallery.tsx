// 부품 모음 화면 (/parts) — 디자인 토큰과 기본 부품을 한눈에 본다 (티켓 #104). 시연 · 개발용.
// 시연 페이지처럼 src/boot.tsx에서만 끼우고, 전달 때 src/demo와 함께 지운다.
import { useState, type ReactNode } from "react";
import { contrastRatio } from "../design/contrast";
import { setTextSize } from "../design/textSize";
import { color, contrastRules, fontSize, type ColorToken } from "../design/tokens";
import type { ExtraRoute } from "../app/App";
import { Button, Card, Checkbox, Chip, Notice, SkeletonScreen, TextField } from "../ui";
import "./gallery.css";

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const cssVar = (t: ColorToken) => `var(--color-${kebab(t)})`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card title={title} className="parts-section">
      {children}
    </Card>
  );
}

function ColorTable() {
  const worst = (t: ColorToken) => Math.min(...contrastRules.surfaces.map((s) => contrastRatio(color[t], color[s])));
  return (
    <ul className="parts-swatches">
      {(Object.keys(color) as ColorToken[]).map((t) => (
        <li key={t} className="parts-swatch">
          <span className="parts-swatch-chip" style={{ background: cssVar(t) }} aria-hidden="true" />
          <span>
            <code>--color-{kebab(t)}</code>
            <br />
            <span className="parts-muted">
              {color[t]}
              {(contrastRules.textOn as readonly string[]).includes(t) && ` · 글자 최저 ${worst(t).toFixed(2)}`}
              {(contrastRules.linesOn as readonly string[]).includes(t) && ` · 선 최저 ${worst(t).toFixed(2)}`}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PartsGallery() {
  const [large, setLarge] = useState(false);
  const [phone, setPhone] = useState(false);
  const [chips, setChips] = useState<Record<string, boolean>>({ 소화: true, 수면: false, 피로: false, "피부 · 알레르기": false });
  const [agree, setAgree] = useState(false);

  return (
    <div className="parts" data-testid="parts-frame" data-frame={phone ? "phone" : "full"}>
      <header className="parts-head">
        <h1>부품 모음</h1>
        <p className="parts-muted">디자인 토큰 · 기본 부품 (시연 · 개발용, 전달 때 지움)</p>
        <div className="ui-row">
          <Checkbox
            label="글자 크게 보기 (1.2배)"
            checked={large}
            onChange={(e) => {
              setLarge(e.target.checked);
              setTextSize(e.target.checked ? "large" : "normal");
            }}
          />
          <Checkbox label="휴대폰 너비로 보기 (390px)" checked={phone} onChange={(e) => setPhone(e.target.checked)} />
        </div>
      </header>

      <div className="parts-grid">
        <Section title="단추">
          <div className="ui-stack">
            <Button block>다음</Button>
            <Button variant="secondary" block>
              나중에 할게요
            </Button>
            <div className="ui-row">
              <Button variant="quiet">이전</Button>
              <Button variant="quiet">추가 질문 모두 건너뛰기</Button>
            </div>
            <Button block disabled aria-label="다음 (꺼짐)">
              다음
            </Button>
          </div>
        </Section>

        <Section title="칩">
          <div className="ui-row">
            {Object.entries(chips).map(([k, on]) => (
              <Chip key={k} selected={on} onChange={(v) => setChips((c) => ({ ...c, [k]: v }))}>
                {k}
              </Chip>
            ))}
          </div>
        </Section>

        <Section title="입력 칸">
          <div className="ui-stack">
            <TextField label="휴대폰 번호" hint="- 없이 숫자만 넣어 주세요" inputMode="numeric" placeholder="01012345678" />
            <TextField label="생년월일" inputMode="numeric" defaultValue="1990" error="숫자 8자리를 넣어 주세요" />
          </div>
        </Section>

        <Section title="체크 칸">
          <Checkbox label="모두 동의" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <Checkbox label="[필수] 개인정보 수집 · 이용" description="상담 기록을 남기고 복약을 살피는 데 씁니다" />
          <Checkbox label="[선택] 이어서 받기 안내" description="다 드시기 3일 전에 알려 드려요" disabled />
        </Section>

        <Section title="카드">
          <Card title="오늘 복약" headingLevel={3} className="parts-inner-card">
            <p>아침 · 저녁 식후 한 포씩</p>
            <p className="parts-muted">14일 가운데 3일째</p>
          </Card>
        </Section>

        <Section title="알림 카드">
          <div className="ui-stack">
            <Notice tone="info" title="예약 신청을 받았어요">
              약국이 확인하면 알려 드려요.
            </Notice>
            <Notice tone="ok" title="예약이 확정됐어요">
              12월 16일 (수) 오후 2시
            </Notice>
            <Notice tone="warn" title="오늘은 점검할 날이에요" action={<Button variant="secondary">점검하기</Button>}>
              1분이면 끝나요.
            </Notice>
            <Notice tone="danger" title="약국에서 연락드릴게요">
              불편하다고 알려 주셔서 한약사가 먼저 전화드려요.
            </Notice>
          </div>
        </Section>

        <Section title="뼈대 화면">
          <SkeletonScreen />
        </Section>

        <Section title="글자 단계">
          <ul className="parts-type">
            {Object.entries(fontSize).map(([k, px]) => (
              <li key={k} style={{ fontSize: `var(--font-size-${k})` }}>
                {k} {px}px · 오늘 복약
              </li>
            ))}
          </ul>
        </Section>

        <Section title="색 표">
          <ColorTable />
        </Section>
      </div>
    </div>
  );
}

export const partsRoute: ExtraRoute = { path: "parts", element: <PartsGallery /> };
