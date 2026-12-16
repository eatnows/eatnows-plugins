#!/usr/bin/env node
// @ts-check
/** @typedef {{ skills?: string[], external?: { name: string, generate: string }[] }} Requires */
// 의존성: skills/<name>/requires.json = { "skills": ["내부 skill"], "external": [{ "name", "generate": "stdout이 SKILL.md가 되는 명령" }] }
// 사용: eatnows-plugins list | add <name...> [--agent claude,codex,antigravity,cursor,copilot] [--global]
//        [--format plugin|copy] [--dry-run] [--yes] [--remove-old] [--marketplace <source>]
import { execSync, spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [cmd, ...rest] = process.argv.slice(2);
const flag = (n) => {
  const i = rest.indexOf(n); if (i < 0) return null;
  const v = rest[i + 1]; // 값이 없거나 다른 플래그면 삼키지 않고 멈춘다(예: --marketplace --dry-run)
  if (v === undefined || v.startsWith("-")) { console.error(`${n} 에는 값이 필요하다`); process.exit(1); }
  return rest.splice(i, 2)[1];
};
const agentFlag = flag("--agent");
let agents = (agentFlag ?? "claude,codex,antigravity,cursor,copilot").split(",");
const g = rest.includes("--global") && rest.splice(rest.indexOf("--global"), 1);
const base = g ? homedir() : process.cwd();
const bool = (...ns) => { let on = false; for (const n of ns) for (let i; (i = rest.indexOf(n)) >= 0; on = true) rest.splice(i, 1); return on; };
const FORMAT = flag("--format") ?? "plugin"; // plugin|copy. 설치 방식이 따로 있는 agent(STRATEGY)에만 의미 있다
const MARKET = flag("--marketplace") ?? "eatnows/eatnows-plugins"; // claude plugin marketplace add 에 넘길 소스(GitHub owner/repo · URL · 경로)
const MARKET_NAME = "elp", PLUGIN = "elp"; // .claude-plugin/marketplace.json 의 name 과 플러그인 name
const DRY = bool("--dry-run"), YES = bool("--yes", "-y"), REMOVE_OLD = bool("--remove-old");
const names = rest;

const ls = (d) => (existsSync(join(root, d)) ? readdirSync(join(root, d)) : []);
const skills = ls("skills");
const rules = ls("rules").filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));

// NOTE: 경로는 2026-12 기준 각 agent 공식 문서 기준. 바뀌면 이 표만 수정.
const SKILL_DIR = { claude: ".claude/skills", codex: ".agents/skills", antigravity: ".agents/skills", cursor: ".cursor/skills", copilot: ".github/skills" };
// agent 별 skill 설치 전략. 없으면 폴더 복사. 다른 agent 가 자기 plugin 방식을 갖게 되면 여기에 넣는다.
const STRATEGY = { claude: "plugin" };
const usesPlugin = (a) => FORMAT === "plugin" && STRATEGY[a] === "plugin";
if (!["plugin", "copy"].includes(FORMAT)) { console.error(`알 수 없는 --format: ${FORMAT} (가능: plugin, copy)`); process.exit(1); }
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
  const put = (p, s) => { if (DRY) return console.log("  (dry-run) →", p); mkdirSync(dirname(join(base, p)), { recursive: true }); writeFileSync(join(base, p), s); console.log("  →", p); };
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
    if (DRY) return console.log("  (dry-run) → AGENTS.md");
    writeFileSync(p, t); console.log("  → AGENTS.md");
  }
}

// 테스트용: EATNOWS_ANSWERS="y,n" 이면 터미널처럼 보고 프롬프트 답을 차례로 꺼내 쓴다.
const canned = process.env.EATNOWS_ANSWERS?.trim() ? process.env.EATNOWS_ANSWERS.split(",") : undefined; // 빈 값이면 훅을 끈다
const isYes = (a) => /^y(es)?$/i.test(a.trim());
const ask = (q) => canned ? (console.log(q), Promise.resolve(isYes(canned.shift() ?? ""))) : new Promise((res) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); res(isYes(a)); }); });
const tty = () => canned || (process.stdin.isTTY && process.stdout.isTTY);
const declined = new Set(); // 확인에서 n 으로 건너뛴 skill. 의존성도 만들지 않는다

// Claude: `claude plugin ...` 명령으로 모든 skill 이 담긴 플러그인 하나를 설치한다. 돌려주는 값 = 복사하지 않아도 되는 skill 이름 집합.
// 명령은 보여 주고 확인받은 뒤에만 실행하고, claude 가 없거나 명령이 실패하면 빈 집합을 돌려줘 선택한 skill 만 폴더 복사로 폴백한다.
// (~/.claude/plugins/* · settings.json 은 claude 가 쓴다. 이 CLI 는 직접 쓰지 않는다.)
async function installPlugins(list) {
  const scope = g ? "user" : "project";
  const cmds = [["marketplace", "add", MARKET, ...(g ? [] : ["--scope", "project"])], ["marketplace", "update", MARKET_NAME], ["install", `${PLUGIN}@${MARKET_NAME}`, "-s", scope]];
  console.log(`claude: 플러그인으로 설치 (범위 ${scope}). 실행할 명령:`);
  for (const c of cmds) console.log("  $ claude plugin", c.join(" "));
  console.log(`  ※ 플러그인 ${PLUGIN} 는 고른 skill 과 상관없이 전부 설치한다: ${skills.join(", ")}`);
  console.log(`  ※ 호출명에 플러그인 이름이 붙는다: ${skills.map((n) => `/${PLUGIN}:${n}`).join(" ")}. 같은 skill 이 .claude/skills 에 복사본으로도 있으면 둘 다 로드돼 트리거가 겹칠 수 있다.`);
  if (MARKET !== "eatnows/eatnows-plugins") console.log(`  ! 같은 이름(${MARKET_NAME})의 마켓플레이스가 이미 다른 소스로 있으면 claude 가 소스를 ${MARKET} 로 바꾼다(이미 설치한 플러그인도 그 소스에서 갱신). 되돌리려면 이전 소스로 다시 add.`);
  const missing = spawnSync("claude", ["--version"], { stdio: "ignore" }).error;
  if (missing) { console.log("  ! claude 명령을 찾을 수 없음 → 폴더 복사로 폴백"); return new Set(); }
  if (DRY) return new Set(list);
  if (!YES) {
    if (!tty()) { console.log("  ! 비대화형이라 확인할 수 없음(--yes 로 허용) → 폴더 복사로 폴백"); return new Set(); }
    if (!(await ask("위 명령을 실행할까요? [y/N] "))) { console.log("  건너뜀 (복사로 설치하려면 --format copy)"); list.forEach((n) => declined.add(n)); return new Set(); }
  }
  const run = (c) => spawnSync("claude", ["plugin", ...c], { stdio: "inherit" }).status === 0;
  if (!run(cmds[0])) { console.log("  ! 마켓플레이스 등록 실패 → 폴더 복사로 폴백"); return new Set(); }
  if (!run(cmds[1])) console.log("  ! 마켓플레이스 갱신 실패(계속 진행)");
  if (!run(cmds[2])) { console.log("  ! 플러그인 설치 실패 → 폴더 복사로 폴백"); return new Set(); }
  await oldCopies(list);
  return new Set(list);
}

// 플러그인에 담긴 skill 과 같은 이름의 폴더 복사본을 알린다. 삭제 대상은 고른 skill 뿐이고, 지우려면 --remove-old 와 별도 확인(--yes 로도 자동 수락하지 않음)이 모두 필요하다.
async function oldCopies(chosen) {
  const dirs = [join(base, ".claude/skills")]; // 설치 범위와 같은 폴더만 (--global → ~, 아니면 현재 폴더). 다른 범위의 복사본은 건드리지 않는다
  const found = chosen.flatMap((n) => dirs.map((d) => join(d, n))).filter((p) => existsSync(join(p, "SKILL.md")));
  const other = chosen.map((n) => join(g ? process.cwd() : homedir(), ".claude/skills", n)).filter((p) => base !== (g ? process.cwd() : homedir()) && existsSync(join(p, "SKILL.md")));
  if (other.length) console.log("참고: 다른 범위에도 같은 이름의 복사본이 있다(지우지 않음):\n" + other.map((p) => "  - " + p).join("\n"));
  const extra = skills.filter((n) => !chosen.includes(n)).flatMap((n) => dirs.map((d) => join(d, n))).filter((p) => existsSync(join(p, "SKILL.md")));
  if (extra.length) console.log("참고: 고르지 않았지만 플러그인에 담겨 겹치는 복사본(지우지 않음):\n" + extra.map((p) => "  - " + p).join("\n"));
  if (!found.length) return;
  console.log("기존 폴더 복사본 (이 CLI 가 설치했는지는 알 수 없고, 이름과 SKILL.md 로만 찾음):");
  for (const p of found) console.log("  -", p);
  if (!REMOVE_OLD) return console.log("  플러그인과 겹쳐 트리거가 중복될 수 있다. 지우려면 --remove-old 를 붙여 다시 실행하거나 직접 지운다.");
  if (!tty()) return console.log("  ! 비대화형이라 삭제 확인을 받을 수 없어 지우지 않음");
  if (await ask("위 폴더를 삭제할까요? [y/N] ")) for (const p of found) { try { rmSync(p, { recursive: true }); console.log("  삭제:", p); } catch (e) { console.log(`  ! 삭제 실패: ${p} (${e.code ?? e.message})`); } }
}

if (cmd === "list") {
  console.log("skills:", skills.join(", ") || "-", "\nrules:", rules.join(", ") || "-");
} else if (cmd === "add" && names.length) {
  /** @returns {Requires} */
  const reqOf = (n) => existsSync(join(root, "skills", n, "requires.json")) ? JSON.parse(readFileSync(join(root, "skills", n, "requires.json"), "utf8")) : {};
  for (let i = 0; i < names.length; i++) for (const d of skills.includes(names[i]) ? reqOf(names[i]).skills ?? [] : []) if (!names.includes(d)) names.push(d); // 내부 의존성: 같이 설치
  const viaPlugin = agents.some(usesPlugin) && names.some((n) => skills.includes(n)) ? await installPlugins(names.filter((n) => skills.includes(n))) : new Set();
  // 외부 의존성: 이미 있으면 건너뜀, 없으면 명령으로 생성 (플러그인 설치여도 agent 의 skill 폴더에 둔다)
  const addExternal = (/** @type {Requires} */ req, /** @type {string} */ a) => {
    for (const x of req.external ?? []) {
      const f = join(base, SKILL_DIR[a], x.name, "SKILL.md");
      if (existsSync(f)) continue;
      if (DRY) { console.log("  (dry-run) → (의존성)", join(SKILL_DIR[a], x.name), `← \`${x.generate}\``); continue; }
      try { const out = execSync(x.generate, { encoding: "utf8" }); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, out); console.log("  → (의존성)", join(SKILL_DIR[a], x.name)); }
      catch { console.warn(`  ! ${x.name} 생성 실패 (\`${x.generate}\` 실행 불가). 직접 설치 필요`); }
    }
  };
  // 플러그인은 고르지 않은 skill 도 설치하므로 그 외부 의존성도 만든다
  if (viaPlugin.size) for (const a of agents.filter(usesPlugin)) for (const n of skills) if (!names.includes(n)) addExternal(reqOf(n), a);
  for (const n of names) {
    if (skills.includes(n)) {
      const req = reqOf(n);
      for (const a of agents) {
        if (usesPlugin(a) && declined.has(n)) continue;
        if (!(usesPlugin(a) && viaPlugin.has(n))) {
          if (DRY) console.log("  (dry-run) →", join(SKILL_DIR[a], n));
          else { cpSync(join(root, "skills", n), join(base, SKILL_DIR[a], n), { recursive: true }); console.log("  →", join(SKILL_DIR[a], n)); }
        }
        addExternal(req, a);
      }
    } else if (rules.includes(n)) {
      const m = readFileSync(join(root, "rules", n + ".md"), "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
      const desc = m?.[1].match(/description:\s*(.*)/)?.[1] ?? n;
      for (const a of agents) writeRule(a, n, desc, m ? m[2] : readFileSync(join(root, "rules", n + ".md"), "utf8"));
    } else { console.error(`없음: ${n} (list로 확인)`); process.exitCode = 1; }
  }
} else console.log("사용: eatnows-plugins list | add <name...> [--agent a,b] [--global] [--format plugin|copy] [--dry-run] [--yes] [--remove-old] [--marketplace <source>]");
