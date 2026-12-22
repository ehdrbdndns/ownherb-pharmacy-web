#!/usr/bin/env node
// API 묶음 문서 도구 — src/api/*.ts 타입에서 문서를 뽑고, 손으로 쓴 docs/api-bundle.md가 타입과 같은지 확인한다.
//   node scripts/api-docs.mjs            docs/api-types.md를 다시 만든다 (npm run docs:api)
//   node scripts/api-docs.mjs --check    docs/api-types.md가 최신인지 + docs/api-bundle.md가 타입과 맞는지 확인 (어긋나면 종료 코드 1)
//   node scripts/api-docs.mjs --json     { 영역: [함수 이름] } 을 찍는다 (시험이 가짜 구현의 실제 함수와 견준다)
// 타입 파일 모양(들여쓰기 2칸, 주석 /** */)에 기대는 단순 해석기다. TypeScript 컴파일러를 쓰지 않는다.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const API_DIR = join(ROOT, "src/api");
const TYPE_FILES = ["server.ts", "types.ts", "check.ts", "checkin.ts", "guardian.ts", "report.ts", "stage6.ts"];
const TYPES_DOC = join(ROOT, "docs/api-types.md");
const BUNDLE_DOC = join(ROOT, "docs/api-bundle.md");

const squash = (s) => s.replace(/\s+/g, " ").trim();

/** 괄호 ( [ { 의 깊이를 센다 (글자 안은 세지 않는다) */
function depthDelta(line) {
  let d = 0;
  let quote = null;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if ("([{".includes(ch)) d++;
    else if (")]}".includes(ch)) d--;
  }
  return d;
}

/** 'name(params): ret' 에서 괄호 짝을 맞춰 params · ret를 나눈다 */
function splitMethod(text) {
  const open = text.indexOf("(");
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    if (text[i] === ")" && --depth === 0) {
      const params = squash(text.slice(open + 1, i));
      const rest = squash(text.slice(i + 1)).replace(/^:\s*/, "").replace(/;$/, "");
      return { params, ret: rest };
    }
  }
  throw new Error(`함수 모양을 읽을 수 없어요: ${text}`);
}

function parseMember(text, doc) {
  const head = /^(\w+)(\?)?(\(|:)/.exec(text);
  if (!head) throw new Error(`멤버 모양을 읽을 수 없어요: ${text}`);
  const name = head[1];
  if (head[3] === "(") {
    const { params, ret } = splitMethod(text);
    const m = /^Promise<(.*)>$/.exec(ret);
    if (!m) throw new Error(`${name}: 반환형이 Promise가 아니에요 (${ret})`);
    return { kind: "method", name, params, ret: m[1], doc };
  }
  return { kind: "field", name, optional: !!head[2], type: squash(text.slice(head[0].length)).replace(/;$/, ""), doc };
}

/** 한 파일의 export interface · export type 을 읽는다 */
export function parseTypeFile(src) {
  const lines = src.split("\n");
  const out = [];
  let doc = "";
  const takeDoc = () => {
    const d = doc;
    doc = "";
    return d;
  };
  /** 주석 줄이면 doc에 담고 마지막 줄 번호를 돌려준다 */
  const readComment = (i, indent) => {
    const t = lines[i];
    if (!t.startsWith(indent + "/**")) return -1;
    let j = i;
    const buf = [t];
    while (!lines[j].includes("*/")) buf.push(lines[++j]);
    doc = squash(buf.join(" ").replace(/\/\*\*|\*\/|^\s*\*/g, " ").replace(/\s\*\s/g, " "));
    return j;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const c = readComment(i, "");
    if (c >= 0) {
      i = c;
      continue;
    }
    if (line.startsWith("//") || line.trim() === "") {
      if (line.trim() === "") doc = "";
      continue;
    }
    const itf = /^export interface (\w+)(?: extends ([\w, ]+))? \{$/.exec(line);
    if (itf) {
      const decl = { kind: "interface", name: itf[1], extends: itf[2] ?? "", doc: takeDoc(), members: [] };
      i++;
      let mdoc = "";
      while (lines[i] !== "}") {
        const l = lines[i];
        const cm = readComment(i, "  ");
        if (cm >= 0) {
          mdoc = doc;
          doc = "";
          i = cm + 1;
          continue;
        }
        if (l.trim() === "" || l.trim().startsWith("//")) {
          if (l.trim() === "") mdoc = "";
          i++;
          continue;
        }
        const buf = [l.trim()];
        let depth = depthDelta(l);
        while (!(depth === 0 && buf.at(-1).endsWith(";"))) {
          i++;
          buf.push(lines[i].trim());
          depth += depthDelta(lines[i]);
        }
        decl.members.push(parseMember(squash(buf.join(" ")), mdoc));
        mdoc = "";
        i++;
      }
      out.push(decl);
      continue;
    }
    const alias = /^export type (\w+) =(.*)$/.exec(line);
    if (alias) {
      const buf = [alias[2]];
      let depth = depthDelta(alias[2]);
      while (!(depth === 0 && buf.at(-1).trimEnd().endsWith(";"))) {
        i++;
        buf.push(lines[i]);
        depth += depthDelta(lines[i]);
      }
      out.push({ kind: "type", name: alias[1], doc: takeDoc(), type: squash(buf.join(" ")).replace(/;$/, "") });
      continue;
    }
    doc = "";
  }
  return out;
}

export function readDecls() {
  return TYPE_FILES.map((f) => ({ file: f, decls: parseTypeFile(readFileSync(join(API_DIR, f), "utf8")) }));
}

/** errors.ts의 ApiErrorCode 목록: [{ code, doc }] */
export function readErrorCodes() {
  const lines = readFileSync(join(API_DIR, "errors.ts"), "utf8").split("\n");
  const codes = [];
  let doc = "";
  let inside = false;
  for (const l of lines) {
    if (l.startsWith("export type ApiErrorCode")) inside = true;
    else if (inside) {
      const d = /^\s*\/\*\*\s*(.*?)\s*\*\/\s*$/.exec(l);
      const c = /^\s*\| "([\w-]+)"/.exec(l);
      if (d) doc = d[1];
      else if (c) {
        codes.push({ code: c[1], doc });
        doc = "";
      } else if (l.includes(";")) break;
    }
  }
  return codes;
}

/** { 영역: { itf: 인터페이스 이름, fns: [멤버] } } — 서버에 묻는 것(Server, src/api/server.ts)의 영역과 그 함수들.
 *  2단계까지는 server 셋, 6단계는 course (사용자 결정 2026-12-21 — 화면이 부르는 나머지는 휴대폰 안 src/client가 맡는다) */
export function apiAreas(files = readDecls()) {
  const all = files.flatMap((f) => f.decls);
  const byName = new Map(all.map((d) => [d.name, d]));
  const root = byName.get("Server");
  if (!root) throw new Error("Server를 못 찾았어요");
  return Object.fromEntries(
    root.members.map((m) => {
      const itf = byName.get(m.type);
      if (!itf || itf.kind !== "interface") throw new Error(`${m.name}: ${m.type} 인터페이스를 못 찾았어요`);
      return [m.name, { itf: itf.name, fns: itf.members.filter((x) => x.kind === "method") }];
    }),
  );
}

const cell = (s) => s.replace(/\|/g, "\\|");
const code = (s) => `\`${cell(s)}\``;
const text = (s) => cell(s) || "—";

/** docs/api-types.md 내용 */
export function generateTypesDoc(files = readDecls()) {
  const out = [
    "# 주고받는 데이터 모양 (자동 생성)",
    "",
    "> 이 파일은 `src/api/*.ts` 타입에서 `npm run docs:api`가 만든다. **손으로 고치지 않는다** — 타입을 고치고 다시 만든다.",
    "> 시험(`npm test`의 `src/apiDocs.test.ts`)이 이 파일이 최신인지 확인한다. 함수별 오류 · 서버 몫은 [api-bundle.md](api-bundle.md).",
    "> 날짜는 한국 날짜 글자 `YYYY-MM-DD`, 시각은 `HH:MM`(한국 시각) 또는 ISO 8601 글자. `Date` 객체를 넘기지 않는다.",
    "",
  ];
  for (const { file, decls } of files) {
    out.push(`## src/api/${file}`, "");
    for (const d of decls) {
      if (d.kind === "type") {
        out.push(`### \`${d.name}\``, "", ...(d.doc ? [d.doc, ""] : []), "```ts", `type ${d.name} = ${d.type};`, "```", "");
        continue;
      }
      out.push(`### \`${d.name}\`${d.extends ? ` (\`${d.extends}\` 포함)` : ""}`, "", ...(d.doc ? [d.doc, ""] : []));
      const fields = d.members.filter((m) => m.kind === "field");
      const fns = d.members.filter((m) => m.kind === "method");
      if (fields.length) {
        out.push("| 필드 | 타입 | 필수 | 설명 |", "|---|---|---|---|");
        for (const m of fields) out.push(`| \`${m.name}\` | ${code(m.type)} | ${m.optional ? "아니오" : "예"} | ${text(m.doc)} |`);
        out.push("");
      }
      if (fns.length) {
        out.push("| 함수 | 입력 | 출력 | 설명 |", "|---|---|---|---|");
        for (const m of fns) out.push(`| \`${m.name}\` | ${m.params ? code(m.params) : "없음"} | ${code(m.ret)} | ${text(m.doc)} |`);
        out.push("");
      }
    }
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

/** docs/api-bundle.md가 타입과 맞는지 확인한다. 어긋난 곳 목록(없으면 빈 배열) */
export function checkBundleDoc(md, files = readDecls()) {
  const errors = [];
  const areas = apiAreas(files);
  const codes = readErrorCodes();
  const codeNames = codes.map((c) => c.code);
  // 행 모음: | `영역.함수` | 입력 | 출력 | 오류 | 서버가 하는 일 |
  const rows = new Map();
  for (const line of md.split("\n")) {
    const m = /^\| `(\w+)\.(\w+)` \|/.exec(line);
    if (!m) continue;
    const key = `${m[1]}.${m[2]}`;
    if (rows.has(key)) errors.push(`${key}: 행이 두 번 있어요`);
    // 셀 나누기: 이스케이프한 \| 는 글자로 둔다
    const cells = line.replace(/\\\|/g, "\u0000").split("|").slice(1, -1).map((c) => c.replace(/\u0000/g, "|").trim());
    rows.set(key, cells);
  }
  const known = new Set();
  for (const [area, { fns }] of Object.entries(areas)) {
    for (const fn of fns) {
      const key = `${area}.${fn.name}`;
      known.add(key);
      const cells = rows.get(key);
      if (!cells) {
        errors.push(`${key}: api-bundle.md에 행이 없어요`);
        continue;
      }
      const [, input, output, errs] = cells;
      if (cells.length < 5) errors.push(`${key}: 칸이 5개(함수 · 입력 · 출력 · 오류 · 서버가 하는 일)가 아니에요`);
      if (fn.params ? !input.includes(`\`${fn.params}\``) : input !== "없음") errors.push(`${key}: 입력 칸이 타입과 달라요 — ${fn.params ? `\`${fn.params}\`` : "없음"}`);
      if (!output.includes(`\`${fn.ret}\``)) errors.push(`${key}: 출력 칸이 타입과 달라요 — \`${fn.ret}\``);
      for (const c of codeNames) {
        if (new RegExp(`(^|[^\\w-])${c}([^\\w-]|$)`).test(fn.doc) && !(errs ?? "").includes(`\`${c}\``)) errors.push(`${key}: 타입 주석에 있는 오류 \`${c}\`가 오류 칸에 없어요`);
      }
    }
  }
  for (const key of rows.keys()) if (!known.has(key)) errors.push(`${key}: 타입에 없는 함수가 문서에 있어요`);
  for (const c of codeNames) if (!md.includes(`| \`${c}\` |`)) errors.push(`오류 코드 \`${c}\`가 '오류 코드' 표에 없어요`);
  for (const area of Object.keys(areas)) if (!new RegExp(`^#{2,3} .*\`${area}\``, "m").test(md)) errors.push(`영역 \`${area}\` 제목(## … \`${area}\`)이 없어요`);
  return errors;
}

function main() {
  const arg = process.argv[2];
  if (arg === "--json") {
    const areas = apiAreas();
    console.log(JSON.stringify(Object.fromEntries(Object.entries(areas).map(([a, v]) => [a, v.fns.map((f) => f.name)]))));
    return;
  }
  const generated = generateTypesDoc();
  if (arg === "--check") {
    const errors = [];
    let current = "";
    try {
      current = readFileSync(TYPES_DOC, "utf8");
    } catch {
      /* 없으면 아래에서 알림 */
    }
    if (current !== generated) errors.push("docs/api-types.md가 타입과 달라요 — `npm run docs:api`로 다시 만들어 주세요");
    errors.push(...checkBundleDoc(readFileSync(BUNDLE_DOC, "utf8")));
    if (errors.length) {
      console.error(errors.map((e) => `- ${e}`).join("\n"));
      process.exit(1);
    }
    console.log("OK API 문서가 타입과 같아요");
    return;
  }
  writeFileSync(TYPES_DOC, generated);
  console.log("docs/api-types.md를 만들었어요");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
