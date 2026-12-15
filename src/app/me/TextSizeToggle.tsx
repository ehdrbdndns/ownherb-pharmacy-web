// 글자 크게 보기 켜기 · 끄기 (1.2배, 저장됨). 내 정보에 있고, 복약 중 홈에도 그대로 놓을 수 있다.
import { useState } from "react";
import { Checkbox } from "../../ui";
import { loadTextSize, saveTextSize } from "./textSizePref";

export function TextSizeToggle() {
  const [large, setLarge] = useState(() => loadTextSize() === "large");
  return (
    <Checkbox
      label="글자 크게 보기"
      description="화면의 글자를 1.2배로 키워요. 이 휴대폰에 저장돼요."
      checked={large}
      onChange={(e) => {
        setLarge(e.target.checked);
        saveTextSize(e.target.checked ? "large" : "normal");
      }}
    />
  );
}
