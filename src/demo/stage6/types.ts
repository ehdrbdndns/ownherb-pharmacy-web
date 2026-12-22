// 6단계 모음에 화면을 올리는 모양 (티켓 #138). 화면마다 screens/<화면>.tsx 하나를 default로 내보내면 Gallery.tsx가 알아서 찾는다 — 다른 파일은 고칠 일이 없다.
import type { ReactNode } from "react";

export interface GalleryState {
  /** 주소에 쓰는 이름. 원문을 잰 상태 이름(stage6-notes/shots/<이름>.png)과 같게 — 모양 견주기(#144)가 이 이름으로 짝을 짓는다 */
  id: string;
  /** 무엇이 보이나 */
  name: string;
  /** S6Frame부터 시작하는 화면 하나 */
  element: ReactNode;
  /** 휴대폰 틀 없이 창 전체로 (PC 틀). 모음에는 링크만 나온다 */
  wide?: boolean;
}
export interface GalleryScreen {
  title: string;
  states: GalleryState[];
}
