#!/usr/bin/env bash
# ego-browser e2e 실행기 (선례: consult-app/e2e/run-journey.sh).
# 앱이 안 떠 있으면 Vite 개발 서버를 띄우고, 끝나면 내린다.
# 실행: e2e/run-e2e.sh [이름 …]     예) e2e/run-e2e.sh skeleton   (이름 없으면 e2e/*.ego.js 전부)
#       APP=http://localhost:5180 · SHOTS=/tmp/pharmacy-web-e2e 로 바꿀 수 있음
# 성패: 각 스크립트의 마지막 "RESULT PASS|FAIL" 줄. 하나라도 FAIL이면 종료 코드 1.
set -euo pipefail
cd "$(dirname "$0")/.."
APP=${APP:-http://localhost:5180}
SHOTS=${SHOTS:-/tmp/pharmacy-web-e2e}
mkdir -p "$SHOTS"

SERVER_PID=""
if ! curl -sf -o /dev/null "$APP"; then
  echo "== 개발 서버 띄움 ($APP)"
  npx vite --port "${APP##*:}" --strictPort >"$SHOTS/vite.log" 2>&1 &
  SERVER_PID=$!
  trap '[ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null || true' EXIT
  for _ in $(seq 1 60); do curl -sf -o /dev/null "$APP" && break; sleep 0.5; done
  curl -sf -o /dev/null "$APP" || { echo "개발 서버가 뜨지 않아요 — $SHOTS/vite.log"; exit 1; }
fi

if [ $# -eq 0 ]; then set -- $(ls e2e/*.ego.js | xargs -n1 basename | sed 's/\.ego\.js$//'); fi
status=0
for name in "$@"; do
  echo "== $name"
  out=$({ echo "globalThis.E2E={app:\"$APP\",shots:\"$SHOTS\"}"; cat "e2e/$name.ego.js"; } | ego-browser nodejs 2>&1 || true)
  echo "$out"
  echo "$out" | grep -q '^RESULT PASS' || status=1
done
echo "== 스크린샷: $SHOTS"
exit $status
