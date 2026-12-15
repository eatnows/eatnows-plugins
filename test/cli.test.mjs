// node --test  (프레임워크 없음). 가짜 `claude` 를 PATH 에 두고 CLI 를 서브프로세스로 돌린다. 실제 ~/.claude 는 건드리지 않는다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(root, "bin/cli.mjs");

// 가짜 claude: 받은 인자를 로그에 적고, FAIL_ON 이 인자에 들어 있으면 실패한다.
function sandbox({ claude = true } = {}) {
  const d = mkdtempSync(join(tmpdir(), "eatnows-cli-"));
  const bin = join(d, "bin"), cwd = join(d, "proj"), home = join(d, "home"), log = join(d, "claude.log");
  for (const p of [bin, cwd, home]) mkdirSync(p);
  if (claude) {
    writeFileSync(join(bin, "claude"), `#!/bin/sh\n[ "$1" = "--version" ] && exit 0\necho "$@" >> "${log}"\ncase "$*" in *"$FAIL_ON"*) [ -n "$FAIL_ON" ] && exit 1;; esac\nexit 0\n`);
    chmodSync(join(bin, "claude"), 0o755);
  }
  const run = (args, env = {}) => spawnSync(process.execPath, [cli, ...args], {
    cwd, encoding: "utf8", stdin: "ignore", env: { PATH: `${bin}:/usr/bin:/bin`, HOME: home, ...env },
  });
  const calls = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : []);
  return { cwd, home, run, calls, has: (p) => existsSync(join(cwd, p)) };
}

test("dry-run: claude 는 claude plugin 명령을 그대로 출력하고 아무것도 안 한다", () => {
  const s = sandbox();
  const r = s.run(["add", "worklog", "--agent", "claude", "--dry-run"]);
  assert.equal(r.status, 0);
  for (const c of ["claude plugin marketplace add eatnows/eatnows-plugins", "claude plugin marketplace update eatnows-plugins", "claude plugin install worklog@eatnows-plugins -s project"])
    assert.ok(r.stdout.includes(`$ ${c}\n`), c);
  assert.deepEqual(s.calls(), []);
  assert.deepEqual(readdirSync(s.cwd), []);
});

test("--global 이면 -s user, --marketplace 는 소스로 넘어간다", () => {
  const r = sandbox().run(["add", "worklog", "--agent", "claude", "--dry-run", "--global", "--marketplace", "/some/path"]);
  assert.ok(r.stdout.includes("$ claude plugin marketplace add /some/path\n"));
  assert.ok(r.stdout.includes("install worklog@eatnows-plugins -s user\n"));
});

test("--yes: 명령을 실행하고 claude 는 폴더를 복사하지 않는다", () => {
  const s = sandbox();
  const r = s.run(["add", "worklog", "--agent", "claude", "--yes"]);
  assert.equal(r.status, 0);
  assert.deepEqual(s.calls(), ["plugin marketplace add eatnows/eatnows-plugins", "plugin marketplace update eatnows-plugins", "plugin install worklog@eatnows-plugins -s project"]);
  assert.ok(!s.has(".claude/skills/worklog"));
});

test("확인할 수 없으면(비대화형, --yes 없음) 실행하지 않고 폴더 복사로 폴백", () => {
  const s = sandbox();
  const r = s.run(["add", "worklog", "--agent", "claude"]);
  assert.deepEqual(s.calls(), []);
  assert.match(r.stdout, /폴더 복사로 폴백/);
  assert.ok(s.has(".claude/skills/worklog/SKILL.md"));
});

test("claude 바이너리가 없으면 폴더 복사로 폴백", () => {
  const s = sandbox({ claude: false });
  const r = s.run(["add", "worklog", "--agent", "claude", "--yes"]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /claude 명령을 찾을 수 없음/);
  assert.ok(s.has(".claude/skills/worklog/SKILL.md"));
});

test("install 이 실패한 skill 만 복사로 폴백", () => {
  const s = sandbox();
  s.run(["add", "worklog", "architecture-map", "--agent", "claude", "--yes"], { FAIL_ON: "architecture-map@" });
  assert.ok(!s.has(".claude/skills/worklog"));
  assert.ok(s.has(".claude/skills/architecture-map/SKILL.md"));
});

test("--format copy 는 claude plugin 을 부르지 않는다", () => {
  const s = sandbox();
  s.run(["add", "worklog", "--agent", "claude", "--format", "copy", "--yes"]);
  assert.deepEqual(s.calls(), []);
  assert.ok(s.has(".claude/skills/worklog/SKILL.md"));
});

test("claude 외 agent 는 기존처럼 복사 (plugin 명령 없음)", () => {
  const s = sandbox();
  const r = s.run(["add", "worklog", "--agent", "codex,cursor,copilot,antigravity", "--yes"]);
  assert.deepEqual(s.calls(), []);
  assert.doesNotMatch(r.stdout, /claude plugin/);
  for (const p of [".agents/skills/worklog", ".cursor/skills/worklog", ".github/skills/worklog"]) assert.ok(s.has(`${p}/SKILL.md`), p);
});

test("기존 복사본은 알리기만 하고 --yes · --remove-old(비대화형)로도 지우지 않는다", () => {
  const s = sandbox();
  mkdirSync(join(s.cwd, ".claude/skills/worklog"), { recursive: true });
  writeFileSync(join(s.cwd, ".claude/skills/worklog/SKILL.md"), "old");
  const r1 = s.run(["add", "worklog", "--agent", "claude", "--yes"]);
  assert.match(r1.stdout, /기존 폴더 복사본[\s\S]*\.claude\/skills\/worklog/);
  s.run(["add", "worklog", "--agent", "claude", "--yes", "--remove-old"]);
  assert.ok(s.has(".claude/skills/worklog/SKILL.md"));
});

test("알 수 없는 --format 은 오류", () => {
  const r = sandbox().run(["add", "worklog", "--format", "zip"]);
  assert.equal(r.status, 1);
});

test(".claude-plugin/marketplace.json 이 skills/ 와 일치한다", () => {
  const m = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
  const dirs = readdirSync(join(root, "skills")).sort();
  assert.deepEqual(m.plugins.map((p) => p.name).sort(), dirs);
  for (const p of m.plugins) assert.equal(p.source, `./skills/${p.name}`);
  assert.ok(m.plugins.every((p) => !("version" in p)), "version 은 적지 않는다(커밋 SHA 로 갱신)");
});
