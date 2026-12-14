// 글자 크게 보기 저장. 화면을 보는 기기(글자가 작게 보이는 휴대폰)마다 다른 설정이라 브라우저 저장소(localStorage)에 둔다 — API 묶음 · 서버를 거치지 않는다.
// html 속성을 바꾸는 일은 design/textSize.ts가 한다. 앱이 열릴 때 applySavedTextSize()를 한 번 부른다(App.tsx).
import { setTextSize, type TextSize } from "../../design/textSize";

export const TEXT_SIZE_KEY = "pharmacy-web.textSize";

export function loadTextSize(storage: Storage = localStorage): TextSize {
  try {
    return storage.getItem(TEXT_SIZE_KEY) === "large" ? "large" : "normal";
  } catch {
    return "normal"; // 저장소를 못 쓰는 브라우저(사생활 보호 모드 등)는 보통 크기
  }
}

/** 저장하고 바로 화면에 적용 */
export function saveTextSize(size: TextSize, storage: Storage = localStorage): void {
  setTextSize(size);
  try {
    storage.setItem(TEXT_SIZE_KEY, size);
  } catch {
    /* 저장 못 해도 이번 화면에는 적용된다 */
  }
}

export function applySavedTextSize(): void {
  setTextSize(loadTextSize());
}
