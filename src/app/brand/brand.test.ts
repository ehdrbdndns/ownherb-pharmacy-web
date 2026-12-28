// 브랜드 그림은 원문 HTML에서 바이트 그대로 뽑은 파일이다 (scripts/original-images.py). 다시 그리거나 줄이지 않는다.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SHA: Record<string, string> = {
  "button-wave.svg": "8c0abbda4f990d55951e352f3a163788d3b8abe62fc1a04b65dc7eeceeb472b0",
  "card-rings-still.svg": "fef53fd684b1aac536d5a37792e7513c93c96b9b951f992864c1e25a3537399b",
  "card-rings.svg": "4764886c10e7f5d60054ce54ef6d77200744104b9dc59d46cdd9bbb28a349b55",
  "logo-white.png": "46aaf83928285e81e69ae2b22322db971cb131ab462610bc2e6af9b4534e614e",
  "kakao-dose-time.png": "5665a01762d0e8de300e7b3e254355b2d46622682f1203000c7488e4e7d806fb",
  "rings-still.svg": "ad3aee0223af09722303de0f0b926b2230f512403754951bf17dd27615100581",
  "rings.svg": "7b50d749ec6da8b47fd30de45349cf5d37da06ccbe731cec2b6a6a067d345cd1",
  "wave.svg": "0f1f13e30112ef9d2cbec58c80059ddfc82216db701ea31fa62d57cb480ca8bb",
};
const files = readdirSync(__dirname).filter((f) => /\.(png|svg)$/.test(f));

it("그림 파일은 목록과 같다", () => expect(files.sort()).toEqual(Object.keys(SHA).sort()));

it.each(files)("%s: 원문 그림과 바이트가 같다", (f) => {
  expect(createHash("sha256").update(readFileSync(join(__dirname, f))).digest("hex")).toBe(SHA[f]);
});

it.each(["rings.svg", "card-rings.svg"])("%s: 움직이고, 멈춘 그림에는 움직임이 없다", (f) => {
  expect(readFileSync(join(__dirname, f), "utf8")).toMatch(/<animate /);
  expect(readFileSync(join(__dirname, f.replace(".svg", "-still.svg")), "utf8")).not.toMatch(/<animate/);
});
