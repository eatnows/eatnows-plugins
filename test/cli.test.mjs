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
  writeFileSync(join(bin, "herdr"), "#!/bin/sh\necho fake-herdr-skill\n");
  chmodSync(join(bin, "herdr"), 0o755);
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
  for (const c of ["claude plugin marketplace add eatnows/eatnows-plugins --scope project", "claude plugin marketplace update elp", "claude plugin install elp@elp -s project"])
    assert.ok(r.stdout.includes(`$ ${c}\n`), c);
  assert.deepEqual(s.calls(), []);
  assert.deepEqual(readdirSync(s.cwd), []);
});

test("--global 이면 -s user, --marketplace 는 소스로 넘어간다", () => {
  const r = sandbox().run(["add", "worklog", "--agent", "claude", "--dry-run", "--global", "--marketplace", "/some/path"]);
  assert.ok(r.stdout.includes("$ claude plugin marketplace add /some/path\n"));
  assert.ok(r.stdout.includes("install elp@elp -s user\n"));
});

test("--yes: 명령을 실행하고 claude 는 폴더를 복사하지 않는다", () => {
  const s = sandbox();
  const r = s.run(["add", "worklog", "--agent", "claude", "--yes"]);
  assert.equal(r.status, 0);
  assert.deepEqual(s.calls(), ["plugin marketplace add eatnows/eatnows-plugins --scope project", "plugin marketplace update elp", "plugin install elp@elp -s project"]);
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

test("install 이 실패하면 선택한 skill 만 복사로 폴백", () => {
  const s = sandbox();
  s.run(["add", "worklog", "--agent", "claude", "--yes"], { FAIL_ON: "elp@elp" });
  assert.deepEqual(readdirSync(join(s.cwd, ".claude/skills")), ["worklog"]);
});

test("실행 전에 전체 설치를 알린다", () => {
  const r = sandbox().run(["add", "worklog", "--agent", "claude", "--dry-run"]);
  assert.match(r.stdout, /전부 설치한다: .*architecture-map/);
});

test("--remove-old 는 고른 skill 만 지우고, 겹치는 나머지는 알리기만 한다", () => {
  const s = sandbox();
  for (const n of ["worklog", "architecture-map"]) { mkdirSync(join(s.cwd, ".claude/skills", n), { recursive: true }); writeFileSync(join(s.cwd, ".claude/skills", n, "SKILL.md"), "old"); }
  const r = s.run(["add", "worklog", "--agent", "claude", "--remove-old"], { EATNOWS_ANSWERS: "y,y" });
  assert.match(r.stdout, /고르지 않았지만[^\n]*\n[^\n]*architecture-map/);
  assert.ok(!s.has(".claude/skills/worklog"));
  assert.ok(s.has(".claude/skills/architecture-map/SKILL.md"));
});

test("플러그인 설치가 성공하면 고르지 않은 skill 의 외부 의존성도 만든다", () => {
  const s = sandbox();
  s.run(["add", "worklog", "--agent", "claude,codex", "--yes"]);
  assert.ok(s.has(".claude/skills/herdr/SKILL.md"));
  assert.ok(!s.has(".agents/skills/herdr"));
});

test("복사 폴백 · --format copy 는 고른 skill 의 외부 의존성만", () => {
  for (const [args, env] of [[["--yes"], { FAIL_ON: "elp@elp" }], [["--format", "copy"], {}]]) {
    const s = sandbox();
    s.run(["add", "worklog", "--agent", "claude", ...args], env);
    assert.ok(!s.has(".claude/skills/herdr"), args.join(" "));
  }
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

test("project 범위는 marketplace add 에 --scope project, --global 은 붙이지 않는다", () => {
  const p = sandbox().run(["add", "worklog", "--agent", "claude", "--dry-run"]);
  assert.ok(p.stdout.includes("$ claude plugin marketplace add eatnows/eatnows-plugins --scope project\n"));
  const u = sandbox().run(["add", "worklog", "--agent", "claude", "--dry-run", "--global"]);
  assert.ok(u.stdout.includes("$ claude plugin marketplace add eatnows/eatnows-plugins\n"));
});

test("--marketplace 로 소스를 바꾸면 덮어쓰기 경고, 기본 소스면 경고 없음", () => {
  assert.match(sandbox().run(["add", "worklog", "--agent", "claude", "--dry-run", "--marketplace", "/x"]).stdout, /소스를 \/x 로 바꾼다/);
  assert.doesNotMatch(sandbox().run(["add", "worklog", "--agent", "claude", "--dry-run"]).stdout, /소스를/);
});

test("호출명 안내는 /elp:<skill>", () => {
  const r = sandbox().run(["add", "worklog", "architecture-map", "--agent", "claude", "--dry-run"]);
  assert.ok(r.stdout.includes("/elp:worklog"));
});

test("플래그 값이 없거나 다른 플래그면 삼키지 않고 멈춘다(복사 · 변경 없음)", () => {
  for (const args of [["--marketplace", "--dry-run"], ["--format"], ["--agent", "--dry-run"]]) {
    const s = sandbox();
    const r = s.run(["add", "worklog", ...args]);
    assert.equal(r.status, 1, args.join(" "));
    assert.deepEqual(readdirSync(s.cwd), [], args.join(" "));
    assert.deepEqual(s.calls(), []);
  }
});

test("확인에서 n 이면 실행 · 복사 · 외부 의존성 생성 모두 건너뛴다", () => {
  const s = sandbox();
  const r = s.run(["add", "herdr-orchestrate", "--agent", "claude"], { EATNOWS_ANSWERS: "n" });
  assert.match(r.stdout, /건너뜀/);
  assert.deepEqual(s.calls(), []);
  assert.deepEqual(readdirSync(s.cwd), []);
});

test("EATNOWS_ANSWERS 가 빈 값이면 훅이 꺼져 비TTY 폴백 그대로", () => {
  const s = sandbox();
  s.run(["add", "worklog", "--agent", "claude"], { EATNOWS_ANSWERS: " " });
  assert.deepEqual(s.calls(), []);
  assert.ok(s.has(".claude/skills/worklog/SKILL.md"));
});

test("답은 y · yes 만 승인(프로덕션 판정과 같은 정규식)", () => {
  const s = sandbox();
  s.run(["add", "worklog", "--agent", "claude"], { EATNOWS_ANSWERS: "yes" });
  assert.equal(s.calls().length, 3);
  const n = sandbox();
  n.run(["add", "worklog", "--agent", "claude"], { EATNOWS_ANSWERS: "yellow" });
  assert.deepEqual(n.calls(), []);
});

test("다른 범위의 복사본은 알리기만 하고 지우지 않는다", () => {
  const s = sandbox();
  mkdirSync(join(s.home, ".claude/skills/worklog"), { recursive: true });
  writeFileSync(join(s.home, ".claude/skills/worklog/SKILL.md"), "old");
  const r = s.run(["add", "worklog", "--agent", "claude", "--remove-old"], { EATNOWS_ANSWERS: "y,y" });
  assert.match(r.stdout, /참고: 다른 범위[\s\S]*\/home\/\.claude\/skills\/worklog/);
  assert.ok(existsSync(join(s.home, ".claude/skills/worklog/SKILL.md")));
});

// 삭제 범위: 설치 범위와 같은 폴더(project → cwd, --global → HOME)만 지운다.
function withCopies() {
  const s = sandbox();
  for (const d of [s.cwd, s.home]) { mkdirSync(join(d, ".claude/skills/worklog"), { recursive: true }); writeFileSync(join(d, ".claude/skills/worklog/SKILL.md"), "old"); }
  return s;
}
test("--remove-old (project 범위): y 하면 cwd 복사본만 지우고 ~ 것은 남긴다", () => {
  const s = withCopies();
  s.run(["add", "worklog", "--agent", "claude", "--remove-old"], { EATNOWS_ANSWERS: "y,y" });
  assert.ok(!existsSync(join(s.cwd, ".claude/skills/worklog")));
  assert.ok(existsSync(join(s.home, ".claude/skills/worklog/SKILL.md")));
});

test("--remove-old --global: ~ 복사본만 지우고 cwd 것은 남긴다", () => {
  const s = withCopies();
  s.run(["add", "worklog", "--agent", "claude", "--global", "--remove-old"], { EATNOWS_ANSWERS: "y,y" });
  assert.ok(!existsSync(join(s.home, ".claude/skills/worklog")));
  assert.ok(existsSync(join(s.cwd, ".claude/skills/worklog/SKILL.md")));
});

test("--remove-old 삭제 확인에 n 이면 지우지 않는다", () => {
  const s = withCopies();
  s.run(["add", "worklog", "--agent", "claude", "--remove-old"], { EATNOWS_ANSWERS: "y,n" });
  assert.ok(existsSync(join(s.cwd, ".claude/skills/worklog/SKILL.md")));
});

test("알 수 없는 --format 은 오류", () => {
  const r = sandbox().run(["add", "worklog", "--format", "zip"]);
  assert.equal(r.status, 1);
});

test(".claude-plugin/marketplace.json 은 skills/ 전부를 담은 elp 플러그인 하나", () => {
  const m = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
  assert.equal(m.name, "elp");
  assert.deepEqual(m.plugins.map((p) => [p.name, p.source]), [["elp", "./"]]);
  assert.ok(!("version" in m.plugins[0]), "version 은 적지 않는다(커밋 SHA 로 갱신)");
});
