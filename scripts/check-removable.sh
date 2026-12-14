#!/usr/bin/env bash
# 가짜 구현 · 시연 판을 빼도 빌드가 되는지 확인한다 (티켓 #106 · #119 수용 기준).
# 임시 폴더에 복사 → docs/remove-mock.md의 걷어 내기 단계를 그대로 한다:
#   src/mock · src/demo · src/test · *.test.* 지움 → app.css의 시연 판 CSS 지움 → boot.tsx를 '실제 API 자리' 대역으로 바꿈
# → 타입 검사 + 빌드 → 빌드 결과(JS · CSS)에 시연 판 · 가짜 구현 · 부품 모음 · 시안 흔적(문구 · 단추 · 클래스)이 없는지 확인.
# 원본은 건드리지 않는다. 실행: npm run check:removable
set -euo pipefail
cd "$(dirname "$0")/.."
TMP=$(mktemp -d "${TMPDIR:-/tmp}/pharmacy-web-removable.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
cp -R index.html package.json tsconfig.json vite.config.ts src "$TMP/"
ln -s "$PWD/node_modules" "$TMP/node_modules"
rm -rf "$TMP/src/mock" "$TMP/src/demo" "$TMP/src/test"
find "$TMP/src" -name '*.test.ts' -o -name '*.test.tsx' | xargs rm -f
# 시연 판 CSS (app.css의 demo-css:start ~ demo-css:end)
CSS="$TMP/src/styles/app.css"
if ! grep -q 'demo-css:start' "$CSS" || ! grep -q 'demo-css:end' "$CSS"; then echo "FAIL app.css에 demo-css:start / demo-css:end 표시가 없어요"; exit 1; fi
awk '/demo-css:start/{skip=1} !skip{print} /demo-css:end/{skip=0}' "$CSS" > "$CSS.new" && mv "$CSS.new" "$CSS"
cat > "$TMP/src/boot.tsx" <<'EOF'
import type { ReactNode } from "react";
import { systemClock, type Clock } from "./api/clock";
import type { PharmacyApi } from "./api/types";

export interface Boot { api: PharmacyApi; clock: Clock; overlay?: ReactNode; routes?: import("./app/App").ExtraRoute[] }

// 실제 API가 들어올 자리의 대역: 어떤 함수를 불러도 '아직 없음' 오류를 낸다.
const notYet: ProxyHandler<object> = { get: (_t, area) => new Proxy({}, { get: (_t2, fn) => () => Promise.reject(new Error(`실제 API 없음: ${String(area)}.${String(fn)}`)) }) };
export function boot(): Boot {
  return { api: new Proxy({}, notYet) as PharmacyApi, clock: systemClock };
}
EOF
# 시험 도구 타입 없이 검사
sed -i.bak 's/, "vitest\/globals", "@testing-library\/jest-dom\/vitest"//' "$TMP/tsconfig.json"
cd "$TMP"
npx tsc -p tsconfig.json --noEmit
npx vite build --logLevel warn
# 고객 화면에 남으면 안 되는 흔적: 가짜 구현 · 시연 판 · 부품 모음 · 시안의 이름 · 문구 · 단추 · 클래스
TRACES='createBrowserMock|다음 점검 날로|createMemoryMock|DemoPanel|demo-panel|demo-toggle|demo-body|data-demo|시연|부품 모음|날짜 넘기기|넘길 날수|보호자 동의함|답 넣기|방문 3시간 전으로|보류 풀기|PartsGallery|MockupGallery'
if grep -rqE "$TRACES" "$TMP/dist"; then
  echo "FAIL 빌드 결과에 가짜 구현 · 시연 판 흔적이 남음:"
  grep -rhoE "$TRACES" "$TMP/dist" | sort | uniq -c
  exit 1
fi
echo "PASS 가짜 구현 · 시연 판 없이 타입 검사 · 빌드 통과, 빌드 결과에 시연 흔적 없음"
