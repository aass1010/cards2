// 受付係の代役（作業場で動かす用）。本物のGoogleにもAIにも届かない場所で、受付係のプログラムそのものを動かして確かめる。
//   /exec           … 受付係。本物と同じく、呼び出しごとに別のプロセスで uketsuke.gs を動かし、302 で返事の置き場に回す
//   /v1/messages    … AIの代役。本物のAIの決まり（公式の説明どおりの形）に合わない頼み方は、本物と同じようにはねる
//   /ctl/...        … 検査用のつまみ（AIを止める、遅くする、日付を進める、設定を入れる、シートをのぞく）
// 使い方: node sim/daiyaku.js [port]
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), cp = require("child_process"), url = require("url");
const fake = require("./fake_ai.js");
const PORT = parseInt(process.argv[2] || "8787", 10), ROOT = path.join(__dirname, "..");
const STATE = path.join(__dirname, "state-" + PORT), GAS = process.env.GAS_FILE === "real" ? path.join(ROOT, "uketsuke", "uketsuke.gs") : process.env.GAS_FILE || (fs.existsSync(path.join(__dirname, "uketsuke.test.gs")) ? path.join(__dirname, "uketsuke.test.gs") : path.join(ROOT, "uketsuke", "uketsuke.gs"));   // ふだんは検査用（手書きの図鑑の表記だけ）。GAS_FILE=real で、貼る本物（大きな図鑑の表記つき）
const KEY = "sk-ant-test-0000-ThisIsTheFakeKey-DoNotLeak";
const MODELS = ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"];
const TESTS = (() => { try { const s = fs.readFileSync(path.join(ROOT, "game", "script.js"), "utf8"); return eval(s.slice(s.indexOf("var TESTS = ") + 12, s.indexOf("];", s.indexOf("var TESTS = ")) + 1)); } catch (e) { return []; } })();
let C, AI, OUT, SERVED, CONFHITS = 0, BASEHITS = 0, TRIALHITS = 0;
function reset() {
  fs.rmSync(STATE, { recursive: true, force: true }); fs.mkdirSync(STATE, { recursive: true });
  C = { mode: "ok", delay: 0, jitter: false, lag: 0, offset: 0, nolock: false, noschema: false, noeffort: false, real: false, iodelay: 0, conf: "ok", confEdit: null, base: "" };
  CONFHITS = 0; BASEHITS = 0; TRIALHITS = 0;
  AI = []; OUT = new Map(); SERVED = [];
}
reset();
const readJson = (n, d) => { try { return JSON.parse(fs.readFileSync(path.join(STATE, n), "utf8")); } catch (e) { return d; } };
function withIo(fn) { const L = path.join(STATE, "io.lock"); for (;;) { try { fs.mkdirSync(L); break; } catch (e) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2); } } try { return fn(); } finally { fs.rmdirSync(L); } }
function body(req) { return new Promise(ok => { const a = []; req.on("data", d => a.push(d)); req.on("end", () => ok(Buffer.concat(a))); }); }
function send(res, code, obj, head) { const t = typeof obj === "string" ? obj : JSON.stringify(obj); res.writeHead(code, Object.assign({ "Content-Type": typeof obj === "string" ? "text/plain; charset=utf-8" : "application/json; charset=utf-8" }, head || {})); res.end(t); }

// ---- 受付係：呼び出しごとに別プロセス ----
function runGas(reqObj) {
  return new Promise(ok => {
    const env = Object.assign({}, process.env, { GAS_STATE: STATE, GAS_FILE: GAS, GAS_CLOCK_OFFSET_MS: String(C.offset), GAS_NOLOCK: C.nolock ? "1" : "0", GAS_IO_DELAY: String(C.iodelay || 0) });
    if (C.real) delete env.AI_BASE; else env.AI_BASE = "http://127.0.0.1:" + PORT;
    env.CONF_BASE = "http://127.0.0.1:" + PORT;
    const ch = cp.spawn(process.execPath, [path.join(__dirname, "gas_run.js")], { env });
    let o = "", e = "";
    ch.stdout.on("data", d => o += d); ch.stderr.on("data", d => e += d);
    ch.on("close", () => { let j; try { j = JSON.parse(o); } catch (_) { j = { crash: "出力が読めない: " + o.slice(0, 200) + " / " + e.slice(0, 400) }; } ok(j); });
    ch.stdin.end(JSON.stringify(reqObj));
  });
}

// ---- AIの代役：公式の説明どおりの形かを見る ----
function schemaOk(s) {
  if (!s || typeof s !== "object") return "schema がない";
  if (s.type === "object") { if (s.additionalProperties !== false) return "object には additionalProperties:false が要る"; for (const k in s.properties || {}) { const r = schemaOk(s.properties[k]); if (r) return r; } }
  if (s.type === "array") return schemaOk(s.items);
  for (const k of ["oneOf", "not", "minimum", "maximum", "minLength", "maxLength", "maxItems"]) if (k in s) return k + " は使えない";
  return "";
}
const apiErr = (res, code, type, message) => send(res, code, { type: "error", error: { type, message } });
async function aiEndpoint(req, res) {
  const raw = await body(req), h = req.headers;
  if (C.mode === "down") { req.socket.destroy(); return; }
  if (!h["x-api-key"]) return apiErr(res, 401, "authentication_error", "x-api-key header is required");
  if (h["x-api-key"] !== KEY) return apiErr(res, 401, "authentication_error", "invalid x-api-key");
  if (h["anthropic-version"] !== "2026-10-21" && h["anthropic-version"] !== "2023-06-01") return apiErr(res, 400, "invalid_request_error", "anthropic-version: header is required");
  if (!/application\/json/.test(h["content-type"] || "")) return apiErr(res, 400, "invalid_request_error", "content-type must be application/json");
  let b; try { b = JSON.parse(raw.toString("utf8")); } catch (e) { return apiErr(res, 400, "invalid_request_error", "body is not valid JSON"); }
  if (/[^\x00-\x7f]/.test(raw.toString("latin1")) && raw.toString("utf8").includes("�")) return apiErr(res, 400, "invalid_request_error", "body is not valid UTF-8");
  for (const k of ["temperature", "top_p", "top_k"]) if (k in b && h["anthropic-version"] === "2026-10-21") return apiErr(res, 400, "invalid_request_error", k + " is not supported in this API version");
  const allow = ["model", "max_tokens", "messages", "output_config", "system", "metadata", "stop_sequences", "stream"];
  for (const k in b) if (!allow.includes(k)) return apiErr(res, 400, "invalid_request_error", k + ": Extra inputs are not permitted");
  if (typeof b.model !== "string") return apiErr(res, 400, "invalid_request_error", "model: Field required");
  if (!MODELS.includes(b.model)) return apiErr(res, 404, "not_found_error", "model: " + b.model);
  if (!Number.isInteger(b.max_tokens) || b.max_tokens < 1) return apiErr(res, 400, "invalid_request_error", "max_tokens: Field required");
  const m0 = Array.isArray(b.messages) && b.messages[0];
  if (!m0 || m0.role !== "user" || typeof m0.content !== "string" || !m0.content) return apiErr(res, 400, "invalid_request_error", "messages: first message must be a non-empty user message");
  if (b.messages[b.messages.length - 1].role === "assistant") return apiErr(res, 400, "invalid_request_error", "This model does not support assistant message prefill");
  const oc = b.output_config || {}, hasSchema = !!oc.format, eff = oc.effort || "";
  const rr = (/読み: 「(.+?)」/.exec(m0.content) || [])[1] || "";
  for (const k in oc) if (k !== "format" && k !== "effort") return apiErr(res, 400, "invalid_request_error", "output_config." + k + ": Extra inputs are not permitted");
  if (b.output_config && !hasSchema && !eff) return apiErr(res, 400, "invalid_request_error", "output_config: empty");
  if (eff) {
    if (!["low", "medium", "high", "xhigh", "max"].includes(eff)) return apiErr(res, 400, "invalid_request_error", "output_config.effort: invalid value");
    if (C.noeffort) { AI.push({ t: Date.now(), model: b.model, r: rr, schema: hasSchema, effort: eff, rejected: true }); return apiErr(res, 400, "invalid_request_error", "output_config.effort: not supported (検査用)"); }
  }
  if (hasSchema) {
    const f = oc.format;
    if (C.noschema) { AI.push({ t: Date.now(), model: b.model, r: rr, schema: true, effort: eff, rejected: true }); return apiErr(res, 400, "invalid_request_error", "output_config.format: not supported (検査用)"); }
    const need = ["name", "part", "yomi", "emoji", "genre", "hp", "atk", "ue", "gloss", "note", "kind"], it = f.schema && f.schema.properties && f.schema.properties.list && f.schema.properties.list.items;
    if (!it || need.some(k => !(it.required || []).includes(k) || !it.properties[k])) return apiErr(res, 400, "invalid_request_error", "schema: required と properties が合っていない");
    if (!f || f.type !== "json_schema") return apiErr(res, 400, "invalid_request_error", "output_config.format.type must be json_schema");
    const bad = schemaOk(f.schema); if (bad) return apiErr(res, 400, "invalid_request_error", "output_config.format.schema: " + bad);
  }
  const p = m0.content, r = (/読み: 「(.+?)」/.exec(p) || [])[1] || "", deep = p.includes("これは調べ直しです"), known = ((/すでに図鑑にあるもの: (.+?)。これと同じ/.exec(p) || [])[1] || "");
  const smart = b.model !== "claude-haiku-5-5", isCheck = p.includes("とだけ答えてください");
  if (!isCheck && (p.includes("<<") || !p.includes("note（ひとこと）") || !p.includes("part"))) return apiErr(res, 400, "invalid_request_error", "頼み方の文章に、うめ残しがある／新しい頼み方でない");
  AI.push({ t: Date.now(), model: b.model, r: isCheck ? "(check)" : r, deep, known, schema: hasSchema, effort: eff, max: b.max_tokens, marker: p.includes("★検査用の目印★"), nobasu: p.includes("のばす音の特例"), ue: p.includes("ue（950の上の段）"), trial: p.includes("★ためしの目印★") });
  if (C.mode === "429") return apiErr(res, 429, "rate_limit_error", "rate limited");
  if (C.mode === "500") return apiErr(res, 529, "overloaded_error", "Overloaded");
  if (C.mode === "credit") return apiErr(res, 400, "invalid_request_error", "Your credit balance is too low to access the Anthropic API.");
  if (C.delay) await new Promise(ok => setTimeout(ok, C.delay));
  let text, stop = "end_turn";
  if (isCheck) text = '{"ok":true}';
  else text = JSON.stringify(fake.judge(r, deep, smart, C.jitter, known === 'なし' ? TESTS : []));
  if (C.mode === "garbage") text = "すみません、うまく答えられません。";
  if (C.mode === "truncate") { text = text.slice(0, Math.max(8, Math.floor(text.length / 2))); stop = "max_tokens"; }
  if (C.mode === "fence" || (!hasSchema && !isCheck && C.mode === "ok" && C.fenceNoSchema)) text = "はい、判定します。\n```json\n" + text + "\n```\nいかがでしょうか。";
  if (C.mode === "refusal") { stop = "refusal"; text = ""; }
  const content = []; if (C.mode === "thinking") content.push({ type: "thinking", thinking: "考え中…{\"list\":[]}", signature: "x" });
  if (text) content.push({ type: "text", text });
  send(res, 200, { id: "msg_fake", type: "message", role: "assistant", model: b.model, content, stop_reason: stop, stop_sequence: null,
    usage: { input_tokens: Math.ceil(p.length * 1.15), output_tokens: Math.ceil(text.length * 0.8), cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } });
}

http.createServer(async (req, res) => {
  const u = url.parse(req.url, true), CORS = { "Access-Control-Allow-Origin": "*" };
  try {
    if (u.pathname === "/exec") {
      if (req.method === "OPTIONS") return send(res, 405, "Method Not Allowed");   // 本物も、前もっての問い合わせ（preflight）には答えない
      const raw = req.method === "POST" ? (await body(req)).toString("utf8") : "";
      if (C.lag) await new Promise(ok => setTimeout(ok, C.lag));
      const r = await runGas({ method: req.method, body: raw, query: u.query });
      if (r.crash) { SERVED.push("CRASH " + r.crash); return send(res, 500, "<html>エラー: スクリプトが完了しましたが、何も返されませんでした。</html>", { "Content-Type": "text/html; charset=utf-8" }); }
      const id = Math.random().toString(36).slice(2); OUT.set(id, r);
      res.writeHead(302, Object.assign({ Location: "http://127.0.0.1:" + PORT + "/echo?id=" + id }, CORS)); return res.end();
    }
    if (u.pathname === "/echo") {
      const r = OUT.get(u.query.id); if (!r) return send(res, 404, "not found");
      SERVED.push(r.text);
      res.writeHead(200, Object.assign({ "Content-Type": (r.mime === "JSON" ? "application/json" : "text/plain") + "; charset=utf-8" }, CORS)); return res.end(r.text);
    }
    if (u.pathname === "/v1/messages" && req.method === "POST") return aiEndpoint(req, res);
    if (u.pathname === "/hakaru.json") {   // 測る読みの一覧（第5版）
      if (C.hakaru === "down") return send(res, 404, "not found");
      return send(res, 200, C.hakaruList ? { v: 1, ys: C.hakaruList } : JSON.parse(fs.readFileSync(path.join(ROOT, "uketsuke", "hakaru.json"), "utf8")));
    }
    if (u.pathname === "/prompt5_tameshi.json") {   // ためしの頼み方（第5版。測る時だけ読む）
      TRIALHITS++;
      if (C.trial === "down") return send(res, 404, "not found");
      if (C.trial === "broken") return send(res, 200, { judge: ["こわれた頼み方"] });
      const j = JSON.parse(fs.readFileSync(path.join(ROOT, "uketsuke", "prompt5_tameshi.json"), "utf8"));
      if (C.trialEdit) Object.assign(j, C.trialEdit);
      return send(res, 200, j);
    }
    if (u.pathname === "/prompt.json") return send(res, 404, "not found");   // 第4版までの頼み方。第5版は読まない（読みに来たら、検査で気づけるように 404）
    if (u.pathname === "/prompt5.json") {   // GitHubに置く「頼み方のファイル」の代わり
      CONFHITS++;
      if (C.conf === "down") return send(res, 404, "not found");
      if (C.conf === "broken") return send(res, 200, "{これはこわれたJSON");
      const j = JSON.parse(fs.readFileSync(path.join(ROOT, "uketsuke", "prompt5.json"), "utf8"));
      if (C.conf === "nomarker") j.judge = j.judge.filter(x => x.indexOf("<<known>>") < 0);
      if (C.confEdit) Object.assign(j, C.confEdit);
      return send(res, 200, j);
    }
    if (u.pathname.indexOf("/base/") === 0) {   // GitHubに置く「図鑑の表記の一覧」の代わり。手書きの図鑑だけの受付係（検査用）では、ふだんは「読めない」ことにして、内蔵の一覧で動かす
      BASEHITS++;
      const mode = C.base || (process.env.GAS_FILE === "real" ? "ok" : "down");
      if (mode === "down") return send(res, 404, "not found");
      if (mode === "broken") return send(res, 200, "{これはこわれたJSON");
      const f = path.join(ROOT, "game", "dist", "base", path.basename(u.pathname));
      if (!/^[0-9a-f]{4,5}\.json$/.test(path.basename(u.pathname)) || !fs.existsSync(f)) return send(res, 404, "not found");
      return send(res, 200, fs.readFileSync(f, "utf8"));
    }
    if (u.pathname === "/ctl/reset") { reset(); return send(res, 200, { ok: 1 }); }
    if (u.pathname === "/ctl/set") { Object.assign(C, JSON.parse((await body(req)).toString("utf8"))); return send(res, 200, C); }
    if (u.pathname === "/ctl/prop") { const o = JSON.parse((await body(req)).toString("utf8")); withIo(() => { const p = readJson("props.json", {}); for (const k in o) { if (o[k] === null) delete p[k]; else p[k] = String(o[k]); } fs.writeFileSync(path.join(STATE, "props.json"), JSON.stringify(p)); }); return send(res, 200, { ok: 1 }); }
    if (u.pathname === "/ctl/append") {   // 人がシートに手で1行足す、のまね
      const o = JSON.parse((await body(req)).toString("utf8"));
      withIo(() => { const b = readJson("book.json", { sheets: [] }); const sh = b.sheets.find(s => s.name === o.sheet); sh.rows.push(o.row); if (sh.rows.length > sh.max) sh.max = sh.rows.length; fs.writeFileSync(path.join(STATE, "book.json"), JSON.stringify(b)); });
      return send(res, 200, { ok: 1 });
    }
    if (u.pathname === "/ctl/state") return send(res, 200, { ai: AI, served: SERVED, book: readJson("book.json", null), props: readJson("props.json", {}), key: KEY, conf: C, confHits: CONFHITS, trialHits: TRIALHITS, baseHits: BASEHITS });
    send(res, 404, "not found");
  } catch (e) { send(res, 500, "代役のエラー: " + (e && e.stack || e)); }
}).listen(PORT, "127.0.0.1", () => console.log("代役が動いています: http://127.0.0.1:" + PORT + "/exec  （鍵の見本: " + KEY.slice(0, 12) + "…）"));
