// 通り道（ntfy.sh）の代役。友だち対戦の検査で使う。作業場からは本物の ntfy.sh に届かないので、同じ形の入り口をここに作る。
//   node sim/toorimichi.js 8788
// まねているもの（docs.ntfy.sh/subscribe/api と publish で確かめた形）
//   POST /<通り道>            本文がそのまま知らせになる。返事は {id,time,event:"message",topic,message}
//   GET  /<通り道>/sse?since= 知らせを SSE で流す。最初に open、何もない間は keepalive。since は all／知らせのid／15m のような長さ
//   1通 4096 バイトまで。1つの回線から続けて60通まで（5秒に1通ずつ回復）。本物は1日250通
// 検査のための入り口
//   POST /ctl/reset                 全部消す
//   POST /ctl/set {down,cap,lag}    down＝つながらない／cap＝きょうの上限（429）／lag＝届くまでの遅れ（ミリ秒）
//   GET  /ctl/log?topic=            その通り道を流れた知らせ全部（中身を見ても相手の言葉が分からないことを確かめる）
//   GET  /ctl/stat                  送られた数など
const http = require("http");
const PORT = +process.argv[2] || 8788;
let LOG = {}, SUBS = {}, SET = { down: 0, cap: 0, lag: 0 }, STAT = { posts: 0, rejected: 0, sse: 0, big: 0 }, SEQ = 0;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS", "Access-Control-Allow-Headers": "*" };
const rid = () => { let s = ""; const A = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; for (let i = 0; i < 12; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
const json = (res, code, o) => { res.writeHead(code, Object.assign({ "Content-Type": "application/json" }, CORS)); res.end(JSON.stringify(o)); };
const body = req => new Promise(ok => { const c = []; req.on("data", d => c.push(d)); req.on("end", () => ok(Buffer.concat(c))); });
function sinceList(topic, since) {
  const all = LOG[topic] || [];
  if (!since || since === "all") return all.slice();
  const i = all.findIndex(m => m.id === since);
  if (i >= 0) return all.slice(i + 1);
  const d = /^(\d+)([smh])$/.exec(since);
  if (d) { const t = Date.now() / 1000 - (+d[1]) * { s: 1, m: 60, h: 3600 }[d[2]]; return all.filter(m => m.time >= t); }
  if (/^\d+$/.test(since)) return all.filter(m => m.time >= +since);
  return [];   // 知らない id：本物は「それより後」を返せないので、何も返さない
}
function closeAll() { Object.keys(SUBS).forEach(t => { SUBS[t].forEach(r => { try { r.destroy(); } catch (e) {} }); SUBS[t] = []; }); }
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x"), parts = u.pathname.split("/").filter(Boolean);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  if (parts[0] === "ctl") {
    const b = req.method === "POST" ? JSON.parse((await body(req)).toString() || "{}") : {};
    if (parts[1] === "reset") { LOG = {}; closeAll(); SET = { down: 0, cap: 0, lag: 0 }; STAT = { posts: 0, rejected: 0, sse: 0, big: 0 }; return json(res, 200, { ok: 1 }); }
    if (parts[1] === "set") { Object.assign(SET, b); if (SET.down) closeAll(); return json(res, 200, SET); }
    if (parts[1] === "log") return json(res, 200, LOG[u.searchParams.get("topic") || ""] || []);
    if (parts[1] === "stat") return json(res, 200, Object.assign({ topics: Object.keys(LOG) }, STAT));
    return json(res, 404, {});
  }
  if (SET.down) { STAT.rejected++; return req.socket.destroy(); }
  const topic = parts[0];
  if (!topic || !/^[A-Za-z0-9_-]{1,64}$/.test(topic)) return json(res, 400, { error: "bad topic" });
  if ((req.method === "POST" || req.method === "PUT") && parts.length === 1) {
    const raw = await body(req);
    if (SET.cap) { STAT.rejected++; return json(res, 429, { code: 42908, http: 429, error: "limit reached: daily message quota reached" }); }
    if (raw.length > 4096) { STAT.big++; return json(res, 413, { code: 41301, http: 413, error: "message too large" }); }
    const m = { id: rid(), time: Math.floor(Date.now() / 1000), event: "message", topic, message: raw.toString("utf8"), _n: ++SEQ };
    (LOG[topic] = LOG[topic] || []).push(m); STAT.posts++;
    const out = "data: " + JSON.stringify({ id: m.id, time: m.time, event: "message", topic, message: m.message }) + "\n\n";
    setTimeout(() => (SUBS[topic] || []).forEach(r => { try { r.write(out); } catch (e) {} }), SET.lag || 0);
    return json(res, 200, { id: m.id, time: m.time, event: "message", topic, message: m.message });
  }
  if (req.method === "GET" && parts[1] === "sse") {
    STAT.sse++;
    res.writeHead(200, Object.assign({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", "Connection": "keep-alive" }, CORS));
    res.write("event: open\ndata: " + JSON.stringify({ id: rid(), time: Math.floor(Date.now() / 1000), event: "open", topic }) + "\n\n");
    sinceList(topic, u.searchParams.get("since") || "").forEach(m => res.write("data: " + JSON.stringify({ id: m.id, time: m.time, event: "message", topic, message: m.message }) + "\n\n"));
    (SUBS[topic] = SUBS[topic] || []).push(res);
    const ka = setInterval(() => { try { res.write("event: keepalive\ndata: " + JSON.stringify({ id: rid(), time: Math.floor(Date.now() / 1000), event: "keepalive", topic }) + "\n\n"); } catch (e) {} }, 20000);
    req.on("close", () => { clearInterval(ka); SUBS[topic] = (SUBS[topic] || []).filter(r => r !== res); });
    return;
  }
  json(res, 404, { error: "not found" });
}).listen(PORT, "127.0.0.1", () => console.log("通り道の代役 http://127.0.0.1:" + PORT));
