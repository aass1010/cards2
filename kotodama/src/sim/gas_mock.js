// 受付係の代役のための、Googleの部品の代わり（SpreadsheetApp・LockService・PropertiesService・CacheService・UrlFetchApp・ContentService・Utilities）。
// 本物と同じく「1回の呼び出し＝1つのプロセス」で動かす。シートはファイル（book.json）に置き、読むたび・書くたびに最新を見る。
// 本物のくせも、検査に効くところはまねる：
//   ・文字の列を「書式なしテキスト」にしていないと、数字に見える文字は数に化ける。= で始まる文字は式になる
//   ・シートの行数をこえた範囲を getRange すると、エラーになる（appendRow は行が足りなければ増える）
//   ・LockService は、プロセスをまたいで1人だけが通れる
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const DIR = process.env.GAS_STATE;
const F = n => path.join(DIR, n);
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const OFFSET = parseInt(process.env.GAS_CLOCK_OFFSET_MS || "0", 10) || 0;
const now = () => Date.now() + OFFSET;

function io(fn) {
  const L = F("io.lock"), t0 = Date.now();
  for (;;) {
    try { fs.mkdirSync(L); break; } catch (e) {
      if (Date.now() - t0 > 10000) { try { fs.rmdirSync(L); } catch (_) {} }
      sleep(2);
    }
  }
  try { return fn(); } finally { try { fs.rmdirSync(L); } catch (_) {} }
}
const load = (n, d) => { try { return JSON.parse(fs.readFileSync(F(n), "utf8")); } catch (e) { return d; } };
const save = (n, o) => { fs.writeFileSync(F(n) + ".tmp", JSON.stringify(o)); fs.renameSync(F(n) + ".tmp", F(n)); };

// ---- シート ----
const enc = v => v instanceof Date ? { $d: v.getTime() } : v;
const dec = v => v && typeof v === "object" && "$d" in v ? new Date(v.$d) : (v == null ? "" : v);
function colLetter(i) { return String.fromCharCode(65 + i); }
function isText(sh, c) { return !!(sh.text && sh.text[c]); }
// 人が打ちこんだときと同じ化け方
function typed(sh, c, v) {
  if (typeof v !== "string") return enc(v);
  if (v.charAt(0) === "=") return "⚠式:" + v;
  if (!isText(sh, c) && /^[-+]?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
  return v;
}
const IOD = parseInt(process.env.GAS_IO_DELAY || "0", 10) || 0;   // 本物のシートは1回の読み書きに0.05〜0.15秒かかる。そのまね（同時に動いたときのすき間を、本物なみに広げる）
function book(fn, write) {
  if (IOD) sleep(IOD);
  return io(() => {
    const b = load("book.json", { sheets: [{ name: "シート1", rows: [], max: 1000, frozen: 0, text: {} }] });
    const r = fn(b);
    if (write) save("book.json", b);
    return r;
  });
}
const find = (b, name) => b.sheets.find(s => s.name === name);
function Range(name, row, col, nr, nc) {
  return {
    getValues() {
      return book(b => {
        const sh = find(b, name); if (!sh) throw new Error("シートがない: " + name);
        if (row < 1 || col < 1 || nr < 1 || nc < 1) throw new Error("範囲の始まりの行が小さすぎます");
        if (row + nr - 1 > sh.max) throw new Error("範囲がシートの行数をこえています: " + name + " " + (row + nr - 1) + ">" + sh.max);
        const out = [];
        for (let i = 0; i < nr; i++) { const src = sh.rows[row - 1 + i] || [], line = []; for (let j = 0; j < nc; j++) line.push(dec(src[col - 1 + j])); out.push(line); }
        return out;
      });
    },
    setValues(vals) {
      book(b => {
        const sh = find(b, name);
        if (row + nr - 1 > sh.max) throw new Error("範囲がシートの行数をこえています");
        if (vals.length !== nr || vals.some(v => v.length !== nc)) throw new Error("データの行数・列数が範囲と合いません");
        for (let i = 0; i < nr; i++) { const k = row - 1 + i; while (sh.rows.length <= k) sh.rows.push([]); for (let j = 0; j < nc; j++) sh.rows[k][col - 1 + j] = typed(sh, col - 1 + j, vals[i][j]); }
      }, true);
      return this;
    },
    setValue(v) { return this.setValues([[v]]); },
    setNumberFormat(f) { book(b => { const sh = find(b, name); for (let j = 0; j < nc; j++) { if (f === "@") sh.text[col - 1 + j] = 1; else delete sh.text[col - 1 + j]; } }, true); return this; },
    getRow() { return row; }
  };
}
function Sheet(name) {
  return {
    getName() { return name; },
    getSheetId() { return book(b => { const sh = find(b, name); if (!sh.id) { b.nextId = (b.nextId || 1000) + 1; sh.id = b.nextId; } return sh.id; }, true); },
    setName(n) { book(b => { if (find(b, n)) throw new Error("その名前のシートはすでに存在します"); find(b, name).name = n; }, true); name = n; return this; },
    appendRow(arr) {
      if (!Array.isArray(arr)) throw new Error("appendRow には配列を渡す");
      book(b => { const sh = find(b, name); if (!sh) throw new Error("シートがない: " + name);
        let last = sh.rows.length; while (last > 0 && !(sh.rows[last - 1] || []).some(v => v !== "" && v != null)) last--;
        sh.rows.length = last; sh.rows.push(arr.map((v, c) => typed(sh, c, v))); if (sh.rows.length > sh.max) sh.max = sh.rows.length; }, true);
      return this;
    },
    getLastRow() { return book(b => { const sh = find(b, name); let last = sh.rows.length; while (last > 0 && !(sh.rows[last - 1] || []).some(v => v !== "" && v != null)) last--; return last; }); },
    getMaxRows() { return book(b => find(b, name).max); },
    setFrozenRows(n) { book(b => { find(b, name).frozen = n; }, true); return this; },
    getRange(a, b2, c, d) {
      if (typeof a === "string") {   // 'A:D' の形だけ（列まるごと）
        const m = /^([A-Z]):([A-Z])$/.exec(a); if (!m) throw new Error("代役は A:D の形だけ分かる: " + a);
        return Range(name, 1, m[1].charCodeAt(0) - 64, 1, m[2].charCodeAt(0) - m[1].charCodeAt(0) + 1);
      }
      if (![a, b2].every(Number.isInteger) || (c != null && !Number.isInteger(c)) || (d != null && !Number.isInteger(d))) throw new Error("getRange の数が整数でない");
      return Range(name, a, b2, c == null ? 1 : c, d == null ? 1 : d);
    },
    copyTo(ss) {
      const n2 = book(b => { const sh = find(b, name); let n = name + " のコピー", k = 1; while (find(b, n)) n = name + " のコピー " + (++k);
        b.sheets.push(JSON.parse(JSON.stringify(Object.assign({}, sh, { name: n })))); return n; }, true);
      return Sheet(n2);
    }
  };
}
const SS = {
  getSheetByName(n) { return book(b => !!find(b, n)) ? Sheet(n) : null; },
  insertSheet(n) { book(b => { if (find(b, n)) throw new Error("シート名「" + n + "」はすでに存在しています。別の名前を入力してください。"); b.nextId = (b.nextId || 1000) + 1; b.sheets.push({ name: n, id: b.nextId, rows: [], max: 1000, frozen: 0, text: {} }); }, true); return Sheet(n); },
  getSheets() { return book(b => b.sheets.map(s => s.name)).map(Sheet); },
  deleteSheet(sh) { const n = sh.getName(); book(b => { const i = b.sheets.findIndex(s => s.name === n); if (i < 0) throw new Error("シートがない"); b.sheets.splice(i, 1); }, true); }
};

// ---- ロック（プロセスをまたぐ） ----
let held = false;
const LOCK = F("script.lock"), NOLOCK = process.env.GAS_NOLOCK === "1";
function tryGrab() { try { fs.mkdirSync(LOCK); held = true; return true; } catch (e) { try { if (Date.now() - fs.statSync(LOCK).mtimeMs > 120000) fs.rmdirSync(LOCK); } catch (_) {} return false; } }
const Lock = {
  waitLock(ms) { if (NOLOCK || held) return; const t0 = Date.now(); while (!tryGrab()) { if (Date.now() - t0 > ms) throw new Error("ロックのタイムアウト: 別のプロセスがロックを保持している時間が長すぎました。"); sleep(15); } },
  tryLock(ms) { try { this.waitLock(ms); return true; } catch (e) { return false; } },
  releaseLock() { if (held) { try { fs.rmdirSync(LOCK); } catch (_) {} held = false; } },
  hasLock() { return held; }
};
process.on("exit", () => Lock.releaseLock());

// ---- 設定・キャッシュ ----
const Props = {
  getProperty(k) { const v = io(() => load("props.json", {}))[k]; return v == null ? null : String(v); },
  setProperty(k, v) { io(() => { const p = load("props.json", {}); p[k] = String(v); save("props.json", p); }); return this; },
  getProperties() { return Object.assign({}, io(() => load("props.json", {}))); },
  deleteProperty(k) { io(() => { const p = load("props.json", {}); delete p[k]; save("props.json", p); }); return this; }
};
const Cache = {
  get(k) { const e = io(() => load("cache.json", {}))[k]; return e && e.exp > now() ? e.v : null; },
  put(k, v, ttl) { if (typeof v !== "string") throw new Error("キャッシュには文字だけ"); if (String(k).length > 250) throw new Error("キーが長すぎる"); io(() => { const c = load("cache.json", {}); c[k] = { v: v, exp: now() + (ttl == null ? 600 : Math.min(21600, ttl)) * 1000 }; save("cache.json", c); }); },
  remove(k) { io(() => { const c = load("cache.json", {}); delete c[k]; save("cache.json", c); }); }
};

// ---- 外への通信（AIへ）。AI_BASE があれば、行き先を代役のAIに向ける ----
function fetchOne(url, o) {
  o = o || {};
  if (o.payload != null && typeof o.payload !== "string") throw new Error("代役は文字の payload だけ分かる");
  let target = process.env.AI_BASE ? url.replace("https://api.anthropic.com", process.env.AI_BASE) : url;
  if (process.env.CONF_BASE) target = target.replace("https://aass1010.github.io/cards2/kotodama", process.env.CONF_BASE);   // 頼み方のファイルも代役から読む
  const args = ["-s", "-S", "--max-time", "120", "-X", String(o.method || "get").toUpperCase(), "-w", "\n%{http_code}"];
  if (target.indexOf("http://127.0.0.1") === 0) args.push("--noproxy", "*");
  if (o.contentType) args.push("-H", "Content-Type: " + o.contentType);
  Object.keys(o.headers || {}).forEach(k => args.push("-H", k + ": " + o.headers[k]));
  if (o.payload != null) args.push("--data-binary", "@-");
  args.push(target);
  const r = cp.spawnSync("curl", args, { input: o.payload == null ? undefined : Buffer.from(o.payload, "utf8"), encoding: "utf8", maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error("Exception: アドレスを使用できません: " + url + " (" + String(r.stderr || "").trim().slice(0, 80) + ")");
  const i = r.stdout.lastIndexOf("\n"), code = parseInt(r.stdout.slice(i + 1), 10), text = r.stdout.slice(0, i);
  if (!o.muteHttpExceptions && code >= 400) throw new Error("Exception: Request failed for " + url + " returned code " + code);
  return { getResponseCode: () => code, getContentText: () => text };
}
const UrlFetchApp = {
  fetch: fetchOne,
  fetchAll(reqs) { if (!Array.isArray(reqs)) throw new Error("fetchAll には配列"); return reqs.map(q => { if (!q || typeof q.url !== "string") throw new Error("fetchAll の中身に url がない"); return fetchOne(q.url, q); }); }
};

// ---- 時計（検査で日付を進められる） ----
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }

module.exports = {
  Date: FakeDate,
  SpreadsheetApp: { getActiveSpreadsheet: () => SS },
  LockService: { getScriptLock: () => Lock },
  PropertiesService: { getScriptProperties: () => Props },
  CacheService: { getScriptCache: () => Cache },
  UrlFetchApp: UrlFetchApp,
  ContentService: { MimeType: { JSON: "JSON", TEXT: "TEXT" }, createTextOutput(t) { return { text: String(t), mime: "TEXT", setMimeType(m) { this.mime = m; return this; }, getContent() { return this.text; } }; } },
  Utilities: {
    sleep: sleep,
    formatDate(d, tz, fmt) {
      const f = new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(d);   // 2026-12-10 23:45:01
      if (fmt === "yyyy-MM-dd") return f.slice(0, 10);
      if (fmt === "MM-dd HH:mm:ss") return f.slice(5);
      throw new Error("代役が知らない日付の形: " + fmt);
    }
  }
};
