// node --test. worklog/scripts/complete.mjs 를 임시 볼트에만 돌린다(실제 볼트 · ~/.config 는 건드리지 않는다).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, symlinkSync, realpathSync, readdirSync, lstatSync, chmodSync, statSync, utimesSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "../skills/worklog/scripts/complete.mjs");

function vault(backend = "obsidian", layout = {}) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "worklog-complete-")));
  const root = join(d, "vault");
  mkdirSync(join(root, backend === "obsidian" ? ".obsidian" : "W"), { recursive: true });
  const cfg = join(d, "config.json");
  writeFileSync(cfg, JSON.stringify({ backend, root, folder: "W", language: "en",
    layout: { preset: "para", dateIndex: { folder: "Daily" }, ...layout } }));
  const w = join(root, "W");
  const put = (p, s) => { mkdirSync(dirname(join(w, p)), { recursive: true }); writeFileSync(join(w, p), s); };
  const read = (p) => readFileSync(join(w, p), "utf8");
  const env = { PATH: process.env.PATH, HOME: d, WORKLOG_CONFIG: cfg };
  const run = (key) => spawnSync(process.execPath, [script, key], { encoding: "utf8", env });
  const runAsync = (key, extra = {}) => new Promise((ok) => spawn(process.execPath, [script, key], { env: { ...env, ...extra } }).on("close", ok));
  // 볼트 전체(점 파일 · 링크 포함)의 스냅샷: 거부 · 반복 호출이 아무것도 바꾸지 않았는지 본다.
  const snap = () => Object.fromEntries(readdirSync(root, { recursive: true }).sort().map((p) => {
    const s = lstatSync(join(root, p));
    return [p, s.isFile() ? readFileSync(join(root, p), "base64") + (s.mode & 0o777) : s.isSymbolicLink() ? "link" : "dir"];
  }));
  return { d, root, w, put, read, run, runAsync, snap, has: (p) => existsSync(join(w, p)) };
}
const note = (key, status = "active", extra = "") =>
  `---\ntitle: ${key}\nkey: ${key}\ndate: 2026-12-13\nstatus: ${status}\ncategory: projects\nname: soom\n---\n# ${key}\n${extra}\n## What · Why\nuser text\n`;
const hub = (lines, status = "active") => `---\ntitle: soom\nstatus: ${status}\ncategory: projects\ncreated: 2026-12-01\nupdated: 2026-12-01\ntags: [worklog/hub]\n---\n# soom\n## Overview\nx\n## Records\n${lines.join("\n")}\n`;
const daily = (key, src) => `---\nkind: daily-index\ntitle: ${key}\ndate: 2026-12-13\nname: soom\nstatus: active\nsource: ${src}\n---\n# ${key}\n`;
// 거부: exit 1, 이유 한 줄, 볼트는 한 바이트도 안 바뀐다.
function refuses(v, key, re) {
  const before = v.snap();
  const r = v.run(key);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, re);
  assert.equal(r.stderr.trim().split("\n").length, 1);
  assert.deepEqual(v.snap(), before);
}

test("obsidian: last active note → note, hub and daily link all done, hub archived; repeat changes nothing", () => {
  const v = vault();
  v.put("1-Projects/soom/2026-12-13-a.md", note("a", "active", "[[soom]] · [[skills]]"));
  v.put("1-Projects/soom/soom.md", hub(["- active · [[2026-12-13-a]] — one"]));
  v.put("3-Resources/skills.md", "---\ntitle: skills\n---\n# skills\n## Records\n- [[2026-12-13-a]]\n");
  v.put("Daily/2026/12/13/soom-a.md", daily("a", '"[[2026-12-13-a]]"') + "[[2026-12-13-a]]\n");
  const r = v.run("a");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `Logged: ${join(v.w, "4-Archives/soom/2026-12-13-a.md")} (updated)\n`);
  assert.ok(!v.has("1-Projects/soom/2026-12-13-a.md") && !v.has("1-Projects/soom/soom.md"));
  assert.equal(v.read("4-Archives/soom/2026-12-13-a.md"), note("a", "active", "[[soom]] · [[skills]]").replace("status: active\ncategory: projects", "status: done\ncategory: archives"));
  const h = v.read("4-Archives/soom/soom.md");
  assert.match(h, /status: done\ncategory: archives/);
  assert.match(h, /- done · \[\[2026-12-13-a\]\] — one/);
  assert.match(v.read("Daily/2026/12/13/soom-a.md"), /status: done/);
  const after = v.snap();
  assert.ok(!Object.keys(after).some((p) => /\/\./.test(p) && !p.includes(".obsidian")), "temp files left");
  const again = v.run("a");
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(v.snap(), after);
});

test("markdown: one of two done → hub stays active, line sorted, links repointed, code and mode kept", () => {
  const v = vault("markdown");
  v.put("1-Projects/soom/2026-12-13-a.md", note("a", "active", "[soom](soom.md)\n```\n[code](soom.md)\n```\n`[x](soom.md)`\n- item\n\n      ```\n      [li](soom.md)\n      ```\n[^1]: soom.md"));
  chmodSync(join(v.w, "1-Projects/soom/2026-12-13-a.md"), 0o640);
  v.put("1-Projects/soom/2026-12-13-b.md", note("b"));
  v.put("1-Projects/soom/soom.md", hub(["- active · [a](2026-12-13-a.md) — one", "- active · [b](2026-12-13-b.md) — two"]));
  v.put("Daily/2026/12/13/soom-a.md", daily("a", "../../../../1-Projects/soom/2026-12-13-a.md") + "[a](../../../../1-Projects/soom/2026-12-13-a.md)\n");
  v.put("plain.md", "# no frontmatter\n[a](1-Projects/soom/2026-12-13-a.md)\n");
  const r = v.run("a");
  assert.equal(r.status, 0, r.stderr);
  const n = v.read("4-Archives/soom/2026-12-13-a.md");
  assert.match(n, /status: done\ncategory: archives[\s\S]*\[soom\]\(\.\.\/\.\.\/1-Projects\/soom\/soom\.md\)/);
  assert.match(n, /```\n\[code\]\(soom\.md\)\n```\n`\[x\]\(soom\.md\)`/); // code is not a link
  assert.match(n, /      \[li\]\(soom\.md\)\n[\s\S]*\[\^1\]: soom\.md/);
  assert.equal(statSync(join(v.w, "4-Archives/soom/2026-12-13-a.md")).mode & 0o777, 0o640);
  const h = v.read("1-Projects/soom/soom.md");
  assert.match(h, /status: active/);
  assert.match(h, /## Records\n- active · \[b\]\(2026-12-13-b\.md\) — two\n- done · \[a\]\(\.\.\/\.\.\/4-Archives\/soom\/2026-12-13-a\.md\) — one\n/);
  const li = v.read("Daily/2026/12/13/soom-a.md");
  assert.match(li, /status: done\nsource: \.\.\/\.\.\/\.\.\/\.\.\/4-Archives\/soom\/2026-12-13-a\.md/);
  assert.match(li, /\[a\]\(\.\.\/\.\.\/\.\.\/\.\.\/4-Archives\/soom\/2026-12-13-a\.md\)/);
  assert.equal(v.read("plain.md"), "# no frontmatter\n[a](4-Archives/soom/2026-12-13-a.md)\n");
});

test("refuses before any write: missing key, key twice, outside root, existing target, unsure input", () => {
  const base = (b = "obsidian", layout) => {
    const v = vault(b, layout);
    v.put("1-Projects/soom/2026-12-13-a.md", note("a"));
    v.put("1-Projects/soom/soom.md", hub(["- active · [a](2026-12-13-a.md) — one", "- active · [[2026-12-13-b]] — two"]));
    v.put("1-Projects/soom/2026-12-13-b.md", note("b"));
    return v;
  };
  refuses(base(), "nope", /no note with key nope/);
  let v = base(); v.put("4-Archives/soom/2026-12-13-a.md", note("a", "done")); refuses(v, "a", /2 places \(different\)/);
  v = base(); mkdirSync(join(v.d, "out")); symlinkSync(join(v.d, "out"), join(v.w, "4-Archives")); refuses(v, "a", /outside root/);
  v = base("markdown"); v.put("4-Archives/soom/2026-12-13-a.md", "not a note\n"); refuses(v, "a", /target exists/);
  refuses(base("obsidian", { granularity: "daily" }), "a", /granularity/);
  v = base(); v.put("3-Resources/2026-12-13-a.md", "same name\n"); refuses(v, "a", /not unique/);
  v = base(); v.put("3-Resources/x.md", "[[1-Projects/soom/2026-12-13-a]]\n"); refuses(v, "a", /path-style wikilink/);
  v = base(); v.put("1-Projects/soom/soom.md", hub(["- active · [[2026-12-13-b]] — two"])); refuses(v, "a", /0 record lines/);
  v = base(); v.put("1-Projects/soom/soom.md", hub(["- active · [[2026-12-13-a]] — one", "- done · [[2026-12-13-a]] — dup"])); refuses(v, "a", /2 record lines/);
  v = base(); v.put("1-Projects/soom/soom.md", hub(["- active · [[2026-12-13-a]] — one"], "archived")); refuses(v, "a", /hub status is archived/);
  v = base("markdown"); v.put("x.md", "[r]: 1-Projects/soom/2026-12-13-a.md\n"); refuses(v, "a", /link form not rewritten/);
  v = base("markdown"); v.put("x.md", '<a href="1-Projects/soom/2026-12-13-a.md">a</a>\n'); refuses(v, "a", /link form not rewritten/);
  v = base("markdown");
  writeFileSync(join(v.w, "1-Projects/soom/soom.md"), Buffer.concat([Buffer.from(hub(["- active · [a](2026-12-13-a.md) — one"])), Buffer.from([0xc0, 0xe1, 0x0a])]));
  refuses(v, "a", /not plain UTF-8/);
  v = base("markdown"); v.put("x.md", "```\nnever closed\n[a](1-Projects/soom/2026-12-13-a.md)\n"); refuses(v, "a", /unclosed code fence/);
  v = base("markdown"); v.put("x.md", "```\nnever closed\n[r]: 1-Projects/soom/2026-12-13-a.md\n"); refuses(v, "a", /link form not rewritten/);
  v = base(); v.put("4-Archives/soom/soom.md", hub([])); refuses(v, "a", /hub soom is in 2 places/);
  v = base(); rmSync(join(v.root, ".obsidian"), { recursive: true }); refuses(v, "a", /no \.obsidian/);
  v = base(); v.put("4-Archives/soom/2026-12-13-z.md", note("z")); refuses(v, "z", /active note sits in archives/);
  v = base(); v.put("Daily/2026/12/13/soom-a.md", daily("a", '"[[2026-12-13-b]]"') + "[[2026-12-13-b]]\n"); refuses(v, "a", /points elsewhere/);
});

test("a done hub with an active note left goes back to active", () => {
  const v = vault();
  v.put("1-Projects/soom/2026-12-13-a.md", note("a"));
  v.put("1-Projects/soom/2026-12-13-b.md", note("b"));
  v.put("1-Projects/soom/soom.md", hub(["- active · [[2026-12-13-a]] — one", "- active · [[2026-12-13-b]] — two"], "done"));
  assert.equal(v.run("a").status, 0);
  assert.match(v.read("1-Projects/soom/soom.md"), /^status: active$/m);
});

test("a stale lock (dead pid, or no or empty pid and old) is reclaimed and released", () => {
  for (const pid of [String(spawnSync(process.execPath, ["-e", ""]).pid), null, ""]) {
    const v = vault();
    v.put("1-Projects/soom/2026-12-13-a.md", note("a"));
    const lock = join(v.root, ".worklog-complete.lock");
    mkdirSync(lock);
    if (pid !== null) writeFileSync(join(lock, "pid"), pid);
    if (!pid) utimesSync(lock, new Date(0), new Date(0));
    const t = Date.now(), r = v.run("a");
    assert.equal(r.status, 0, r.stderr);
    assert.ok(Date.now() - t < 5000);
    assert.ok(!existsSync(lock));
  }
});

test("source folder not writable → exit 2 after install, then a rerun reports two places", () => {
  const v = vault();
  v.put("1-Projects/soom/2026-12-13-a.md", note("a"));
  chmodSync(join(v.w, "1-Projects/soom"), 0o555);
  try {
    const r = v.run("a");
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /installed .*source kept/);
    assert.ok(v.has("1-Projects/soom/2026-12-13-a.md") && v.has("4-Archives/soom/2026-12-13-a.md"));
    refuses(v, "a", /2 places/);
  } finally { chmodSync(join(v.w, "1-Projects/soom"), 0o755); }
});

test("three keys of one hub at once: the lock keeps the hub consistent", async () => {
  const v = vault();
  for (const k of ["a", "b", "c"]) v.put(`1-Projects/soom/2026-12-13-${k}.md`, note(k));
  v.put("1-Projects/soom/soom.md", hub(["a", "b", "c"].map((k) => `- active · [[2026-12-13-${k}]] — ${k}`)));
  // 호출마다 HOME 이 달라도 락은 볼트 기준이다
  assert.deepEqual(await Promise.all(["a", "b", "c"].map((k) => v.runAsync(k, { HOME: join(v.d, k) }))), [0, 0, 0]);
  const h = v.read("4-Archives/soom/soom.md");
  assert.match(h, /status: done/);
  assert.equal(h.match(/^- done · /gm).length, 3);
});

test("three keys racing to reclaim one dead lock still keep the hub consistent", async () => {
  // 타이밍에 의존하는 경쟁이라 여러 번 돌린다(수정 전 코드는 대략 세 번에 한 번 어긋났다).
  const dead = String(spawnSync(process.execPath, ["-e", ""]).pid);
  for (let round = 0; round < 12; round++) {
    const v = vault();
    for (const k of ["a", "b", "c"]) v.put(`1-Projects/soom/2026-12-13-${k}.md`, note(k));
    v.put("1-Projects/soom/soom.md", hub(["a", "b", "c"].map((k) => `- active · [[2026-12-13-${k}]] — ${k}`)));
    mkdirSync(join(v.root, ".worklog-complete.lock"));
    writeFileSync(join(v.root, ".worklog-complete.lock", "pid"), dead);
    await Promise.all(["a", "b", "c"].map((k) => v.runAsync(k)));
    assert.ok(v.has("4-Archives/soom/soom.md"), `round ${round}: hub not archived`);
    assert.equal(v.read("4-Archives/soom/soom.md").match(/^- done · /gm).length, 3, `round ${round}`);
  }
});

test('quoted title with ": " and escapes survives completion byte for byte', () => {
  const v = vault();
  const title = 'title: "agy: 10m \\"timeout\\" \\\\ x"';
  v.put("1-Projects/soom/2026-12-13-a.md", note("a").replace("title: a", title));
  v.put("1-Projects/soom/soom.md", hub(["- active · [[2026-12-13-a]] — one"]));
  v.put("Daily/2026/12/13/soom-a.md", daily("a", '"[[2026-12-13-a]]"').replace("title: a", title) + "[[2026-12-13-a]]\n");
  const r = v.run("a");
  assert.equal(r.status, 0, r.stderr);
  assert.ok(v.read("4-Archives/soom/2026-12-13-a.md").includes(`\n${title}\n`));
  assert.ok(v.read("Daily/2026/12/13/soom-a.md").includes(`\n${title}\n`));
  assert.match(v.read("Daily/2026/12/13/soom-a.md"), /status: done/);
});

test("multi-value domain (inline and block list) survives completion byte for byte", () => {
  for (const domain of ['domain: ["studio", "ai"]', 'domain:\n  - "studio"\n  - "ai"']) {
    const v = vault();
    const src = note("a").replace("name: soom\n", `name: soom\n${domain}\n`);
    v.put("1-Projects/soom/2026-12-13-a.md", src);
    const r = v.run("a");
    assert.equal(r.status, 0, r.stderr);
    assert.equal(v.read("4-Archives/soom/2026-12-13-a.md"), src.replace("status: active\ncategory: projects", "status: done\ncategory: archives"));
  }
});
