# 오너브 파마시 예약 시스템 — 고객 웹

고객이 카카오 알림톡 링크로 들어와 상담 전 문진을 하고, 한약을 받은 뒤 경과를 알리는 반응형 웹입니다.
예약은 네이버 예약에서만 받고, 이 웹은 그 예약을 읽기만 합니다.
API는 지금 가짜(브라우저 저장소)로 들어 있고, 실제 API로 바꿔 끼우면 됩니다.

## 진행 상황 (2026-12-21)

| 순서 | 단계 | 하는 일 | 상태 |
|---|---|---|---|
| 1 | 알림톡 링크 | 예약 확정 알림톡의 링크 `/r/예약코드`로 들어옴 | 완료 |
| 2 | 본인 인증 | 링크의 예약과 이름 · 휴대폰 번호가 맞으면 연결 (인증번호 없음) · 앱 동의 | 완료 |
| 3 | 사전 문진 | 상담 전 체크 · 아이는 보호자 동의 · 이어서 하기 · 보내기 | 완료 |
| 4 | 경과 보고 (6단계) | 복약 중 홈 · 점검 · 지금 컨디션 · 한약사에게 묻기 · 경과 리포트 | 화면은 있음, 손보는 중 |

## API 명세서

화면은 API 묶음 하나(`src/api`)만 부릅니다. 실제 API는 `src/boot.tsx` 한 곳에서 바꿔 끼웁니다.

| 단계 | 묶음 | 함수 |
|---|---|---|
| 공통 | `booking` | `mine` 내 예약 읽기 · `changeTarget` 상담 받을 사람 바꾸기 |
| 알림톡 링크 · 본인 인증 | `link` | `status` · `openLink` 링크 열기 · `connect` 이름 · 번호로 연결 · `consent` / `saveConsent` 앱 동의 · `updateOptional` 선택 동의 바꾸기 |
| 사전 문진 | `check` | `status` · `draft` / `saveDraft` 이어서 하기 · `submit` 보내기 · `sendPartial` 여기까지 보내기 · `restartCheck` · 보호자 동의 `guardian` / `requestGuardian` / `resendGuardian` / `agreeGuardianHere` |
| 경과 보고 (6단계) | `course` | `current` 복약 문서 · `checkIns` / `submitCheckIn` 점검 · `submitCondition` 지금 컨디션 · `ask` / `questions` / `markAnswerRead` 한약사에게 묻기 · `alerts` 경보 · `report` 경과 리포트 · `hold` 조제 보류 · `continueMarketing` / `setContinueMarketing` |

자세한 내용:
- [docs/api-bundle.md](docs/api-bundle.md) — 함수마다 입력 · 출력 · 오류 코드 · 서버가 맡을 일 · 아직 정하지 않은 것
- [docs/api-types.md](docs/api-types.md) — 주고받는 데이터 모양 전부
- [docs/remove-mock.md](docs/remove-mock.md) — 가짜 API · 시연 페이지를 걷어 내고 실제 API를 끼우는 순서

## 실행

```bash
npm ci
npm run dev      # http://localhost:5180
npm test
```

다른 탭에서 `/demo`를 열면 상담실이 할 일(예약 들어옴 · 수령 완료 · 답 넣기 · 날짜 넘기기)을 대신 누를 수 있습니다. 자세한 방법은 [docs/run-and-test.md](docs/run-and-test.md).
