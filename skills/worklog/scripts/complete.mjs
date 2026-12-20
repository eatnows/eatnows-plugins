#!/usr/bin/env node
// worklog: SKILL.md §5 Completion handling in one call, for the common case only
// (para layout, entry granularity, obsidian · markdown backend). Usage: node complete.mjs <key>
// exit 0: prints `Logged: <note path> (updated)`.
// exit 1: wrote nothing; one-line reason on stderr — do it with the skill instead.
// exit 2: stopped after some writes; reason on stderr — run the skill, it recomputes from the notes.
// Whatever it is not sure about (other layouts, link forms it does not rewrite, non-UTF-8 or CRLF
// files it would write, ...) stops with exit 1 before the first write.
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

let wrote = false;
function stop(why) {
  process.stderr.write(`worklog-complete: ${why}\n`);
  process.exit(wrote ? 2 : 1);
}
process.on("uncaughtException", (e) => stop(e.message));
const env = process.env;
const key = process.argv[2];
if (!key || process.argv.length > 3) stop("usage: complete.mjs <key>");

// ---- config (same lookup and expansion as qmd-refresh.sh)
const cfgPath = env.WORKLOG_CONFIG || path.join(env.XDG_CONFIG_HOME || path.join(env.HOME || "", ".config"), "worklog/config.json");
let cfg;
try { cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8")); } catch { stop(`cannot read config ${cfgPath}`); }
const expand = (s) => String(s).replace(/^~(?=\/|$)/, env.HOME).replace(/\$\{?(\w+)\}?/g, (_, v) => env[v] || "");
const L = cfg.layout || {};
if (!["obsidian", "markdown"].includes(cfg.backend)) stop(`unsupported backend: ${cfg.backend}`);
if (L.preset !== "para") stop("layout preset is not para");
if ((L.granularity || "entry") !== "entry") stop("granularity is not entry");
if (L.path && !L.path.startsWith("{category}/{name}/")) stop("layout.path does not start with {category}/{name}/");
if (L.hubs?.folder) stop("layout.hubs.folder is set");
const lang = cfg.language || "ko";
if (!["ko", "en"].includes(lang)) stop(`unsupported language: ${lang}`);
const RECORDS = lang === "en" ? "Records" : "기록";
const C = { projects: "1-Projects", areas: "2-Areas", resources: "3-Resources", archives: "4-Archives", ...L.categories };

// ---- root: every path below is built from the real root, so `safe` can compare real paths as strings
const lexists = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
const rootIn = expand(cfg.root || "");
if (!path.isAbsolute(rootIn)) stop("root is not an absolute path");
let ROOT;
try { ROOT = fs.realpathSync(rootIn); } catch { stop("root does not exist"); }
if (cfg.backend === "obsidian" && !fs.existsSync(path.join(ROOT, ".obsidian"))) stop("root has no .obsidian");
const inside = (p) => p === ROOT || p.startsWith(ROOT + path.sep);
// The nearest existing ancestor of p (or p itself) is inside root and has no symlink on its way.
function safe(p) {
  let a = p;
  while (!lexists(a)) a = path.dirname(a);
  try { return inside(a) && fs.realpathSync(a) === a; } catch { return false; }
}
const BASE = path.resolve(ROOT, expand(cfg.folder || ""));
if (!safe(BASE) || !fs.existsSync(BASE)) stop("folder is missing, outside root or behind a symlink");

// ---- one completion per vault at a time: two keys of one hub would otherwise each rewrite it from a
// stale read. The lock is a dot folder in root (walk and Obsidian skip it) holding the owner's pid.
const LOCK = path.join(ROOT, ".worklog-complete.lock");
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
// Stale: its owner is gone, or it never got a pid and is over 60s old (killed between mkdir and pid write).
// No signal handlers: this script is all synchronous, so they would never run; a killed run's lock is
// reclaimed through its pid instead.
// ponytail: if a run dies while holding the `.reclaim` guard, later runs wait 10s and exit 1 (fallback to the skill) until it is removed.
function stale() {
  try {
    const st = fs.lstatSync(LOCK);
    if (!st.isDirectory()) stop(`lock is not a folder: ${LOCK}`);
    const pid = Number(fs.readFileSync(path.join(LOCK, "pid"), "utf8"));
    return pid > 0 ? !alive(pid) : Date.now() - st.mtimeMs > 60e3;
  } catch (e) {
    if (e.code !== "ENOENT" || e.path === LOCK) return false; // gone meanwhile: just retry
    try { return Date.now() - fs.lstatSync(LOCK).mtimeMs > 60e3; } catch { return false; }
  }
}
for (let i = 0; ; i++) {
  try { fs.mkdirSync(LOCK); break; } catch (e) { if (e.code !== "EEXIST") throw e; }
  // Reclaim under a guard and judge again inside it: otherwise a run that judged the old lock stale
  // could delete the fresh lock another run has just taken.
  if (stale()) {
    try {
      fs.mkdirSync(`${LOCK}.reclaim`);
      try { if (stale()) fs.rmSync(LOCK, { recursive: true, force: true }); } finally { fs.rmSync(`${LOCK}.reclaim`, { recursive: true, force: true }); }
      continue;
    } catch (e) { if (e.code !== "EEXIST") throw e; }
  }
  if (i === 100) {
    let pid = "?";
    try { pid = fs.readFileSync(path.join(LOCK, "pid"), "utf8").trim() || "?"; } catch {}
    stop(`lock held for 10s: ${LOCK} (pid ${pid} still running?${lexists(`${LOCK}.reclaim`) ? ` or a stale ${LOCK}.reclaim` : ""})`);
  }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
}
process.on("exit", () => fs.rmSync(LOCK, { recursive: true, force: true }));
fs.writeFileSync(path.join(LOCK, "pid"), String(process.pid));

// ---- read the vault: regular .md files only (symlinks and dot folders are skipped)
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile() && e.name.endsWith(".md")) out.push(p);
  }
  return out;
}
const files = walk(ROOT);
const raw = new Map(files.map((f) => [f, fs.readFileSync(f)]));
const text = new Map([...raw].map(([f, b]) => [f, b.toString("utf8")]));

const FM = /^---\n([\s\S]*?)\n---(?:\n|$)/;
function fm(t) {
  const m = FM.exec(t);
  if (!m) return null;
  const o = {};
  for (const l of m[1].split("\n")) {
    const k = /^([\w-]+):[ \t]*(.*?)\s*$/.exec(l);
    if (k && !(k[1] in o)) o[k[1]] = k[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return o;
}
// Change (or add) only the given frontmatter lines; everything else stays byte for byte.
function setFm(t, kv) {
  const m = FM.exec(t);
  const lines = m[1].split("\n");
  for (const [k, v] of Object.entries(kv)) {
    const i = lines.findIndex((l) => l.startsWith(`${k}:`));
    if (i >= 0) lines[i] = `${k}: ${v}`; else lines.push(`${k}: ${v}`);
  }
  return `---\n${lines.join("\n")}\n---` + t.slice(m[0].length - (m[0].endsWith("\n") ? 1 : 0));
}
const isIndex = (o) => o?.kind === "daily-index";
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const resolve = (from, href) => {
  if (/^[a-z][\w+.-]*:|^[#/]/i.test(href)) return null;
  let p = href.split("#")[0];
  try { p = decodeURI(p); } catch {}
  return path.resolve(path.dirname(from), p);
};
// Does this text link to one of `targets` — by name ([[stem]]) or by a relative markdown link?
const refers = (t, from, targets, stem) =>
  new RegExp(`\\[\\[${esc(stem)}(\\]\\]|[|#])`).test(t) ||
  [...t.matchAll(/\]\(([^)\s]+)/g)].some((m) => targets.has(resolve(from, m[1])));

// ---- find the note
const hits = files.filter((f) => f.startsWith(BASE + path.sep) && fm(text.get(f))?.key === key && !isIndex(fm(text.get(f))));
if (!hits.length) stop(`no note with key ${key}`);
if (hits.length > 1) {
  const same = new Set(hits.map((f) => text.get(f))).size === 1;
  stop(`key ${key} is in ${hits.length} places (${same ? "identical" : "different"}), deleted none: ${hits.join(" | ")}`);
}
const src = hits[0];
const seg = path.relative(BASE, src).split(path.sep);
const cat = Object.keys(C).find((k) => C[k] === seg[0]);
if (!["projects", "areas", "archives"].includes(cat) || seg.length < 3) stop("note is not under <projects|areas|archives>/<name>/");
const name = seg[1];
const stem = path.basename(src, ".md");
const note = fm(text.get(src));
const st = note.status || "active";
if (!["active", "done"].includes(st)) stop(`note status is ${st}`);
if (cat === "archives" && st !== "done") stop("an active note sits in archives");
if (stem === name) stop("the key note is a hub");
const at = (c, ...rest) => path.join(BASE, C[c], ...rest);
const dst = at("archives", ...seg.slice(1));

const moves = new Map();    // files to move: from → to
const redirect = new Map(); // link targets to repoint: old → new (moves + old paths on a repeat call)
const out = new Map();      // planned content per current path
const edit = (f, fn) => out.set(f, fn(out.get(f) ?? text.get(f)));
if (cat === "archives") for (const c of ["projects", "areas"]) redirect.set(at(c, ...seg.slice(1)), src);
else moves.set(src, dst);
edit(src, (t) => setFm(t, { status: "done", category: "archives" }));
const noteTargets = new Set([src, dst, ...redirect.keys()]);

// ---- project · area hub: record line, status, archive when every note is done
const hubAt = ["projects", "areas", "archives"].map((c) => at(c, name, `${name}.md`)).filter(lexists);
if (hubAt.length > 1) stop(`hub ${name} is in ${hubAt.length} places: ${hubAt.join(" | ")}`);
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
if (hubAt.length) {
  const hub = hubAt[0];
  if (!text.has(hub)) stop(`hub is not a regular file: ${hub}`);
  const h = fm(text.get(hub)) || stop("hub has no frontmatter");
  const hubCat = Object.keys(C).find((k) => C[k] === path.relative(BASE, hub).split(path.sep)[0]);
  const hs = h.status || "active";
  if (!["active", "done"].includes(hs)) stop(`hub status is ${hs}`);
  const dirs = ["projects", "areas", "archives"].map((c) => at(c, name) + path.sep);
  const sts = files
    .filter((f) => dirs.some((d) => f.startsWith(d)) && f !== hub && !isIndex(fm(text.get(f))))
    .map((f) => (f === src ? "done" : fm(text.get(f))?.status || "active"));
  const odd = sts.find((s) => !["active", "done"].includes(s));
  if (odd) stop(`a note of ${name} has status ${odd}`);
  const kv = {};
  if (hubCat === "projects") {
    if (sts.every((s) => s === "done")) {
      Object.assign(kv, { status: "done", category: "archives" });
      moves.set(hub, at("archives", name, `${name}.md`));
    } else if (hs !== "active") kv.status = "active";
  }
  if (hubCat === "archives") for (const c of ["projects", "areas"]) redirect.set(at(c, name, `${name}.md`), hub);
  edit(hub, (t) => {
    const lines = t.split("\n");
    const s = lines.findIndex((l) => l.trim() === `## ${RECORDS}`);
    if (s < 0) stop(`hub has no ## ${RECORDS}`);
    let e = lines.findIndex((l, i) => i > s && /^#{1,2} /.test(l));
    if (e < 0) e = lines.length;
    const idx = [];
    for (let i = s + 1; i < e; i++) if (/^- (active|done) · /.test(lines[i])) idx.push(i);
    const mine = idx.filter((i) => refers(lines[i], hub, noteTargets, stem));
    if (mine.length !== 1) stop(`hub has ${mine.length} record lines for ${stem}`);
    lines[mine[0]] = lines[mine[0]].replace(/^- active · /, "- done · ");
    const sorted = idx.map((i) => lines[i]).sort((a, b) => a.startsWith("- done") - b.startsWith("- done")); // stable: active first
    idx.forEach((i, j) => (lines[i] = sorted[j]));
    const r = lines.join("\n");
    return r === t && !Object.keys(kv).length ? t : setFm(r, { ...kv, updated: today });
  });
}

// ---- date index link file: only its status follows the note
if (L.dateIndex) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(note.date || "") || stop("note has no valid date for the date index");
  const li = path.join(BASE, String(L.dateIndex.folder || ""), d[1], d[2], d[3], `${key.startsWith(`${name}-`) ? key : `${name}-${key}`}.md`);
  if (lexists(li)) {
    if (!text.has(li) || !isIndex(fm(text.get(li)))) stop(`not a daily-index link file: ${li}`);
    if (!refers(text.get(li), li, noteTargets, stem)) stop(`daily-index file points elsewhere: ${li}`);
    edit(li, (t) => setFm(t, { status: "done" }));
  }
}

// ---- links (backend documents): names must stay unique; relative markdown links are repointed
for (const [from] of moves) redirect.set(from, moves.get(from));
for (const [from] of moves) {
  const s = path.basename(from, ".md");
  if (cfg.backend === "obsidian" && files.filter((f) => path.basename(f) === `${s}.md`).length > 1) stop(`name ${s} is not unique in the vault`);
  const re = new RegExp(`\\[\\[[^\\]|#]*/${esc(s)}(\\.md)?([|#]|\\]\\])`);
  const f = files.find((x) => re.test(out.get(x) ?? text.get(x)));
  if (f) stop(`path-style wikilink to ${s} in ${f}`);
}
// Character ranges of fenced code blocks (any indent, so fences in list items count) and inline code
// spans. An unclosed fence runs to the end and is marked, since it may not be a fence at all.
function codeRanges(t) {
  const r = [];
  let fence = null, start = 0, pos = 0;
  for (const line of t.split("\n")) {
    const m = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length) { r.push([start, pos + line.length]); fence = null; }
    } else if (m) { fence = m[1]; start = pos; }
    else for (const c of line.matchAll(/(`+).*?\1/g)) r.push([pos + c.index, pos + c.index + c[0].length]);
    pos += line.length + 1;
  }
  if (fence) r.push([start, t.length, "unclosed"]);
  return r;
}
function relink(t, from, to) {
  const code = codeRanges(t);
  const inCode = (i) => code.find(([a, b]) => i >= a && i < b);
  // Link forms this script does not rewrite (footnotes `[^1]:` are not links): stop if one would need it.
  for (const m of t.matchAll(/^ {0,3}\[(?!\^)[^\]]+\]:[ \t]*<?([^\s>]+)|href=["']([^"']+)|\]\(<([^>]+)>/gm)) {
    const c = inCode(m.index); // after an unclosed fence it may still be a real link: check it too
    const abs = (!c || c[2]) && resolve(from, m[1] || m[2] || m[3]);
    if (abs && (redirect.has(abs) || from !== to)) stop(`link form not rewritten by this script (${m[0].trim()}) in ${from}`);
  }
  const fix = (href) => {
    const abs = resolve(from, href);
    if (!abs) return href;
    const target = redirect.get(abs) ?? abs;
    if (!redirect.has(abs) && (from === to || !lexists(abs))) return href; // untouched, or already broken
    if (resolve(to, href) === target) return href;
    const frag = href.includes("#") ? href.slice(href.indexOf("#")) : "";
    return path.relative(path.dirname(to), target).split(path.sep).join("/").replace(/ /g, "%20") + frag;
  };
  let r = t.replace(/\]\(([^)\s]+)/g, (all, h, i) => {
    const c = inCode(i);
    if (c?.[2] && fix(h) !== h) stop(`link to rewrite after an unclosed code fence in ${from}`);
    return c ? all : `](${fix(h)}`;
  });
  const m = FM.exec(r); // relative-path strings in frontmatter (markdown `related`, `source`)
  if (m) r = `---\n${m[1].replace(/(^|[\s[,"'])(\.\.?\/[^\s"'[\],]*\.md)(?=$|[\s\],"'])/gm, (_, p, h) => p + fix(h))}` + r.slice(4 + m[1].length);
  return r;
}
for (const f of files) {
  const t = out.get(f) ?? text.get(f);
  const r = relink(t, f, moves.get(f) ?? f);
  if (r !== t) out.set(f, r);
}

// ---- pre-write checks, then write (temp file → verify → no-clobber install → hash check).
// Verification is by construction: each new content is the original with only the planned
// frontmatter lines, the record line and link targets changed. The checks below guard the I/O.
for (const [f, c] of out) if (c === text.get(f)) out.delete(f);
for (const [, to] of moves) {
  if (lexists(to)) stop(`target exists: ${to}`);
  if (!safe(to)) stop(`target is outside root or behind a symlink: ${to}`);
}
for (const f of out.keys()) {
  if (!safe(f)) stop(`outside root or behind a symlink: ${f}`);
  if (!Buffer.from(text.get(f)).equals(raw.get(f)) || text.get(f).includes("\r")) stop(`not plain UTF-8 with LF line ends: ${f}`);
}

const same = (f, b) => fs.readFileSync(f).equals(b);
function tmp(dir, from, content) {
  const t = path.join(dir, `.${path.basename(from)}.${randomBytes(6).toString("hex")}`);
  const fd = fs.openSync(t, "wx", 0o600); // exclusive create, like mktemp
  try {
    try { fs.writeFileSync(fd, content); } finally { fs.closeSync(fd); }
    fs.chmodSync(t, fs.statSync(from).mode & 0o777);
    if (!same(t, Buffer.from(content)) || !fm(content) !== !fm(text.get(from))) throw new Error(`temp file did not verify for ${from}`);
  } catch (e) {
    fs.rmSync(t, { force: true });
    throw e;
  }
  return t;
}
function install(from, to, content) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const t = tmp(path.dirname(to), from, content);
  try { fs.linkSync(t, to); } finally { fs.rmSync(t, { force: true }); } // link = mv -n that fails loudly
  wrote = true;
  const kept = `installed ${to}, source kept ${from}`;
  if (!fs.lstatSync(to).isFile() || !same(to, Buffer.from(content))) throw new Error(`${kept}: installed file differs`);
  if (!same(from, raw.get(from))) throw new Error(`${kept}: source changed meanwhile`);
  try { fs.unlinkSync(from); } catch (e) { throw new Error(`${kept}: ${e.message}`); }
}
function replace(f, content) {
  const t = tmp(path.dirname(f), f, content);
  if (!same(f, raw.get(f))) {
    fs.rmSync(t, { force: true });
    throw new Error(`changed meanwhile: ${f}`);
  }
  fs.renameSync(t, f);
  wrote = true;
}
try {
  for (const [from, to] of moves) install(from, to, out.get(from) ?? text.get(from));
  for (const [f, c] of out) if (!moves.has(f)) replace(f, c);
} catch (e) {
  stop(e.message);
}
console.log(`Logged: ${moves.get(src) ?? src} (updated)`);
