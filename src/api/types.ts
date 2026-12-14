// API 묶음 — 화면이 부르는 유일한 이음매 (ADR 0002 · 설계서 #102 '구현 결정').
// 화면은 이 파일의 타입과 src/api/context.tsx의 useApi()만 쓴다. 가짜 구현(src/mock)을 직접 가져오지 않는다.
// 영역마다 인터페이스 하나. 다음 티켓이 자기 영역 인터페이스에 함수를 더한다.
// 실제 서버로 바꿀 때는 이 인터페이스를 구현한 객체를 src/boot.tsx에서 끼우면 된다.

/** 1단계 예약: 빈 시간 조회 · 신청 · 바꾸기 · 취소 · 내 예약 (예약 티켓이 채운다) */
export interface BookingApi {}

/** 2단계 앱 연결: 인증번호 요청 · 확인 · 앱 동의 저장 · 바꾸기 (연결 티켓이 채운다) */
export interface LinkApi {}

/** 2단계 상담 전 체크: 이어서 하기 저장 · 보내기 · 보호자 동의 요청 · 상태 (체크 티켓이 채운다) */
export interface CheckApi {}

/** 6단계 복약 중: 복약 문서 조회 · 점검 답 · 지금 컨디션 · 질문 · 답 읽음 · 이어서 받기 광고 동의 (복약 중 티켓이 채운다) */
export interface CourseApi {}

/** 화면 안 알림 카드 하나 */
export interface NoticeCard {
  id: string;
  /** 카드 제목 (화면에 그대로 보인다) */
  title: string;
  body?: string;
  /** 만든 때 ISO 문자열 */
  createdAt: string;
}

/** 알림: 화면 안 알림 카드 목록 */
export interface NoticesApi {
  list(): Promise<NoticeCard[]>;
}

export interface PharmacyApi {
  booking: BookingApi;
  link: LinkApi;
  check: CheckApi;
  course: CourseApi;
  notices: NoticesApi;
}
