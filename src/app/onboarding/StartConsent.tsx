// 앱 시작 동의 설정 — 원문 최종 모양 (#135): ap73 동의 화면 + 다듬기 g5a(:46807-46830) · ag77(:28001-28010).
//   전체 동의 (선택 포함) · 필수 항목만 모두 동의 → 필수 셋(이름 옆 <자세히 보기>, 체크 칸은 오른쪽) → '선택 동의 5가지 n / 5 켬 ›' 한 줄(누르면 서랍).
//   <자세히 보기>는 법정 고지 칸(원문 ag77 sheet: 닫기 · 확인하고 동의 / 동의). 선택 서랍은 원문 g5d: 제목 '선택 동의 5가지' · 안내 한 줄 · 스위치 · [확인].
import { useId, useState, type ReactNode } from "react";
import type { AppConsentInput } from "../../api/types";
import { APP_CONS, APP_OPT, APP_REQ, isReqOnly, reqItems, toggleReqOnly, type AppConsItem } from "../../rules/check/consent";
import { Button, Sheet, Switch } from "../../ui";
import { ConsentDetailTable } from "../check/screens";

type Req = keyof AppConsentInput["req"];
type Opt = keyof AppConsentInput["opt"];

/** 체크 칸 줄 — 글 왼쪽 · 칸 오른쪽 (원문 a03). 줄 전체가 누르는 곳, <자세히 보기>는 그 위 따로 누르는 단추 */
function EndCheck({ label, more, checked, onChange }: { label: ReactNode; checked: boolean; onChange: () => void; more?: { name: string; open: () => void } }) {
  const id = useId();
  return (
    <div className="ui-check ui-check--line start-cons-row">
      <input id={id} type="checkbox" className="ui-check-input" checked={checked} onChange={onChange} />
      <span className="ui-check-box" aria-hidden="true" />
      <span className="ui-check-text start-cons-text">
        <label htmlFor={id} className="ui-check-label">
          {label}
        </label>
        {more && (
          <button type="button" className="start-cons-more" aria-label={`${more.name} 자세히 보기`} onClick={more.open}>
            &lt;자세히 보기&gt;
          </button>
        )}
      </span>
    </div>
  );
}

const tag = (req: boolean) => <span className={req ? "start-cons-tag start-cons-tag--req" : "start-cons-tag"}>{req ? "필수" : "선택"}</span>;

export function StartConsent({ value, onChange }: { value: AppConsentInput; onChange: (v: AppConsentInput) => void }) {
  const [view, setView] = useState<AppConsItem | null>(null);
  const [optOpen, setOptOpen] = useState(false);
  const reqKeys = reqItems(false).map((c) => c.k as Req);
  const optOn = APP_OPT.filter((k) => value.opt[k]).length;
  const allOn = reqKeys.every((k) => value.req[k]) && optOn === APP_OPT.length;
  const setAll = (on: boolean) =>
    onChange({
      req: Object.fromEntries(APP_REQ.map((k) => [k, on])) as AppConsentInput["req"],
      opt: Object.fromEntries(APP_OPT.map((k) => [k, on])) as AppConsentInput["opt"],
    });
  const isOn = (c: AppConsItem) => (c.req ? value.req[c.k as Req] : value.opt[c.k as Opt]);
  const set = (c: AppConsItem, on: boolean) => onChange(c.req ? { ...value, req: { ...value.req, [c.k]: on } } : { ...value, opt: { ...value.opt, [c.k]: on } });
  const opts = APP_CONS.filter((c) => !c.req);

  return (
    <div className="check-body start-cons">
      <div className="start-cons-all">
        <EndCheck label="전체 동의 (선택 포함)" checked={allOn} onChange={() => setAll(!allOn)} />
        <EndCheck label="필수 항목만 모두 동의" checked={isReqOnly(value, reqKeys)} onChange={() => onChange(toggleReqOnly(value, reqKeys))} />
      </div>
      {reqItems(false).map((c) => (
        <EndCheck
          key={c.k}
          label={
            <>
              {tag(true)} {c.t}
            </>
          }
          checked={!!isOn(c)}
          onChange={() => set(c, !isOn(c))}
          more={{ name: c.t, open: () => setView(c) }}
        />
      ))}
      <button type="button" className="start-cons-opt" onClick={() => setOptOpen(true)}>
        <b>선택 동의 {opts.length}가지</b>
        <span className="start-cons-opt-n">
          {optOn} / {opts.length} 켬
        </span>
        <span aria-hidden="true">›</span>
      </button>

      {optOpen && (
        <Sheet title={`선택 동의 ${opts.length}가지`} text="선택은 동의하지 않아도 앱과 상담을 그대로 쓸 수 있어요." onClose={() => setOptOpen(false)}>
          <ul className="start-cons-sw">
            {opts.map((c) => (
              <li key={c.k}>
                <span className="start-cons-text">
                  <span id={`start-cons-${c.k}`}>
                    {tag(false)} {c.t}
                  </span>
                  <button type="button" className="start-cons-more" aria-label={`${c.t} 자세히 보기`} onClick={() => setView(c)}>
                    &lt;자세히 보기&gt;
                  </button>
                </span>
                <Switch checked={!!isOn(c)} aria-label={c.t} onChange={(on) => set(c, on)} />
              </li>
            ))}
          </ul>
          <Button block autoFocus onClick={() => setOptOpen(false)}>
            확인
          </Button>
        </Sheet>
      )}
      {view && (
        <Sheet title={view.t} onClose={() => setView(null)}>
          <p className="start-cons-sheet-tag">{tag(view.req)}</p>
          <ConsentDetailTable item={view} />
          {!view.req && <p className="check-note">선택 항목이라 동의하지 않아도 앱과 상담을 그대로 쓸 수 있어요.</p>}
          <div className="ui-sheet-row">
            <Button variant="secondary" onClick={() => setView(null)}>
              닫기
            </Button>
            <Button
              autoFocus
              onClick={() => {
                set(view, true);
                setView(null);
              }}
            >
              {view.req ? "확인하고 동의" : "동의"}
            </Button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
