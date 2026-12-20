// node --test. worklog/scripts/complete.mjs 를 임시 볼트에만 돌린다(실제 볼트 · ~/.config 는 건드리지 않는다).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, symlinkSync, realpathSync, readdirSync } from "node:fs";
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
  const run = (key) => spawnSync(process.execPath, [script, key], { encoding: "utf8", env: { PATH: process.env.PATH, HOME: d, WORKLOG_CONFIG: cfg } });
  return { d, w, put, read, run, has: (p) => existsSync(join(w, p)) };
}
const note = (key, status = "active", extra = "") =>
  `---\ntitle: ${key}\nkey: ${key}\ndate: 2026-12-13\nstatus: ${status}\ncategory: projects\nname: soom\n---\n# ${key}\n${extra}\n## What · Why\nuser text\n`;
const hub = (lines) => `---\ntitle: soom\nstatus: active\ncategory: projects\ncreated: 2026-12-01\nupdated: 2026-12-01\ntags: [worklog/hub]\n---\n# soom\n## Overview\nx\n## Records\n${lines.join("\n")}\n`;
const daily = (key, src) => `---\nkind: daily-index\ntitle: ${key}\ndate: 2026-12-13\nname: soom\nstatus: active\nsource: ${src}\n---\n# ${key}\n`;

test("obsidian: last active note → note, hub and daily link all done, hub archived", () => {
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
  assert.equal(readdirSync(join(v.w, "4-Archives/soom")).filter((f) => f.startsWith(".")).length, 0); // no temp files left
  // repeat call: nothing moves, still succeeds
  const again = v.run("a");
  assert.equal(again.status, 0, again.stderr);
});

test("markdown: one of two notes done → hub stays active, line sorted, relative links repointed", () => {
  const v = vault("markdown");
  v.put("1-Projects/soom/2026-12-13-a.md", note("a", "active", "[soom](soom.md)"));
  v.put("1-Projects/soom/2026-12-13-b.md", note("b"));
  v.put("1-Projects/soom/soom.md", hub(["- active · [a](2026-12-13-a.md) — one", "- active · [b](2026-12-13-b.md) — two"]));
  v.put("Daily/2026/12/13/soom-a.md", daily("a", "../../../../1-Projects/soom/2026-12-13-a.md") + "[a](../../../../1-Projects/soom/2026-12-13-a.md)\n");
  const r = v.run("a");
  assert.equal(r.status, 0, r.stderr);
  assert.match(v.read("4-Archives/soom/2026-12-13-a.md"), /status: done\ncategory: archives[\s\S]*\[soom\]\(\.\.\/\.\.\/1-Projects\/soom\/soom\.md\)/);
  const h = v.read("1-Projects/soom/soom.md");
  assert.match(h, /status: active/);
  assert.match(h, /## Records\n- active · \[b\]\(2026-12-13-b\.md\) — two\n- done · \[a\]\(\.\.\/\.\.\/4-Archives\/soom\/2026-12-13-a\.md\) — one\n/);
  const li = v.read("Daily/2026/12/13/soom-a.md");
  assert.match(li, /status: done\nsource: \.\.\/\.\.\/\.\.\/\.\.\/4-Archives\/soom\/2026-12-13-a\.md/);
  assert.match(li, /\[a\]\(\.\.\/\.\.\/\.\.\/\.\.\/4-Archives\/soom\/2026-12-13-a\.md\)/);
});

test("refuses without writing: no key, key in two places, archives outside root, daily granularity", () => {
  const v = vault();
  v.put("1-Projects/soom/2026-12-13-a.md", note("a"));
  assert.equal(v.run("nope").status, 1);

  v.put("4-Archives/soom/2026-12-13-a.md", note("a", "done"));
  const two = v.run("a");
  assert.equal(two.status, 1);
  assert.match(two.stderr, /2 places \(different\)/);
  assert.ok(v.has("1-Projects/soom/2026-12-13-a.md") && v.has("4-Archives/soom/2026-12-13-a.md"));

  const o = vault();
  o.put("1-Projects/soom/2026-12-13-a.md", note("a"));
  const outside = join(o.d, "outside");
  mkdirSync(outside);
  symlinkSync(outside, join(o.w, "4-Archives"));
  const r = o.run("a");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /outside root/);
  assert.deepEqual(readdirSync(outside), []);
  assert.equal(o.read("1-Projects/soom/2026-12-13-a.md"), note("a"));

  const g = vault("obsidian", { granularity: "daily" });
  g.put("1-Projects/soom/2026-12-13.md", note("a"));
  assert.equal(g.run("a").status, 1);
});
