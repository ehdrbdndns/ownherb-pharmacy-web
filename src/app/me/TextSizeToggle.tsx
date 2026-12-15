// 글자 크게 보기 켜기 · 끄기 (1.2배, 저장됨). 내 정보에 있고, 탭 없는 온보딩 틀 위쪽에도 compact로 놓는다(Frame.tsx).
import { useState } from "react";
import { Checkbox } from "../../ui";
import { loadTextSize, saveTextSize } from "./textSizePref";

export function TextSizeToggle({ compact = false, className }: { compact?: boolean; className?: string } = {}) {
  const [large, setLarge] = useState(() => loadTextSize() === "large");
  return (
    <Checkbox
      label="글자 크게 보기"
      description={compact ? undefined : "화면의 글자를 1.2배로 키워요. 이 휴대폰에 저장돼요."}
      className={className}
      checked={large}
      onChange={(e) => {
        setLarge(e.target.checked);
        saveTextSize(e.target.checked ? "large" : "normal");
      }}
    />
  );
}
