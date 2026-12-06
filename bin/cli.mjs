#!/usr/bin/env node
// @ts-check
/** @typedef {{ skills?: string[], external?: { name: string, generate: string }[] }} Requires */
// 의존성: skills/<name>/requires.json = { "skills": ["내부 skill"], "external": [{ "name", "generate": "stdout이 SKILL.md가 되는 명령" }] }
// 사용: eatnows-plugins list | add <name...> [--agent claude,codex,antigravity,cursor,copilot] [--global]
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [cmd, ...rest] = process.argv.slice(2);
const flag = (n) => { const i = rest.indexOf(n); return i < 0 ? null : rest.splice(i, 2)[1]; };
const agentFlag = flag("--agent");
let agents = (agentFlag ?? "claude,codex,antigravity,cursor,copilot").split(",");
const g = rest.includes("--global") && rest.splice(rest.indexOf("--global"), 1);
const base = g ? homedir() : process.cwd();
const names = rest;

const ls = (d) => (existsSync(join(root, d)) ? readdirSync(join(root, d)) : []);
const skills = ls("skills");
const rules = ls("rules").filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));

// NOTE: 경로는 2026-12 기준 각 agent 공식 문서 기준. 바뀌면 이 표만 수정.
const SKILL_DIR = { claude: ".claude/skills", codex: ".agents/skills", antigravity: ".agents/skills", cursor: ".cursor/skills", copilot: ".github/skills" };
const bad = agents.filter((a) => !(a in SKILL_DIR));
if (bad.length) { console.error(`알 수 없는 agent: ${bad.join(", ")} (가능: ${Object.keys(SKILL_DIR).join(", ")})`); process.exit(1); }

// --agent 를 안 줬고 터미널이면 TUI 로 고른다 (↑↓ 이동 · space 토글 · a 전체 · enter 확인). 파이프·CI 에서는 전체.
function pick(list) {
  return new Promise((resolve) => {
    const on = new Set(list); let cur = 0, first = true;
    const draw = () => {
      if (!first) process.stdout.write(`\x1b[${list.length + 1}A`);
      first = false;
      process.stdout.write("\x1b[J설치할 agent 선택 (↑↓ 이동 · space 선택 · a 전체 · enter 확인)\n" +
        list.map((a, i) => `${i === cur ? ">" : " "} [${on.has(a) ? "x" : " "}] ${a}`).join("\n") + "\n");
    };
    const done = () => { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off("keypress", onKey); };
    const onKey = (_s, k) => {
      if (!k) return;
      if (k.ctrl && k.name === "c") { done(); process.exit(130); }
      else if (k.name === "up") cur = (cur + list.length - 1) % list.length;
      else if (k.name === "down") cur = (cur + 1) % list.length;
      else if (k.name === "space") on.has(list[cur]) ? on.delete(list[cur]) : on.add(list[cur]);
      else if (k.name === "a") list.forEach((a) => on.add(a));
      else if (k.name === "return" && on.size) { done(); return resolve(list.filter((a) => on.has(a))); }
      draw();
    };
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.on("keypress", onKey);
    draw();
  });
}
if (cmd === "add" && !agentFlag && process.stdin.isTTY && process.stdout.isTTY) agents = await pick(Object.keys(SKILL_DIR));

function writeRule(agent, name, desc, body) {
  const put = (p, s) => { mkdirSync(dirname(join(base, p)), { recursive: true }); writeFileSync(join(base, p), s); console.log("  →", p); };
  if (agent === "claude") put(`.claude/rules/${name}.md`, body);
  else if (agent === "antigravity") put(`.agents/rules/${name}.md`, body);
  else if (agent === "cursor") put(`.cursor/rules/${name}.mdc`, `---\ndescription: ${desc}\nalwaysApply: true\n---\n${body}`);
  else if (agent === "copilot") put(`.github/instructions/${name}.instructions.md`, `---\napplyTo: "**"\n---\n${body}`);
  else if (agent === "codex") { // AGENTS.md에 마커 블록으로 삽입 (재실행 시 교체)
    const p = join(base, "AGENTS.md"), a = `<!-- eatnows:${name} -->`, b = `<!-- /eatnows:${name} -->`;
    let t = existsSync(p) ? readFileSync(p, "utf8") : "";
    const blk = `${a}\n${body}${b}\n`;
    const re = new RegExp(`${a}[\\s\\S]*?${b}\\n?`);
    t = re.test(t) ? t.replace(re, blk) : t + (t && !t.endsWith("\n") ? "\n" : "") + blk;
    writeFileSync(p, t); console.log("  → AGENTS.md");
  }
}

if (cmd === "list") {
  console.log("skills:", skills.join(", ") || "-", "\nrules:", rules.join(", ") || "-");
} else if (cmd === "add" && names.length) {
  for (let i = 0; i < names.length; i++) { const n = names[i];
    if (skills.includes(n)) {
      /** @type {Requires} */
      const req = existsSync(join(root, "skills", n, "requires.json")) ? JSON.parse(readFileSync(join(root, "skills", n, "requires.json"), "utf8")) : {};
      for (const d of req.skills ?? []) if (!names.includes(d)) names.push(d); // 내부 의존성: 같이 설치
      for (const a of agents) {
        cpSync(join(root, "skills", n), join(base, SKILL_DIR[a], n), { recursive: true }); console.log("  →", join(SKILL_DIR[a], n));
        for (const x of req.external ?? []) { // 외부 의존성: 이미 있으면 건너뜀, 없으면 명령으로 생성
          const f = join(base, SKILL_DIR[a], x.name, "SKILL.md");
          if (existsSync(f)) continue;
          try { const out = execSync(x.generate, { encoding: "utf8" }); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, out); console.log("  → (의존성)", join(SKILL_DIR[a], x.name)); }
          catch { console.warn(`  ! ${x.name} 생성 실패 (\`${x.generate}\` 실행 불가). 직접 설치 필요`); }
        }
      }
    } else if (rules.includes(n)) {
      const m = readFileSync(join(root, "rules", n + ".md"), "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
      const desc = m?.[1].match(/description:\s*(.*)/)?.[1] ?? n;
      for (const a of agents) writeRule(a, n, desc, m ? m[2] : readFileSync(join(root, "rules", n + ".md"), "utf8"));
    } else { console.error(`없음: ${n} (list로 확인)`); process.exitCode = 1; }
  }
} else console.log("사용: eatnows-plugins list | add <name...> [--agent a,b] [--global]");
