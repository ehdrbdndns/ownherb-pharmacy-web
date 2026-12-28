# 가짜 구현 · 시연 페이지 걷어 내고 실제 API 끼우기

> 읽는 사람: 실제 API를 끼울 회사 개발자. 먼저 [api-bundle.md](api-bundle.md)(무엇을 구현할지)를 읽는다.
> 이 순서의 **걷어 낸 상태**는 `npm run check:removable`이 매번 같은 방법으로 만들어 타입 검사 · 빌드 · 흔적 검사를 통과하는지 보여 준다. 그 스크립트(`scripts/check-removable.sh`)가 아래 2~5단계의 예행연습이다.

## 무엇이 지워지고 무엇이 남나

| 지우는 것 | 뭐였나 | 고객 화면에 영향 |
|---|---|---|
| `src/mock/` | 가짜 구현(브라우저 저장소에 저장 · 다른 탭의 `storage` 이벤트 듣기) + 시연 동작 + 가짜 구현 시험 | 없음 (화면은 `useApi()`만 부른다) |
| `src/demo/` | 시연 페이지 `/demo`(`DemoPage` · `PickupDemo` · 탭 잇기 `sync.ts` · `demo.css`) · 부품 모음 `/parts` · 대표 화면 시안 `/mockups` · 6단계 모음 `/stage6` | 네 경로가 사라진다. 고객 화면 위에는 원래 아무것도 없다 |
| `src/test/` · `*.test.*` | 가짜 구현을 끼워 화면을 그리는 시험 도구와 시험 | 없음 (선택 B 참고) |
| `e2e/` (선택) | 시연 페이지 단추로 상황을 만드는 브라우저 시험 | 없음 |

**남는 것**: `src/api/`(API 묶음 타입 · 서버 API 타입 · 오류 · 시계) · `src/client/`(휴대폰 안 층 — 휴대폰 저장소 · 서버 API 부르기) · `src/app/`(화면) · `src/rules/` · `src/rules/course/`(규칙 — 화면이 질문 흐름 · 점검 일정에 쓴다. 서버도 같은 값을 내야 한다: [api-bundle.md §4](api-bundle.md)) · `src/ui/` · `src/design/` · `src/styles/` · `src/main.tsx` · `src/boot.tsx`.

화면 코드는 `src/mock` · `src/demo`를 가져오지 않는다(`src/structure.test.ts`가 지킨다). 끼우는 곳은 **`src/boot.tsx` 한 파일**뿐이다.

## 단계

### 0. 시작 전 상태 확인 (`pharmacy-web/`에서)

```bash
npm ci
npm test && npm run typecheck && npm run build && npm run check:removable
```

모두 종료 코드 0이어야 한다.

### 1. 실제 구현 만들기

**서버에 묻는 것(`Server`, `src/api/server.ts`)만 만든다** — 2단계까지 `server` 3개(`connect` · `submitCheck` · `changeTarget`) + 6단계 `course` 4개(`info` · `answer` · `ask` · `changeSettings`). 화면이 부르는 나머지(이어서 하기 · 앱 동의 · 보호자 동의 · 상태 읽기)는 휴대폰 안 층 `createClient`(`src/client`)가 맡으니 그대로 둔다 (사용자 결정 2026-12-21). 파일 이름 · 위치는 자유다(예: `src/api/http.ts`). 모양:

```ts
// src/api/http.ts — 예시. 주소 · 인증 방식 · 오류 모양은 회사 API에 맞게
import { ApiError, type ApiErrorCode } from "./errors";
import type { Server } from "./server";

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    // 서버 오류를 ApiError로 바꿔 던진다 (code는 api-bundle.md '오류 코드' 5개 중 하나 — src/api/errors.ts ApiErrorCode, message는 고객이 읽는 한국어)
    const e = (await res.json().catch(() => null)) as { code?: ApiErrorCode; message?: string } | null;
    if (e?.code && e.message) throw new ApiError(e.code, e.message);
    throw new Error(`요청 실패 ${res.status}`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export function createHttpServer(): Server {
  return {
    server: {
      connect: (input) => call("POST", "/connect", input),
      submitCheck: (input) => call("POST", "/check", input),
      changeTarget: (bookingId, target) => call("PATCH", `/booking/${bookingId}/target`, target),
    },
    course: {
      info: () => call("GET", "/course"),
      // … 나머지 함수. 빠뜨리면 타입 검사가 알려 준다
    },
  } as Server; // 완성하면 `as Server`를 지우면 빠진 함수를 컴파일러가 모두 알려 준다
}
```

- 함수마다 입력 · 출력 · 오류 · 서버가 할 일은 [api-bundle.md §3~4](api-bundle.md). 주고받는 모든 필드는 [api-types.md](api-types.md).
- **타입이 계약이다.** 구현이 `Server`와 어긋나면 `npm run typecheck`가 실패한다. 반환값의 모양(필드 이름 · 선택 필드)은 서버 응답이 타입과 같아야 한다 — 다르면 이 파일에서 바꿔 준다(화면은 건드리지 않는다).
- 시계는 `systemClock`(`src/api/clock.ts`)을 쓴다. 서버 시각과 어긋나도 화면은 표시에만 쓰고 판정은 서버가 한다.
- 서버가 바꾼 것(네이버 예약 들어옴 · 답 도착)을 바로 보이려면 `Clock`을 감싸 `subscribe` 리스너를 필요할 때 부르면 된다(주기 새로 고침 · 푸시). 안 해도 창으로 돌아오면 다시 불러온다.

### 2. `src/boot.tsx`를 실제 구현으로 바꾸기

파일 전체를 아래로 바꾼다.

```tsx
// 끼우는 곳 — 실제 API 구현 · 시계.
import { systemClock, type Clock } from "./api/clock";
import { createHttpServer } from "./api/http";
import type { PharmacyApi } from "./api/types";
import type { ExtraRoute } from "./app/App";
import { browserStore, createClient } from "./client";

export interface Boot { api: PharmacyApi; clock: Clock; routes?: ExtraRoute[] }

export function boot(): Boot {
  // 휴대폰 안 층(이어서 하기 · 앱 동의 · 보호자 동의는 이 휴대폰 저장소)이 서버 API를 부른다
  return { api: createClient(createHttpServer(), browserStore(), () => systemClock.now()), clock: systemClock };
}
```

`routes`(시연 페이지 · 부품 모음 · 시안)가 비면 `App`은 고객 화면 경로만 가진다. 시연 페이지의 탭 잇기(`followDemoReset` · `storage` 듣기)도 `boot.tsx`와 `src/mock`에만 있어 함께 사라진다.

### 3. 폴더 지우기

```bash
rm -rf src/mock src/demo src/test
find src -name '*.test.ts' -o -name '*.test.tsx' | xargs rm -f
```

### 4. (없음) 시연 CSS

시연 CSS는 `src/demo/` 안(`demo.css` · `gallery.css` · `mockups/mockups.css` · `stage6/stage6.css`)에만 있어 3단계에서 함께 지워진다. 화면 CSS(`src/styles` · `src/app`)에는 시연 클래스가 없다(`check:removable`이 확인한다).

### 5. 확인

```bash
npm run typecheck && npm run build
grep -rE '시연|createBrowserMock|DemoPage|demo-page|pharmacy-web-demo|부품 모음' dist && echo "흔적 있음" || echo "흔적 없음"
```

`dist`(JS · CSS)에 시연 페이지 문구 · 단추 · 클래스가 하나도 없어야 한다. `npm run check:removable`은 같은 검사를 지울 것을 직접 지운 **사본**에서 하므로 원본을 지우기 전에도 돌릴 수 있다(검사 목록은 `scripts/check-removable.sh`의 `TRACES`).

### 6. 정리 (선택)

- `e2e/`의 시험은 두 번째 탭의 시연 페이지(`/demo`) 단추(`data-testid="demo-*"`)로 상황을 만든다. 걷어 내면 돌지 않으니 지우거나, 실제(또는 시험용) 서버 위에서 상황을 만드는 방식으로 다시 쓴다. 쓸모 있는 것: `journey.ego.js`의 접근성 실측(`measure()` — 글자 14px 이상 · 누르는 곳 44px · 대비 4.5 · 가로 넘침).
- `scripts/check-removable.sh` · `package.json`의 `check:removable` · `src/structure.test.ts`의 `mock`/`demo` 규칙은 걷어 낸 뒤 필요 없다(지워도 되고 두어도 해롭지 않다. 스크립트는 지울 폴더가 없으면 `FAIL`이 나오니 지우는 편이 낫다).
- `src/app/App.tsx`의 `routes` 속성은 비어 있으면 동작하지 않는다. 남겨도 되고 지워도 된다(지우면 `boot.tsx`의 `Boot`에서도 뺀다).
- `docs/api-bundle.md`의 표는 시험(`src/apiDocs.test.ts`)이 타입과 같은지 계속 확인한다 — 이 시험은 가짜 구현을 쓰지 않아 걷어 낸 뒤에도 남는다.

## 선택 A · B

| | 하는 일 | 얻는 것 | 잃는 것 |
|---|---|---|---|
| **A. 전부 지움** (기본, `check:removable`이 보증하는 상태) | 3단계 그대로 | 코드가 가장 작다 | 화면 시험도 함께 사라진다 |
| **B. 가짜 구현을 시험 전용으로 남김** | `src/demo`만 지우고 `src/mock` · `src/test` · 화면 시험은 둔다(3단계에서 `src/mock` · `src/test` · 시험 파일은 지우지 않는다). `boot.tsx`가 가져오지 않으면 가짜 구현은 빌드에 들어가지 않는다 | 화면 시험(`npm test`)이 계속 돈다 | `src/test/renderApp.tsx`가 `src/demo`를 가져오므로(옆에 그리는 시연 조작 묶음 `DemoActions` · `/demo` · 부품 모음 · 시안) 그 연결을 빼야 하고, 시연 단추를 누르는 시험(예: `src/app/stage6/CourseTabs.test.tsx`)은 `mock.demo.함수()`를 직접 부르도록 고쳐야 한다. `src/demo`를 쓰는 시험(`DemoPage.test.tsx` 등)은 지운다. `npm run check:removable`은 A 상태만 검사하므로 B는 5단계 `dist` 검사로 확인한다 |

## 문제가 생기면

| 증상 | 까닭 | 해결 |
|---|---|---|
| 지운 뒤 `tsc`가 `Cannot find module './mock'` | `boot.tsx` 말고 `mock` · `demo`를 가져온 파일이 있다 | `grep -rn "from \"[./]*/\?\(mock\|demo\)" src` — 원래는 없어야 한다(`structure.test.ts`) |
| `dist`에 `시연`이 남음 | 화면 글에 새로 `시연`을 쓴 곳이 있다 | 그 글을 고친다 |
| 화면이 계속 '불러오는 중' | 구현이 `Promise`를 끝내지 않는다 | 모든 함수가 `resolve` 또는 `ApiError`를 던져야 한다 |
| 오류 글이 '잠시 문제가 생겼어요' | `ApiError`가 아닌 오류를 던졌다 | 서버 오류를 `ApiError(code, message)`로 바꿔 던진다 |
