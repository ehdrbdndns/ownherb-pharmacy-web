/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";

/** @fontsource CSS에서 옛 woff 대체 파일을 뺀다 — 지원 브라우저는 모두 woff2를 읽고, 빌드에 woff 조각 수백 개가 따라오지 않게 (#121) */
function woff2Only(): Plugin {
  return {
    name: "fontsource-woff2-only",
    enforce: "pre",
    transform(code, id) {
      if (!/@fontsource[\\/].*\.css(\?s6)?$/.test(id)) return null;
      return code.replace(/,\s*url\([^)]+\.woff\)\s*format\(['"]woff['"]\)/g, "");
    },
  };
}

/** `?s6`을 붙여 가져온 @fontsource CSS는 글꼴 이름만 '… S6'으로 바꾼다 — 6단계에만 굵은 파일을 싣고 1 · 2단계 글자는 그대로 두려고 (#138, src/app/stage6/fonts.ts) */
function stage6Fonts(): Plugin {
  return {
    name: "fontsource-stage6-name",
    enforce: "pre",
    transform(code, id) {
      if (!/@fontsource[\\/].*\.css\?s6$/.test(id)) return null;
      return code.replace(/font-family:\s*'([^']+)'/g, "font-family: '$1 S6'");
    },
  };
}

export default defineConfig({
  plugins: [woff2Only(), stage6Fonts(), react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
