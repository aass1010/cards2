/* 3枚ならべ：友だち対戦の通り道。札の卓（online.js の connect）と同じ作りを、名前を分けて写したもの。
   札の卓とは混ざらない：通り道は ntfy.sh の「narabe3-部屋」、試し用（?local=1）の置き場は「narabe3-log-部屋」と BroadcastChannel「narabe3-部屋」。
   知らせ：{r:部屋, u:送った画面, n:通し番号, t:種類, ...}。自分の知らせと、もう受けた知らせは無視する */
window.N3NET = (() => {
const LOCAL = new URLSearchParams(location.search).get("local") === "1";
const ME = Math.random().toString(36).slice(2, 10);   // この画面の印（開き直すと変わる）
let SEQ = 0;
const SEEN = new Set();
// warn(種類)：つながりが悪い（"net"）・きょうの上限（"cap"）を画面で知らせる
function connect(room, onMsg, warn) {
  warn = warn || (() => {});
  const handle = m => { if (!m || m.r !== room || m.u === ME) return; const k = m.u + ":" + m.n; if (SEEN.has(k)) return; SEEN.add(k); onMsg(m); };
  let closed = false, raw, shut;
  if (LOCAL) {
    // 試す用：同じブラウザの中だけでつなぐ。ntfy.sh と同じように知らせを残し、つないだとき・画面に戻ったときに取りこぼしを受け取る
    const key = "narabe3-log-" + room, rd = () => { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch (_) { return []; } };
    const from = Date.now() - 9e5;
    const feed = e => { if (closed || document.hidden || !e || !e.m) return; handle(e.m); };
    const replay = () => rd().filter(e => e.t >= from).forEach(feed);
    const bc = new BroadcastChannel("narabe3-" + room); bc.onmessage = ev => { const g = +window.N3_LAG || 0; if (g > 0) setTimeout(() => feed(ev.data), g); else feed(ev.data); };   // N3_LAG：試し用（届くまでの遅れを作る）
    setTimeout(replay, 0); document.addEventListener("visibilitychange", () => { if (!document.hidden && !closed) replay(); });
    raw = m => { if (window.N3_NOSEND) return Promise.reject(0);   // 試すときだけ「送れない」を作る
      const e = {t: Date.now(), m}; try { const log = rd().filter(x => e.t - x.t < 36e5).slice(-300); log.push(e); localStorage.setItem(key, JSON.stringify(log)); } catch (_) {} try { bc.postMessage(e); } catch (_) {} return Promise.resolve(); };
    shut = () => bc.close();
  } else {
    const base = "https://ntfy.sh/narabe3-" + room.toLowerCase();
    // つなぎ直しは1本だけ。失敗が続くときは間を倍ずつあける（1.5秒→最大60秒）
    let es = null, last = "15m", tmr = null, wait = 1500, alive = Date.now();
    const open = () => { clearTimeout(tmr); tmr = null; if (closed) return; try { if (es) es.close(); } catch (_) {} alive = Date.now();
      const me = es = new EventSource(`${base}/sse?since=${last}`);
      me.onopen = () => { if (me === es) { wait = 1500; alive = Date.now(); } };
      me.addEventListener("keepalive", () => { if (me === es) alive = Date.now(); });
      me.onmessage = e => { if (me !== es) return; wait = 1500; alive = Date.now(); try { const d = JSON.parse(e.data); if (d.event && d.event !== "message") return; if (d.id) last = d.id; handle(JSON.parse(d.message)); } catch (_) {} };
      me.onerror = () => { if (me !== es) return; try { me.close(); } catch (_) {} if (!tmr && !closed) { tmr = setTimeout(open, wait); wait = Math.min(wait * 2, 60000); } }; };
    open();
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !closed) open(); });   // 画面に戻ったら、つなぎ直して取りこぼしを受ける
    addEventListener("online", () => { if (!closed) open(); });
    const dog = setInterval(() => { if (!closed && !document.hidden && Date.now() - alive > 100000) open(); }, 15000);   // 100秒なにも来ない＝線が切れた
    raw = m => fetch(base, {method: "POST", body: JSON.stringify(m)}).then(r => { if (r.status === 429) return r.json().catch(() => null).then(j => { throw (j && (j.code === 42908 || /daily|quota/i.test(j.error || ""))) ? "cap" : 429; }); if (!r.ok) throw 0; });
    shut = () => { clearTimeout(tmr); clearInterval(dog); try { if (es) es.close(); } catch (_) {} };
  }
  // 送る：届くまで送り直す（0.8秒→最大15秒。電波が戻った・画面に戻ったら、すぐ）。once：1回だけやり直して、だめならあきらめる
  const pend = new Set();
  const send = (t, extra, once) => { if (closed) return; const m = Object.assign({r: room, u: ME, n: ++SEQ, t}, extra || {}), job = {n: 0, tmr: null};
    job.go = () => { job.tmr = null; raw(m).then(() => pend.delete(job), e => { job.n++;
      if (e === "cap" || (e === 429 && job.n >= 6)) warn("cap");
      if (closed || (once && job.n > 1)) { pend.delete(job); return; }
      if (!once && job.n >= 4 && e !== "cap") warn("net");
      pend.add(job); job.tmr = setTimeout(job.go, e === "cap" || job.n > 20 ? 60000 : e === 429 ? Math.min(6000 * job.n, 30000) : Math.min(800 * job.n, 15000)); }); };
    job.go(); };
  const kick = () => { if (closed) return; for (const j of [...pend]) if (j.tmr) { clearTimeout(j.tmr); j.go(); } };
  addEventListener("online", kick); document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
  // 閉じる前に、まだ届いていない知らせは捨てる。最後のひとこと（やめた）は、閉じたあとでも届くように直接送る
  const bye = m => { try { raw(Object.assign({r: room, u: ME, n: ++SEQ}, m)).catch(() => {}); } catch (_) {} };
  return {send, bye, close: () => { closed = true; for (const j of pend) clearTimeout(j.tmr); pend.clear(); shut(); }};
}
// 部屋の名前：6文字（まぎらわしい字は使わない）
const code6 = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
return {LOCAL, ME, connect, code6};
})();
