#!/usr/bin/env python3
"""원문 HTML에서 브랜드 그림을 바이트 그대로 뽑는다 (새로 그리지 않는다).

  python3 scripts/original-images.py <원문.html> [--write]

--write가 없으면 지금 파일과 같은지만 본다. 원문은 이 저장소에 올리지 않으므로 경로를 받는다.
같은 값인지는 src/app/brand/brand.test.ts의 sha256이 늘 지킨다.
"""
import base64
import hashlib
import re
import sys
import urllib.parse
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "src" / "app" / "brand"
# 원문 스크립트 x99-fix39-navy의 이름 → 우리 파일
NAMES = {"LW": "logo-white.png", "CIRC": "rings.svg", "CIRCS": "rings-still.svg", "CARD": "card-rings.svg", "CARDS": "card-rings-still.svg", "WAVE": "wave.svg"}


def decode(uri: str) -> bytes:
    head, body = uri.split(",", 1)
    return base64.b64decode(body) if head.endswith(";base64") else urllib.parse.unquote_to_bytes(body)


def main() -> int:
    args = [a for a in sys.argv[1:] if a != "--write"]
    if len(args) != 1:
        print(__doc__)
        return 2
    html = Path(args[0]).read_text(encoding="utf-8")
    start = html.index('<script id="x99-fix39-navy">')
    layer = html[start : html.index("</script>", start)]
    found = {f: decode(re.search(rf"\b{n} = '(data:[^']+)'", layer).group(1)) for n, f in NAMES.items()}
    # 6단계 큰 단추 안의 물결은 이름 없이 CSS에 바로 들어 있다
    found["button-wave.svg"] = decode(re.search(r"\.h36-go\{background-image:url\(\\?[\"']?(data:[^)\"'\\]+)", layer).group(1))
    # 복용 시간 알림톡 그림 (F36 IMG9)
    found["kakao-dose-time.png"] = decode(re.search(r"const IMG9 = '(data:image/png;base64,[^']+)'", html).group(1))
    bad = 0
    for name, data in sorted(found.items()):
        path = OUT / name
        if "--write" in sys.argv:
            path.write_bytes(data)
        same = path.exists() and path.read_bytes() == data
        bad += not same
        print("같음" if same else "다름", hashlib.sha256(data).hexdigest(), len(data), name)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
