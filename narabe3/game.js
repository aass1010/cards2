/* 3枚ならべ：画面と演出。ルールと数値は rules.js（試作の写し）だけを使い、ここでは変えない */
{
const APP_VER = "2.0";
const R = window.R3;
const S = window.FUDA_SND || {se() {}, bgm() {}, jingle() {}, toggle() { return false; }, isOn() { return false; }};
const {PERMS, PIDX, SW, mult, f1, LIMIT, ROUNDS, FLIP_GAP, BEEPS, K} = R;
const A = a => R.abil(a) || R.AB.none;   // 札の素質（v1.9：問題ごとに部品の組み合わせ。rules.js の abil）
const $ = s => document.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const se = n => { try { S.se(n); } catch (e) {} };
const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
$("#ver").textContent = "v" + APP_VER;

// ---------- 札を描く ----------
// 札に書く素質の言葉：置く場所で働く素質＝「〇番なら」＋「どの札に何が起きるか」。となりに働く素質＝「どの札に何が起きるか」だけ。素質なし＝何も書かない
const sayHTML = a => { const w = A(a).say; return !w ? "" : `<span class="say ${A(a).k}">${w[0] ? `<b>${w[0]}</b>` : ""}<span>${w[1]}</span></span>`; };
const faceHTML = c => `<span class="no">${c.n}</span><span class="art" aria-hidden="true"></span>${sayHTML(c.a)}`;
function setFace(el, c) { el.className = `card ${A(c.a).k}`; el.innerHTML = faceHTML(c); el.setAttribute("aria-label", `${c.n}。${A(c.a).long}`); }
function rowHTML(P, order, o = {}) {
  return order.map((ci, k) => `<div class="card ${o.back ? "back" : A(P.cards[ci].a).k}" data-c="${ci}"${o.back ? ` aria-label="裏向きの札"` : ` aria-label="${P.cards[ci].n}。${A(P.cards[ci].a).long}"`}>${o.back ? "" : faceHTML(P.cards[ci])}</div>`
    + (k < 2 ? `<span class="sign${o.signs ? " on" : ""}">${P.signs[k]}</span>` : "")).join("");
}
function tableHTML(extra) {
  return `<div class="labels"><span>1番</span><i></i><span>2番</span><i></i><span>3番</span></div><div class="row"></div>${extra ? `<div class="fx"></div><p class="stepl"></p><div class="score"></div>` : ""}`;
}
function placeGroup(row, br, draw) {
  row.querySelectorAll(".grp").forEach(g => g.remove());
  if (!br) return;
  const cards = row.querySelectorAll(":scope > .pk, :scope > .card"), a = cards[br[0]], b = cards[br[1]]; if (!a || !b) return;
  const g = document.createElement("span"); g.className = "grp" + (draw ? " draw" : "");
  const rr = row.getBoundingClientRect(), ar = a.getBoundingClientRect(), brr = b.getBoundingClientRect();
  g.style.left = (ar.left - rr.left - 8) + "px"; g.style.width = (brr.right - ar.left + 16) + "px"; row.appendChild(g);
}
// 並びを変えて描き直す。前の位置から、すべって動いて見えるようにする
function moveRow(row, P, order, o = {}) {
  const before = new Map($$(".card", row).map(el => [el.dataset.c, el.getBoundingClientRect()]));
  row.innerHTML = rowHTML(P, order, Object.assign({signs: true}, o));
  placeGroup(row, P.br, false);
  if (reduced()) return;
  $$(".card", row).forEach(el => { const r0 = before.get(el.dataset.c), r1 = el.getBoundingClientRect();
    if (!r0 || (r0.left === r1.left && r0.top === r1.top)) return;
    el.animate([{transform: `translate(${r0.left - r1.left}px,${r0.top - r1.top}px)`}, {transform: "none"}], {duration: o.dur || 260, easing: "ease-out"}); });
}
function show(id) { $$(".view").forEach(v => v.classList.toggle("on", v.id === id)); window.scrollTo(0, 0);
  const ub = document.getElementById("updBar"); if (ub) ub.hidden = !(ub.dataset.on === "1" && id === "vTitle"); }   // 「新しい版があります」はタイトルでだけ
// 素質の一覧
const PARTS = [["1.me.x3", "「〇番なら」：その場所に置いたときだけ働く"], ["2.3.+5", "「〇番の札」：その場所の札に働く"], ["*.R.x2", "「右の札」「左の札」：どこに置いても、となりの札に働く"], ["none", "素質なし（そのかわり数が大きい）"]];
const lgHTML = a => `<span class="lg">${a === "none" ? `<span class="say plain"><span>（何も書いていない）</span></span>` : sayHTML(a)}</span>`;
function abListFill() {
  const P = probs[qi], open = P && $("#vPlay").classList.contains("on");
  const seen = open ? [...slots.filter(x => x !== null), ...hand.filter((x, j) => x !== null && faceUp[j])] : [];   // この問題で表になっている札（卓の1番から、次に手元の左から）
  $("#abNow").hidden = !seen.length; $("#abList").hidden = !!seen.length; $("#abNum").hidden = !!seen.length;   // 勝負中は、この問題の札だけ（部品の説明はタイトルの一覧で）
  $("#abNowList").innerHTML = seen.map(ci => lgHTML(P.cards[ci].a) + `<span>${esc(A(P.cards[ci].a).long)}</span>`).join("");
  $("#abList").innerHTML = PARTS.map(([a, t]) => lgHTML(a) + `<span>${t}</span>`).join("");
}

// ---------- 見本の問題（依頼書 8.1 の例1） ----------
const DEMO = (() => { const P = {cards: [{n: 1, a: "1.me.x3"}, {n: 7, a: "2.me.x2"}, {n: 6, a: "*.L.x2"}], signs: ["×", "+"], br: null};
  P.sc = R.table(P); P.B = Math.max(...P.sc); P.best = P.sc.indexOf(P.B); return P; })();
$("#tDemo").innerHTML = tableHTML(false);
$("#tDemo .row").innerHTML = rowHTML(DEMO, [0, 1, 2], {signs: true});

// ---------- 設定 ----------
let level = 1;
function setLevel(v) { level = v; $$("#lvSeg button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.lv === v))); try { localStorage.setItem("narabe3-lv", v); } catch (e) {} }
try { const s = localStorage.getItem("narabe3-lv"); if (s !== null && [0, 1, 2].includes(+s)) level = +s; } catch (e) {}
setLevel(level);
function sndLabel() { const on = S.isOn(); $("#sndBtn").textContent = on ? "音：オン" : "音：オフ"; $("#sndBtn").setAttribute("aria-pressed", String(on)); }
sndLabel();
$("#sndBtn").addEventListener("click", () => { S.toggle(); sndLabel(); });
$("#lvSeg").addEventListener("click", ev => { const b = ev.target.closest("button"); if (b) { setLevel(+b.dataset.lv); se("tap"); } });
S.bgm("lobby");

// ---------- 勝負 ----------
let forced = null, probs = [], qi = 0, totals = [0, 0], log = [], wins = [];
let t0 = 0, raf = 0, playing = false, myHist = [], cpu = null, cpuShown = false, mine = null, timers = [], waitIv = 0;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const elapsed = () => (performance.now() - t0) / 1000;
const pScore = (P, i, t) => Math.max(0, P.sc[i]) / P.B * mult(t) * 100;
const rank = (P, i) => 1 + P.sc.filter(v => v > P.sc[i]).length;
const tPlay = $("#tPlay"); tPlay.innerHTML = tableHTML(false);
const pRow = $("#tPlay .row");

function pipsHTML(cur, n = wins.length) { return Array.from({length: ROUNDS}, (_, k) => `<i class="${k < n ? (wins[k] ? "w" : "l") : k === cur ? "cur" : ""}"></i>`).join(""); }
function stopAll() { timers.forEach(clearTimeout); timers = []; playing = false; cancelAnimationFrame(raf); clearInterval(waitIv); runId++; }
function startMatch() {
  if (FR) return;
  beginMatch(R.genMatch());
}
function beginMatch(ps) {
  stopAll(); S.bgm(null);
  probs = ps; qi = 0; totals = [0, 0]; log = []; wins = [];
  if (forced && !FR) { probs[0] = forced; forced = null; }   // 確かめ用（ふだんは使わない）
  opNames();
  startProblem();
}
// 相手の呼び名：CPU戦は「CPU」、友だち対戦は「友だち」
let FR = null;   // 友だち対戦のようす（下の「友だち対戦」を見る）。CPU戦のときは null
const OP = () => FR ? "友だち" : "CPU";
function opNames() { $("#opLab").textContent = OP(); $("#fOpTh").textContent = OP(); $("#cQuit").hidden = !FR; }
function setClock(t, label) {
  const m = mult(t), late = m < 0.86;
  const el = $("#mult"); el.textContent = label || "×" + m.toFixed(2); el.classList.toggle("late", !label && late);
  const bi = $("#barI"); bi.style.width = ((m - R.FLOOR) / (1 - R.FLOOR) * 100) + "%"; bi.classList.toggle("late", late);
  $("#sec").textContent = Math.floor(t) + "秒";
}
// ---- テーブルのポケットと手元（v1.3）----
// slots[k]：k番のポケットに入っている札（なければ null）。hand[j]：手元の j 番目の札（なければ null）
// 手元のはじめの並びは、問題の「最初の弱い並び」。左から順にはめると、その弱い並びになる
let slots = [null, null, null], hand = [0, 1, 2], faceUp = [false, false, false], signsOn = false;
const tray = $("#tray");
const oneCard = (P, ci, back) => `<div class="card ${back ? "back" : A(P.cards[ci].a).k}" data-c="${ci}" aria-label="${back ? "裏向きの札" : `${P.cards[ci].n}。${esc(A(P.cards[ci].a).long)}`}">${back ? "" : faceHTML(P.cards[ci])}</div>`;
const full = () => slots.every(x => x !== null);
const nowIdx = () => full() ? PIDX.get(slots.join("")) : -1;
function renderPlay(P, anim) {
  const before = anim && !reduced() ? new Map($$(".card", $("#vPlay")).map(el => [el.dataset.c, el.getBoundingClientRect()])) : null;
  pRow.innerHTML = [0, 1, 2].map(k => `<div class="pk${slots[k] === null ? "" : " full"}" data-slot="${k}">${slots[k] === null ? "" : oneCard(P, slots[k], false)}</div>`
    + (k < 2 ? `<span class="sign${signsOn ? " on" : ""}">${P.signs[k]}</span>` : "")).join("");
  tray.innerHTML = [0, 1, 2].map(j => `<div class="hs${hand[j] === null ? "" : " full"}" data-hand="${j}">${hand[j] === null ? "" : oneCard(P, hand[j], !faceUp[j])}</div>`).join("");
  if (signsOn) placeGroup(pRow, P.br, false);
  if (before) $$(".card", $("#vPlay")).forEach(el => { const r0 = before.get(el.dataset.c), r1 = el.getBoundingClientRect();
    if (!r0 || (r0.left === r1.left && r0.top === r1.top)) return;
    el.animate([{transform: `translate(${r0.left - r1.left}px,${r0.top - r1.top}px)`}, {transform: "none"}], {duration: 220, easing: "ease-out"}); });
}
function playHint() {
  if (!playing) return;
  $("#hint").textContent = full() ? "札どうしの入れかえもできる。決まったら回答" : "手元の札を、上のポケットへドラッグ";
  $("#ansBtn").disabled = !full();
}
// 開始の合図（v1.8）：卓のまん中（2番のポケット）に、大きく 3・2・1 → スタート！。式の記号と手元の札は隠さない
let goWall = 0;   // スタートした時刻（試し用：2人が同時に始まったかを見る）
function bigCount(txt, go) {
  $$(".cdn", tPlay).forEach(e => e.remove());
  const pk = pRow.querySelectorAll(".pk")[1]; if (!pk) return;
  const tr = tPlay.getBoundingClientRect(), r = pk.getBoundingClientRect();
  const el = document.createElement("span"); el.className = "cdn" + (go ? " go" : ""); el.textContent = txt; el.setAttribute("aria-hidden", "true");
  el.style.left = (r.left - tr.left + r.width / 2) + "px"; el.style.top = (r.top - tr.top + r.height / 2) + "px";
  let box = tPlay.querySelector(".cdbox"); if (!box) { box = document.createElement("span"); box.className = "cdbox"; tPlay.appendChild(box); }   // 卓の中に閉じこめる（大きく飛び出しても、画面が横にはみ出さない）
  box.appendChild(el); setTimeout(() => el.remove(), go ? 800 : 900);
}
function startProblem() {
  stopAll();
  const P = probs[qi];
  slots = [null, null, null]; hand = PERMS[P.start].slice(); faceUp = [false, false, false]; signsOn = false;
  myHist = []; mine = null; cpuShown = false;
  cpu = FR ? frAns(qi) : R.planCpu(P, level);   // 友だち対戦：友だちの回答（まだなら null。届いたら入る）
  $("#qNo").textContent = qi + 1; $("#pips").innerHTML = pipsHTML(qi);
  $("#totMe").textContent = f1(totals[0]); $("#totOp").textContent = f1(totals[1]);
  const chip = $("#opChip"); chip.textContent = OP() + " 準備中"; chip.classList.remove("done");
  if (FR && cpu) { cpuShown = true; chip.textContent = OP() + " 回答ずみ"; chip.classList.add("done"); }
  $("#vPlay").classList.remove("playing"); pRow.classList.remove("locked");
  $("#wait").classList.remove("on"); $("#trayw").style.display = ""; $("#actRow").style.display = ""; $("#ansBtn").disabled = true; setClock(0, "×1.00");
  renderPlay(P, false);
  $("#hint").textContent = "先に式が出ます。";
  show("vPlay");
  // 見せる順番：先に式（空のポケットの間）→ 手元の札が左から3秒ごとに表になる → ピッ・ピッ・ピッ → ポーン
  // 最後の札が表になる時刻（8.2秒）とスタート（12秒）は v1.1 までと同じ
  const SIGN_AT = 700, FLIP_AT = 2200, t1 = FLIP_AT + 2 * FLIP_GAP;
  // 1) ポケットの間に記号が置かれる（かっこもここ）
  later(() => {
    signsOn = true;
    $$(".sign", pRow).forEach((s, k) => { s.classList.add("on", "drop"); s.style.animationDelay = (k * 90) + "ms"; });
    placeGroup(pRow, P.br, true); se("tok"); setTimeout(() => se("tok"), 90);
    $("#hint").textContent = "手元の札が、左から順に表になります";
  }, SIGN_AT);
  // 2) 手元の札が左から3秒ごとに表になる。札の位置は動かない
  [0, 1, 2].forEach(k => later(() => {
    faceUp[k] = true;
    const el = $$(".card", tray)[k], c = P.cards[hand[k]];
    if (reduced()) setFace(el, c);
    else el.animate([{transform: "perspective(700px) rotateY(0) translateY(0)"}, {transform: "perspective(700px) rotateY(90deg) translateY(-6px)"}], {duration: 170, easing: "ease-in"})
      .onfinish = () => { setFace(el, c); el.animate([{transform: "perspective(700px) rotateY(-90deg) translateY(-6px)"}, {transform: "none"}], {duration: 230, easing: "ease-out"}); };
    setTimeout(() => el.querySelector(".say")?.classList.add("new"), reduced() ? 0 : 180);
    se("turn" + k);
    if (k === 2) $("#hint").textContent = "合図まで札は動かせません。";
  }, FLIP_AT + k * FLIP_GAP));
  // 3) ピッ・ピッ・ピッ（9・10・11秒）、4) ポーンでスタート（12秒）
  for (let k = 0; k < BEEPS; k++) later(() => { setClock(0, String(BEEPS - k)); const m = $("#mult"); m.classList.remove("cd"); void m.offsetWidth; m.classList.add("cd"); se("pi"); bigCount(String(BEEPS - k), false); vib(15); }, t1 + 800 + k * 1000);
  later(() => {
    se("go"); bigCount("スタート！", true); vib(40); playing = true; t0 = performance.now(); goWall = Date.now(); myHist = [[0, -1]];   // -1 ＝ ポケットがまだ空いている（点が決まらない）
    $("#vPlay").classList.add("playing"); if (!cpuShown) chip.textContent = OP() + " 考え中";
    tPlay.classList.remove("go"); void tPlay.offsetWidth; tPlay.classList.add("go");
    playHint();
    raf = requestAnimationFrame(tick);
  }, t1 + 800 + BEEPS * 1000);
}
function cpuAnswered() { cpuShown = true; const c = $("#opChip"); c.textContent = OP() + " 回答ずみ"; c.classList.add("done");
  if (FR && !mine) { se("stamp"); vib(30); const b = $("#opBan"); b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); clearTimeout(b.tm); b.tm = setTimeout(() => b.classList.remove("on"), 1800); }   // 友だちが先に答えた：大きく知らせる（さわっても止まらない・札は動かせる）
  else se("notice"); }
function tick() {
  if (!playing) return;
  const t = elapsed(); setClock(t);
  if (!FR && !cpuShown && t >= cpu.t) cpuAnswered();
  if (t >= LIMIT) { submit(LIMIT); return; }
  raf = requestAnimationFrame(tick);
}
// 動かす：どこからどこへでも「入れかえ」。行き先が空なら、ただ動くだけ
const zoneOf = el => { const z = el && el.closest("#tPlay .pk, #tray .hs"); return z ? (z.classList.contains("pk") ? ["pk", +z.dataset.slot] : ["hs", +z.dataset.hand]) : null; };
const getZ = z => z[0] === "pk" ? slots[z[1]] : hand[z[1]];
const setZ = (z, v) => { if (z[0] === "pk") slots[z[1]] = v; else hand[z[1]] = v; };
function moveCard(from, to) {
  const P = probs[qi], a = getZ(from), b = getZ(to);
  setZ(from, b); setZ(to, a);
  renderPlay(P, true);
  myHist.push([elapsed(), nowIdx()]);
  playHint(); se("swap"); vib(8);
}
// ドラッグだけで動く。タップでは動かない
let drag = null;
$("#vPlay").addEventListener("pointerdown", ev => {
  if (!playing) return;
  const c = ev.target.closest("#tPlay .card, #tray .card"); if (!c) return;
  ev.preventDefault();
  const r = c.getBoundingClientRect();
  drag = {el: c, from: zoneOf(c), dx: ev.clientX - r.left, dy: ev.clientY - r.top, ghost: c.cloneNode(true)};
  drag.ghost.classList.add("ghost"); drag.ghost.style.width = r.width + "px"; drag.ghost.style.left = r.left + "px"; drag.ghost.style.top = r.top + "px";
  document.body.appendChild(drag.ghost); c.classList.add("dim"); se("lift");
});
const zoneAt = (x, y) => { const z = document.elementFromPoint(x, y)?.closest("#tPlay .pk, #tray .hs"); if (!z || !drag) return null; const zz = zoneOf(z); return zz[0] === drag.from[0] && zz[1] === drag.from[1] ? null : z; };
document.addEventListener("pointermove", ev => {
  if (!drag) return;
  drag.ghost.style.left = (ev.clientX - drag.dx) + "px"; drag.ghost.style.top = (ev.clientY - drag.dy) + "px";
  $$("#tPlay .pk, #tray .hs").forEach(el => el.classList.remove("hot"));
  const z = zoneAt(ev.clientX, ev.clientY); if (z) z.classList.add("hot");
});
function endDrag(ev, cancel) {
  if (!drag) return;
  const z = !cancel && playing ? zoneAt(ev.clientX, ev.clientY) : null, d = drag; drag = null; d.ghost.remove(); d.el.classList.remove("dim");
  $$("#tPlay .pk, #tray .hs").forEach(el => el.classList.remove("hot"));
  if (z) moveCard(d.from, zoneOf(z));
}
document.addEventListener("pointerup", ev => endDrag(ev, false));
document.addEventListener("pointercancel", ev => endDrag(ev, true));
$("#ansBtn").addEventListener("click", () => { if (playing && full()) submit(Math.min(LIMIT, elapsed())); });
function submit(t) {
  playing = false; cancelAnimationFrame(raf); $("#vPlay").classList.remove("playing"); $("#ansBtn").disabled = true;
  if (drag) { drag.ghost.remove(); drag.el.classList.remove("dim"); drag = null; }
  // 50秒たってポケットが空いていたら、手元の札を左から順に、空いたポケットへ入れる
  if (!full()) {
    const rest = hand.filter(x => x !== null);
    slots = slots.map(x => x !== null ? x : rest.shift()); hand = [null, null, null];
    renderPlay(probs[qi], true); myHist.push([t, nowIdx()]);
  }
  mine = {t, i: nowIdx()};
  setClock(t); se("lock"); vib(12);
  pRow.classList.add("locked"); const st = document.createElement("span"); st.className = "lock"; st.textContent = "回答ずみ"; pRow.appendChild(st);
  $("#trayw").style.display = "none"; $("#hint").textContent = "";
  if (FR) { frSend("ans", {q: qi, i: mine.i, tm: mine.t}); frWait(t); return; }
  if (t >= cpu.t) { if (!cpuShown) cpuAnswered(); $("#actRow").style.display = "none"; later(finishProblem, 700); return; }
  $("#actRow").style.display = "none";
  const w = $("#wait"); w.classList.add("on");
  w.innerHTML = `<p class="big">回答しました（${f1(t)}秒）</p><p class="lead">点は答え合わせまでひみつ。</p><p>CPUを待っています… CPUの倍率 <b id="wt">×${mult(t).toFixed(2)}</b></p><button class="btn sub" id="ffWait">早送り</button>`;
  waitIv = setInterval(() => { const tt = elapsed(), el = $("#wt"); if (el) el.textContent = `×${mult(tt).toFixed(2)}`; if (tt >= cpu.t) { clearInterval(waitIv); cpuAnswered(); later(finishProblem, 600); } }, 100);
  $("#ffWait").addEventListener("click", () => { clearInterval(waitIv); if (!cpuShown) cpuAnswered(); later(finishProblem, 300); });
}

// ---------- 答え合わせ ----------
const tCheck = $("#tCheck");
const tHow = $("#tHow"); tHow.classList.add("duo");
tHow.innerHTML = `<div class="labels" id="hLabels"><span>1番</span><i></i><span>2番</span><i></i><span>3番</span></div><div class="side" id="sHow"><div class="who2"><b class="nm"></b><small class="tm"></small></div><div class="row"></div><div class="res fx"></div></div>`;
let runId = 0, ff = 1, spd = 1, skipping = false, sleepers = [];
function sleep(ms) { return new Promise(res => { if (skipping) return res(); const s = {res}; s.id = setTimeout(() => { sleepers = sleepers.filter(x => x !== s); res(); }, ms / (ff * spd)); sleepers.push(s); }); }
function wakeAll() { sleepers.forEach(s => { clearTimeout(s.id); s.res(); }); sleepers = []; }
const D = ms => ms / (ff * spd);
function setNo(card, val, kind) {
  const no = card.querySelector(".no"); no.textContent = val; no.classList.remove("cs", "cn"); no.classList.add(kind === "near" ? "cn" : "cs");
  if (!reduced() && !skipping) no.animate([{transform: "scale(1.7)"}, {transform: "none"}], {duration: D(320), easing: "ease-out"});
}
// 式を、かっこ → かけ算 → 足し算・引き算の順にまとめる手順（答えは R.formula と必ず同じになる。違えば手順は使わない）
function reduceSteps(vals, signs, br) {
  let tk = []; vals.forEach((x, k) => { if (br && k === br[0]) tk.push({t: "("}); tk.push({t: "n", v: x}); if (br && k === br[1]) tk.push({t: ")"}); if (k < vals.length - 1) tk.push({t: "op", v: signs[k]}); });
  const start = tk.slice(), list = [], ap = (a, op, b) => op === "×" ? a * b : op === "+" ? a + b : a - b;
  const step = (i0, i1, v) => { const before = tk.slice(); tk = tk.slice(0, i0).concat([{t: "n", v, fresh: true}], tk.slice(i1 + 1)); list.push({before, span: [i0, i1], after: tk.slice(), at: i0}); };
  if (br) { const i0 = tk.findIndex(x => x.t === "("), i1 = tk.findIndex(x => x.t === ")"), inner = tk.slice(i0 + 1, i1);
    step(i0, i1, R.flat(inner.filter(x => x.t === "n").map(x => x.v), inner.filter(x => x.t === "op").map(x => x.v))); }
  for (;;) { const k = tk.findIndex(x => x.t === "op" && x.v === "×"); if (k < 0) break; step(k - 1, k + 1, tk[k - 1].v * tk[k + 1].v); }
  while (tk.length > 1) step(0, 2, ap(tk[0].v, tk[1].v, tk[2].v));
  const value = tk[0].v, ok = value === R.formula(vals, signs, br);
  return {start, list: ok ? list : [], value: R.formula(vals, signs, br)};
}
const tkOne = (x, k, at) => `<span class="tk${k === at ? " pop" : ""}">${x.t === "n" || x.t === "op" ? x.v : x.t}</span>`;
// まとまる所（hl）は、1つの枠でかこむ
const tkHTML = (tk, hl, at) => !hl ? tk.map((x, k) => tkOne(x, k, at)).join("")
  : tk.slice(0, hl[0]).map((x, k) => tkOne(x, k)).join("") + `<span class="hl">${tk.slice(hl[0], hl[1] + 1).map((x, k) => tkOne(x, -1)).join("")}</span>` + tk.slice(hl[1] + 1).map((x, k) => tkOne(x, -1)).join("");
// ---- 答え合わせ（v1.5）：札を1番から1枚ずつ、2人同時に置いていく ----
// 置く → 前の札から届いていた素質（3番の札+10・右の札+3）→ この札の素質 → その時点の答え、の順。
// かっこ・かけ算が後ろにあって、その時点では決まらないときは、途中の答えを出さずに最後でまとめて出す
const sideEls = el => ({el, nm: el.querySelector(".nm"), tm: el.querySelector(".tm"), row: el.querySelector(".row"), res: el.querySelector(".res")});
const SIDES = {top: sideEls($("#sTop")), bot: sideEls($("#sBot"))}, HOW = sideEls($("#sHow"));
const phase = () => {};   // 今どこを見せているかは、上の「1番・2番・3番」の光で分かるので、文字では出さない
const colOn = (lab, k) => $$("span", lab).forEach((s, j) => s.classList.toggle("on", j === k));
function emptySide(sd, P, it) {
  sd.nm.textContent = it.label; sd.tm.textContent = it.sub || "";
  sd.row.innerHTML = [0, 1, 2].map(k => `<div class="pk" data-slot="${k}"></div>` + (k < 2 ? `<span class="sign on">${P.signs[k]}</span>` : "")).join("");
  placeGroup(sd.row, P.br, false); sd.res.innerHTML = "";
}
function putCard(sd, P, ci, k) {
  const pk = sd.row.querySelectorAll(".pk")[k]; pk.classList.add("full"); pk.insertAdjacentHTML("beforeend", oneCard(P, ci, false));
  const el = pk.querySelector(".card");
  if (!reduced() && !skipping) el.animate([{transform: "translateY(-22px) scale(1.06)", opacity: 0}, {transform: "none", opacity: 1}], {duration: D(260), easing: "ease-out"});
  return el;
}
// 飛ぶ印：a から b へ（どちらも画面の上の四角）
function flyRect(a, b, label, kind) {
  return new Promise(res => {
    if (skipping || reduced()) return res();
    const f = document.createElement("span"); f.className = "fly " + kind; f.textContent = label; document.body.appendChild(f);
    const fw = f.offsetWidth, fh = f.offsetHeight, x0 = a.left + a.width / 2 - fw / 2, y0 = a.top + a.height / 2 - fh / 2, x1 = b.left + b.width / 2 - fw / 2, y1 = b.top + b.height / 2 - fh / 2;
    f.style.left = x0 + "px"; f.style.top = y0 + "px";
    f.animate([{transform: "translate(0,0) scale(.6)", opacity: .2}, {transform: "translate(0,-10px) scale(1.12)", opacity: 1, offset: .2}, {transform: `translate(${x1 - x0}px,${y1 - y0}px) scale(1)`, opacity: 1}],
      {duration: D(540), easing: "cubic-bezier(.3,.7,.3,1)"}).onfinish = () => { f.remove(); res(); };
  });
}
const sayRect = el => (el.querySelector(".say") || el).getBoundingClientRect();
// まだ置かれていない札へ働いた素質は、空のポケットに「届くのを待つ印」として置いておく
async function flyToPocket(fromEl, pk, label, kind) {
  const a = sayRect(fromEl), b = pk.getBoundingClientRect(), r = {left: b.left, width: b.width, top: b.top + b.height * .18, height: 20};
  await flyRect(a, r, label, kind);
  const ch = document.createElement("span"); ch.className = "pend " + kind; ch.dataset.k = kind; ch.textContent = label; pk.appendChild(ch);
}
// その時点の答え（数だけ）。決まっている所までの答えを出す。
// 2枚目のあと、後ろにかっこ・かけ算があって決まらないときは、2枚目を足さない（1枚目の数のまま）
function runLine(sd, P, v, k) {
  const sg = P.signs, br = P.br;
  let val;
  if (k === 0) val = v[0];
  else if (k === 1) { const hold = br ? br[0] === 1 : sg[1] === "×" && sg[0] !== "×"; val = hold ? v[0] : R.flat([v[0], v[1]], [sg[0]]); }
  else val = R.formula(v, sg, br);
  const old = sd.res.querySelector(".val");
  if (old && old.textContent === String(val)) return false;
  sd.res.innerHTML = `<span class="val${old ? " pop" : ""}">${val}</span>`;
  return true;
}
// 点（または最善の印）を出す
function resEnd(sd, P, it, anim, win) {
  const ans = P.sc[it.i], best = ans === P.B;
  if (it.kind === "best" || it.kind === "demo") { sd.res.innerHTML = `<span class="ans"><small>答え</small>${ans}</span><span class="best2">最善</span>`; return; }
  const pts = pScore(P, it.i, it.t);
  sd.res.innerHTML = `<span class="ans"><small>答え</small>${ans}</span><span class="pv2${win ? " win2" : ""}"><span class="pv">${anim ? "0.0" : f1(pts)}</span><small>点</small></span>${best ? `<span class="best2">最善</span>` : ""}${win && !anim ? `<span class="vst">勝ち</span>` : ""}`;
  if (!anim || reduced() || skipping) return;
  const el = sd.res.querySelector(".pv"), t0c = performance.now(), dur = D(700);
  const step = () => { const q = Math.min(1, (performance.now() - t0c) / dur); el.textContent = f1(pts * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// その段の最後のようす（とばしたとき・戻すとき）
function sideFinal(sd, P, it, win) {
  emptySide(sd, P, it);
  const ord = PERMS[it.i], v = ord.map(ci => P.cards[ci].n);
  const cards = ord.map((ci, k) => { const pk = sd.row.querySelectorAll(".pk")[k]; pk.classList.add("full"); pk.insertAdjacentHTML("beforeend", oneCard(P, ci, false)); return pk.querySelector(".card"); });
  ord.forEach((ci, k) => { const before = v.slice(), ab = A(P.cards[ci].a); ab.f(v, k); [0, 1, 2].forEach(j => { if (v[j] !== before[j]) { const no = cards[j].querySelector(".no"); no.textContent = v[j]; no.classList.remove("cs", "cn"); no.classList.add(ab.k === "near" ? "cn" : "cs"); } }); });
  resEnd(sd, P, it, false, win);
}
// 何段かを同時に再生する。list = [{sd, it, win}]
async function playSides(P, list, lab, my) {
  const stop = () => my !== runId || skipping;
  const st = list.map(x => ({x, ord: PERMS[x.it.i], v: PERMS[x.it.i].map(ci => P.cards[ci].n), cards: [null, null, null]}));
  for (let k = 0; k < 3; k++) {
    colOn(lab, k); phase(`${k + 1}番の札`);
    // 置く
    st.forEach(s => { s.cards[k] = putCard(s.x.sd, P, s.ord[k], k); s.cards[k].querySelector(".no").textContent = P.cards[s.ord[k]].n; });
    se("swap"); await sleep(450); if (stop()) return;
    // 前の札から届いていた素質
    const fl = []; let got = false;
    st.forEach(s => { const pk = s.x.sd.row.querySelectorAll(".pk")[k], chips = [...pk.querySelectorAll(".pend")]; if (!chips.length) return;
      got = true; s.pk = chips[chips.length - 1].dataset.k;
      chips.forEach(ch => { const a = ch.getBoundingClientRect(); ch.style.visibility = "hidden"; fl.push(flyRect(a, s.cards[k].querySelector(".no").getBoundingClientRect(), ch.textContent, ch.dataset.k).then(() => ch.remove())); }); });
    if (got) { await Promise.all(fl); if (stop()) return; st.forEach(s => { if (s.pk) { setNo(s.cards[k], s.v[k], s.pk); s.pk = null; } }); se("step" + k); await sleep(450); if (stop()) return; }
    // この札の素質
    const fl2 = []; let worked = false, idle = false;
    st.forEach(s => {
      const c = P.cards[s.ord[k]], el = s.cards[k];
      if (c.a === "none") return;                         // 素質なしの札は、何も出さない
      const ab = A(c.a), before = s.v.slice(); ab.f(s.v, k);
      const ch = [0, 1, 2].filter(j => s.v[j] !== before[j]);
      el.classList.add("act");
      if (!ch.length) { idle = true; el.classList.add("idle"); const tg = document.createElement("span"); tg.className = "tag"; tg.textContent = "働かない"; el.appendChild(tg); return; }
      worked = true;
      for (const j of ch) {
        if (j <= k) fl2.push(flyRect(sayRect(el), s.cards[j].querySelector(".no").getBoundingClientRect(), ab.pic.lab[0][1], ab.k).then(() => { if (!skipping) setNo(s.cards[j], s.v[j], ab.k); }));
        else fl2.push(flyToPocket(el, s.x.sd.row.querySelectorAll(".pk")[j], ab.pic.lab[0][1], ab.k));
      }
    });
    if (idle && !worked) se("idle");
    await Promise.all(fl2); if (stop()) return;
    if (worked) se("step" + k);
    await sleep(worked || idle ? 650 : 200); if (stop()) return;
    st.forEach(s => s.cards[k].classList.remove("act"));
    // その時点の答え
    const moved = st.map(s => runLine(s.x.sd, P, s.v, k)).some(Boolean); if (moved) se("fold");
    await sleep(k < 2 ? 800 : 700); if (stop()) return;
  }
  // 答え
  colOn(lab, -1); phase("答え");
  st.forEach(s => { s.x.sd.res.innerHTML = `<span class="ans"><small>答え</small>${R.formula(s.v, P.signs, P.br)}</span>`; });
  se("don"); await sleep(750); if (stop()) return;
  // 点
  if (list.some(x => x.it.kind === "me" || x.it.kind === "op")) phase("点");
  st.forEach(s => resEnd(s.x.sd, P, s.x.it, true, s.x.win));
  se("tick"); await sleep(list.some(x => x.it.kind === "best" || x.it.kind === "demo") ? 1300 : 1500);
}
let seqMe = null, seqOp = null, seqBest = null, winNow = false;
async function runCheck() {
  const P = probs[qi], my = ++runId; skipping = false; ff = 1; spd = 1;
  $("#ffBtn").setAttribute("aria-pressed", "false"); $("#ffBtn").textContent = "早送り";
  $("#sum").classList.remove("on"); $("#ctl").style.display = ""; $("#cPips").innerHTML = pipsHTML(qi, wins.length - 1);
  const lab = $("#cLabels");
  emptySide(SIDES.top, P, seqOp); emptySide(SIDES.bot, P, seqMe); colOn(lab, -1); phase("答え合わせ");
  await sleep(600);
  if (my === runId && !skipping) await playSides(P, [{sd: SIDES.top, it: seqOp, win: !winNow}, {sd: SIDES.bot, it: seqMe, win: winNow}], lab, my);
  if (my === runId && !skipping && seqBest) {
    spd = 1.35; phase("最善の並び"); emptySide(SIDES.top, P, seqBest); colOn(lab, -1);
    await sleep(700);
    if (my === runId && !skipping) await playSides(P, [{sd: SIDES.top, it: seqBest}], lab, my);
  }
  if (my !== runId) return;
  // 最後は、2人の並びの最後のようすにそろえて、まとめを出す
  sideFinal(SIDES.top, P, seqOp, !winNow); sideFinal(SIDES.bot, P, seqMe, winNow); colOn(lab, -1); phase("結果");
  $("#ctl").style.display = "none"; $("#sum").classList.add("on"); $("#cPips").innerHTML = pipsHTML(-1);
  se("stamp");
}
$("#ffBtn").addEventListener("click", () => { ff = ff === 1 ? 2.5 : 1; $("#ffBtn").setAttribute("aria-pressed", String(ff > 1)); $("#ffBtn").textContent = ff > 1 ? "ふつうの速さ" : "早送り"; });
$("#skipBtn").addEventListener("click", () => { skipping = true; wakeAll(); });
$("#againView").addEventListener("click", () => runCheck());
$("#chartBtn").addEventListener("click", () => { $("#mChart").classList.add("on"); drawChart(probs[qi], myHist.filter(h => h[0] <= mine.t)); });
$("#mChartClose").addEventListener("click", () => $("#mChart").classList.remove("on"));

function finishProblem() {
  stopAll();
  $("#wait").classList.remove("on");
  const P = probs[qi], me = pScore(P, mine.i, mine.t), cp = pScore(P, cpu.i, cpu.t);
  const win = me > cp || (me === cp && mine.t < cpu.t); winNow = win;
  totals[0] += me; totals[1] += cp; log.push([me, cp, mine.t, cpu.t, P.sc[mine.i] === P.B]); wins.push(win);
  $("#cNo").textContent = qi + 1;
  seqMe = {label: "あなた", sub: `${f1(mine.t)}秒・倍率×${mult(mine.t).toFixed(2)}`, i: mine.i, t: mine.t, kind: "me"};
  seqOp = {label: OP(), sub: `${f1(cpu.t)}秒・倍率×${mult(cpu.t).toFixed(2)}`, i: cpu.i, t: cpu.t, kind: "op"};
  seqBest = P.sc[mine.i] === P.B || P.sc[cpu.i] === P.B ? null : {label: "最善の並び", sub: `6通りでいちばん大きい答え`, i: P.best, kind: "best"};
  // 「こうすれば勝てた」（試作と同じ決め方）
  const segs = myHist.filter(h => h[0] <= mine.t);
  const peak = segs.filter(h => h[1] >= 0).reduce((b, h) => { const v = pScore(P, h[1], h[0]); return v > b[0] ? [v, h] : b; }, [-1, null]);
  const firstHeld = (segs.find(h => h[1] === mine.i) || [mine.t])[0];
  let tip;
  if (win) {
    tip = P.sc[mine.i] === P.B ? `最善の答えでした。${f1(me - cp)}点差で勝ち。` : `勝ち。でも最善まであと${P.B - P.sc[mine.i]}ありました。`;
    if (peak[1] && peak[0] > me + 0.5) tip += ` ${f1(peak[1][0])}秒の時点で出していれば${f1(peak[0])}点でした。`;
  } else {
    const need = P.sc[mine.i] > 0 ? (1 - cp / (100 * P.sc[mine.i] / P.B)) / K : -1;
    if (need >= firstHeld && need > 0) tip = `この並びのまま${Math.floor(need * 10) / 10}秒までに出せば勝ち（あと${f1(mine.t - need)}秒早く）。`;
    else if (peak[1] && peak[0] > cp) tip = `${f1(peak[1][0])}秒の時点の並び（答え ${P.sc[peak[1][1]]}）で出していれば勝ち。`;
    else { const tb = Math.min(LIMIT, (1 - cp / 100) / K); tip = tb > 0 ? `最善の並び（答え ${P.B}）を${Math.floor(tb * 10) / 10}秒までに出せば勝ち。` : `${OP()}が速すぎました。`; }
  }
  $("#tip").innerHTML = (win ? "" : `<b>${OP()}の勝ち。</b>`) + esc(tip);   // 勝ったときの文には、もう「勝ち」が入っている
  $("#nextBtn").textContent = qi < ROUNDS - 1 ? "次の問題へ" : "結果を見る"; $("#nextBtn").disabled = false;
  SIDES.top.row.innerHTML = ""; SIDES.bot.row.innerHTML = "";
  show("vCheck");
  setTimeout(runCheck, 300);
}
let chartRO = null;
function drawChart(P, segs) {
  const s = $("#chart");
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight; if (!W) return;
    const cs = getComputedStyle(document.body), ink = cs.getPropertyValue("--ink").trim() || "#2b2117";
    const L = 34, Rr = 14, T = 24, Bm = 24, tMax = Math.max(20, Math.ceil(Math.max(mine.t, cpu.t) / 10) * 10 + 5);
    const cp = pScore(P, cpu.i, cpu.t);
    let yMin = 100; segs.forEach(h => { if (h[1] >= 0) yMin = Math.min(yMin, pScore(P, h[1], Math.min(mine.t, tMax))); });
    yMin = Math.max(0, Math.floor(Math.min(yMin, cp, 70) / 10) * 10);
    const x = t => L + t / tMax * (W - L - Rr), y = v => T + (100 - v) / (100 - yMin) * (H - T - Bm);
    let g = "";
    for (let v = yMin; v <= 100; v += 10) g += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity=".12"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    for (let t = 0; t <= tMax; t += W < 520 ? 10 : 5) g += `<text x="${x(t)}" y="${H - 6}" text-anchor="middle">${t}秒</text>`;
    g += `<line x1="${x(0)}" y1="${y(100)}" x2="${x(tMax)}" y2="${y(100 * mult(tMax))}" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="4 4"/><text x="${L + 6}" y="${y(100) - 8}">最善の並びなら（点線）</text>`;
    g += `<line x1="${L}" x2="${W - Rr}" y1="${y(cp)}" y2="${y(cp)}" stroke="#d4402a" stroke-width="2" stroke-dasharray="6 4"/><text x="${W - Rr}" y="${y(cp) - 6}" text-anchor="end" style="fill:#d4402a">${OP()} ${f1(cp)}</text>`;
    let d = "";
    segs.forEach((h, k) => { if (h[1] < 0) return; const a = h[0], b = k + 1 < segs.length ? segs[k + 1][0] : mine.t; d += `M${x(a)},${y(pScore(P, h[1], a))} L${x(b)},${y(pScore(P, h[1], b))} `; });
    g += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
    const me = pScore(P, mine.i, mine.t);
    g += `<circle cx="${x(mine.t)}" cy="${y(me)}" r="6" fill="${ink}"/><text x="${Math.min(x(mine.t) + 8, W - Rr - 70)}" y="${y(me) + 18}">あなた ${f1(me)}</text>`;
    s.setAttribute("viewBox", `0 0 ${W} ${H}`); s.style.color = ink; s.innerHTML = g;
  };
  if (chartRO) chartRO.disconnect();
  chartRO = new ResizeObserver(draw); chartRO.observe(s); draw();
}
$("#nextBtn").addEventListener("click", () => {
  if (FR && qi < ROUNDS - 1) { const b = $("#nextBtn"); b.disabled = true; b.textContent = "友だち待ち…"; frReady(qi + 1); return; }   // 友だち対戦：2人とも押したら次の問題へ
  runId++; skipping = true; wakeAll(); if (qi < ROUNDS - 1) { qi++; startProblem(); } else finalScreen(); });
function finalScreen() {
  stopAll();
  const sumT = k => log.reduce((a, l) => a + l[k], 0);
  const win = totals[0] > totals[1] || (totals[0] === totals[1] && sumT(2) < sumT(3));
  $("#fVerdict").innerHTML = `<span class="vstamp${win ? "" : " lose"}">${win ? "勝ち" : "負け"}</span><span>${win ? "あなたの勝ち" : OP() + "の勝ち"}</span>`;
  $("#fBody").innerHTML = log.map((l, k) => `<tr class="row-in" style="animation-delay:${k * 180}ms"><td>問題${k + 1}</td><td class="${wins[k] ? "win" : ""}">${f1(l[0])}</td><td class="${wins[k] ? "" : "win"}">${f1(l[1])}</td></tr>`).join("")
    + `<tr class="tot row-in" style="animation-delay:${ROUNDS * 180}ms"><td>合計</td><td class="${win ? "win" : ""}">${f1(totals[0])}</td><td class="${win ? "" : "win"}">${f1(totals[1])}</td></tr>`;
  $("#fStats").innerHTML = `<div><b>${log.filter(l => l[4]).length}<small style="font-size:18px">/${ROUNDS}</small></b><span>最善を見つけた問題</span></div><div><b>${f1(sumT(2) / log.length)}<small style="font-size:18px">秒</small></b><span>1問の平均時間</span></div>`;
  $("#againBtn").textContent = FR ? "もう一回" : "もう一回（同じ強さ）"; $("#againBtn").disabled = false;
  show("vFinal");
  setTimeout(() => { try { S.jingle(win ? "win" : "lose"); } catch (e) {} }, ROUNDS * 180 + 200);
}
$("#againBtn").addEventListener("click", () => { if (FR) frAgain(); else startMatch(); });
$("#titleBtn").addEventListener("click", () => { if (FR) { frLeave(); return; } stopAll(); show("vTitle"); S.bgm("lobby"); });
$("#startBtn").addEventListener("click", startMatch);
$("#howStart").addEventListener("click", () => { if (JOIN) frJoin(); else startMatch(); });

// ---------- 遊び方（見本の答え合わせ） ----------
const HOW_IT = {label: "見本", sub: "6通りでいちばん大きい並び", i: 0, kind: "demo"};
async function runHow() {
  const my = ++runId; skipping = false; ff = 1; spd = 0.9;
  emptySide(HOW, DEMO, HOW_IT); colOn($("#hLabels"), -1);
  await sleep(500); if (my !== runId) return;
  await playSides(DEMO, [{sd: HOW, it: HOW_IT}], $("#hLabels"), my);
}
$("#howBtn").addEventListener("click", () => { stopAll(); show("vHow"); emptySide(HOW, DEMO, HOW_IT); setTimeout(runHow, 300); });
$("#howAgain").addEventListener("click", () => { runHow(); });
$("#howRules").addEventListener("click", () => $("#mRules").classList.add("on"));
$("#mRulesClose").addEventListener("click", () => $("#mRules").classList.remove("on"));
$("#howBack").addEventListener("click", () => { runId++; show("vTitle"); });

// ---------- 小窓 ----------
$("#listBtn").addEventListener("click", () => { abListFill(); $("#mListNote").style.display = "none"; $("#mList").classList.add("on"); });
$("#helpBtn").addEventListener("click", () => { abListFill(); $("#mListNote").style.display = ""; $("#mList").classList.add("on"); });
$("#mListClose").addEventListener("click", () => $("#mList").classList.remove("on"));
$("#quitBtn").addEventListener("click", () => $("#mQuit").classList.add("on"));
$("#quitNo").addEventListener("click", () => $("#mQuit").classList.remove("on"));
$("#quitYes").addEventListener("click", () => { $("#mQuit").classList.remove("on"); if (FR) { frLeave(); return; } stopAll(); show("vTitle"); S.bgm("lobby"); });
window.addEventListener("resize", () => {
  if (probs[qi] && $("#vPlay").classList.contains("on") && pRow.querySelector(".sign.on")) placeGroup(pRow, probs[qi].br, false);
  if (probs[qi] && $("#vCheck").classList.contains("on")) placeGroup(tCheck.querySelector(".row"), probs[qi].br, false);
});
// ---------- 友だち対戦（v1.7）：1対1・同じ5問。時間はそれぞれのスマホで計る（通信の遅れで不利にならない） ----------
// 作る人（host）：部屋を作ってURLを送る → 友だちが開いて「勝負する」→ 作る人が5問を決めて送る（start）→ 2人とも「準備できた」（rdy）で1問目
// 知らせ：hi（入りたい）・start（5問と勝負の印 mid）・full（満員）・rdy（その問題を始めてよい）・ans（回答：並び i と時間 t）・again（もう一回）・bye（やめた）
// 届く順番が入れかわっても困らないように、友だちの知らせは「勝負の印:問題」ごとに覚えておく
const NET = window.N3NET;
const ROOM_Q = new URLSearchParams(location.search).get("r");
const JOIN = /^[A-Z0-9]{6}$/.test(ROOM_Q || "") ? ROOM_Q : null;   // 友だちから届いたURLで開いた
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const pack = P => ({c: P.cards.map(c => [c.a, c.n]), s: P.signs.slice(), b: P.br, st: P.start});
// 届いた問題を確かめて、元の形に戻す（だれでも書きこめる通り道なので、決まった形のものだけ使う）。答えの表は、ここで計算し直す
function unpack(x) {
  if (!x || !Array.isArray(x.c) || x.c.length !== 3 || !Array.isArray(x.s) || x.s.length !== 2) return null;
  const cards = x.c.map(c => Array.isArray(c) && typeof c[0] === "string" && R.abil(c[0]) && Number.isInteger(c[1]) && c[1] >= 1 && c[1] <= 20 ? {a: c[0], n: c[1]} : null);
  if (cards.includes(null) || !x.s.every(g => g === "+" || g === "−" || g === "×")) return null;
  const bs = JSON.stringify(x.b === undefined ? null : x.b), br = bs === "null" ? null : bs === "[0,1]" ? [0, 1] : bs === "[1,2]" ? [1, 2] : 0;
  if (br === 0 || !Number.isInteger(x.st) || x.st < 0 || x.st > 5) return null;
  const P = {cards, signs: x.s.slice(), br}; P.sc = R.table(P); P.B = Math.max(...P.sc); if (!(P.B > 0)) return null;
  P.best = P.sc.indexOf(P.B); P.start = x.st; return P;
}
const frAns = q => FR && FR.mid ? FR.opA[FR.mid + ":" + q] || null : null;
function frSend(t, extra, once) { if (FR && FR.net) FR.net.send(t, Object.assign({mid: FR.mid}, extra || {}), once); }
function toast(t, ms) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.tm); toast.tm = setTimeout(() => el.classList.remove("on"), ms || 2600); }
function frWarn(k) { if (Date.now() - (frWarn.at || 0) < 20000) return; frWarn.at = Date.now(); toast(k === "cap" ? "きょうの通信の上限に来たみたい。Wi-Fiを切りかえると直ることがあります" : "つながりが悪い…", k === "cap" ? 6000 : 2600); }
// 待つ画面（部屋）。msg：大きい字／sub：小さい字／url：送るURLを出すか／back：「タイトルへ」を出すか
function roomView(msg, sub, url, back, reload) {
  $("#roomMsg").textContent = msg; $("#roomSub").textContent = sub || ""; $("#roomShare").hidden = !url; $("#roomBack").hidden = !back; $("#roomQuit").hidden = !!back; $("#roomReload").hidden = !reload;
  show("vRoom");
}
function frOpen(room, host) {
  stopAll(); if (FR) frClose();
  FR = {room, host, net: null, opU: null, mid: null, opR: new Set(), opA: {}, opAgain: new Set(), meR: new Set(), started: -1, goQ: new Set(), goT: 0, againMe: false, startMsg: null, hiIv: 0, waitT: 0};
  FR.net = NET.connect(room, frMsg, frWarn);
}
// 「やめた」を知らせる。h：誘った人の印（入る人は、誘った人の「やめた」だけを「お誘いは終わった」と受け取る。読み直した別の画面の「やめた」とまちがえない）
function frBye() { if (FR && FR.net) FR.net.bye({t: "bye", mid: FR.mid, h: FR.host ? 1 : 0}); }
function frClose() { if (!FR) return; clearTimeout(FR.hiIv); clearTimeout(FR.waitT); clearTimeout(FR.goT); try { FR.net.close(); } catch (_) {} FR = null; }
// 友だちと勝負：部屋を作って、URLを送る
const roomUrl = room => location.origin + location.pathname + "?r=" + room + "&v=" + APP_VER + (NET.LOCAL ? "&local=1" : "") + "&openExternalBrowser=1";   // v：版（スマホが覚えている古いページではなく、新しいページを開くように）／openExternalBrowser：LINEの中で押しても、Safariなど外のブラウザで開く
function frHost() {
  frOpen(NET.code6(), true); S.bgm(null);
  $("#roomUrl").textContent = roomUrl(FR.room);
  roomView("友だちを待っています…", "URLを送って、開いてもらうと始まります", true, false);
}
function frShare() {
  if (!FR) return; const url = roomUrl(FR.room), text = "3枚ならべで勝負しよう！";
  try { if (navigator.share) { navigator.share({title: "3枚ならべ", text, url}).catch(() => {}); return; } } catch (_) {}
  frCopy();
}
function frCopy() { if (!FR) return; const url = roomUrl(FR.room);
  try { navigator.clipboard.writeText(url).then(() => toast("URLをコピーしました。LINEに貼ってね"), () => toast("URLを長押ししてコピーしてね")); } catch (_) { toast("URLを長押ししてコピーしてね"); } }
// URLで開いた人：「勝負する」を押したら、つなぐ
function frJoin() {
  if (!JOIN) return; frOpen(JOIN, false); S.bgm(null);
  roomView("つないでいます…", "", false, false);
  let n = 0; const hi = () => { if (!FR || FR.mid || FR.verNg) return; FR.net.send("hi", {v: APP_VER}, true); n++; FR.hiIv = setTimeout(hi, n < 10 ? 3000 : 8000); };
  hi();
  FR.waitT = setTimeout(() => { if (FR && !FR.mid) roomView("つないでいます…", "友だちがこの画面に戻ると始まります", false, false); }, 12000);
}
// 友だち対戦をやめる（タイトルへ）。友だちには「やめた」を知らせる
function frLeave() {
  if (FR && FR.net) frBye();
  frClose(); stopAll(); $("#mMsg").classList.remove("on");
  if (JOIN) try { history.replaceState(null, "", location.pathname + (NET.LOCAL ? "?local=1" : "")); } catch (_) {}
  titleMode(false); opNames(); show("vTitle"); S.bgm("lobby");
}
function frGone(msg) {   // 友だちがやめた・いなくなった
  if (!FR) return; frClose(); stopAll();
  $("#mMsgT").textContent = msg || "友だちがやめました"; $("#mMsg").classList.add("on");
}
function frMsg(m) {
  if (!FR) return;
  if (FR.host) {
    if (m.t === "hi") {
      if (m.v !== APP_VER) { if (!FR.opU) frVerHost(m); return; }   // 版がちがう：始めない（止まったままにしない）
      if (!FR.opU) { FR.opU = m.u; frNewMatch(); }
      else if (m.u === FR.opU) { if (FR.startMsg && !FR.opR.has(FR.mid + ":0")) FR.net.send("start", FR.startMsg, true); }   // 「始める」がまだ届いていないみたい：送り直す
      else FR.net.send("full", {to: m.u}, true);
      return;
    }
  } else {
    if ((m.t === "ver" || (m.t === "start" && m.v !== APP_VER)) && m.to === NET.ME && !FR.mid) { frVerGuest(m.v); return; }
    if (m.t === "start" && m.to === NET.ME && m.mid !== FR.mid && (!FR.mid || FR.againMe)) {
      const ps = Array.isArray(m.ps) && m.ps.length === ROUNDS ? m.ps.map(unpack) : null; if (!ps || ps.includes(null) || typeof m.mid !== "string") return;
      FR.opU = m.u; clearTimeout(FR.hiIv); clearTimeout(FR.waitT); frBegin(ps, m.mid); return;
    }
    if (m.t === "full" && m.to === NET.ME && !FR.mid) { frClose(); roomView("この勝負は、もう始まっています", "", false, true); return; }
    if (m.t === "bye" && m.h === 1 && !FR.opU) { frClose(); roomView("このお誘いは、もう終わっています", "", false, true); return; }
  }
  if (FR.opU && m.u === FR.opU && m.t === "bye") { frGone(); return; }
  if (!FR.opU || m.u !== FR.opU || typeof m.mid !== "string") return;
  if (m.t === "rdy" && Number.isInteger(m.q)) { FR.opR.add(m.mid + ":" + m.q); if (m.mid === FR.mid) frTry(m.q); return; }
  if (m.t === "ans" && Number.isInteger(m.q) && Number.isInteger(m.i) && m.i >= 0 && m.i < 6 && Number.isFinite(m.tm) && m.tm >= 0 && m.tm <= LIMIT) {
    const k = m.mid + ":" + m.q; if (FR.opA[k]) return; FR.opA[k] = {i: m.i, t: m.tm};
    if (m.mid === FR.mid && m.q === qi && FR.started === qi && $("#vPlay").classList.contains("on")) frOpAns();
    return;
  }
  if (m.t === "again") { FR.opAgain.add(m.mid); if (m.mid === FR.mid) frAgainTry(); return; }
  if (m.t === "go" && !FR.host && Number.isInteger(m.q) && m.q >= 0 && m.q < ROUNDS && Number.isFinite(m.at) && m.mid === FR.mid && FR.meR.has(m.q)) frGoAt(m.q, m.at);
}
// ---- 版のちがい（v2.0）：2人の版がちがうと、問題や素質の形が合わずに止まるので、始めずに知らせる ----
const verNum = v => { const g = /^(\d+)\.(\d+)$/.exec(String(v || "")); return g ? +g[1] * 1000 + +g[2] : 0; };   // 版がない（v1.9 まで）は 0＝いちばん古い
function freshUrl() { const u = new URL(location.href); u.searchParams.set("u", Date.now().toString(36)); return u.toString(); }   // 覚えているページを使わずに読み直す
function reloadFresh() { if (FR && FR.net) frBye(); location.replace(freshUrl()); }
function frVerHost(m) {
  if (FR.verSent && FR.verSent.has(m.u)) return; (FR.verSent = FR.verSent || new Set()).add(m.u);
  FR.net.send("ver", {to: m.u, v: APP_VER}, true);
  if (verNum(m.v) > verNum(APP_VER)) { frClose(); roomView("新しい版があります", "読み直してから、もう一度誘ってください", false, false, true); }   // こちらが古い
  else $("#roomSub").textContent = "友だちのページが古い版です。読み直してもらってください";   // 友だちが古い：待ち続ける（読み直して入り直せば始まる）
}
function frVerGuest(v) {
  if (!FR || FR.verNg) return; FR.verNg = true; clearTimeout(FR.hiIv); clearTimeout(FR.waitT);
  if (verNum(v) > verNum(APP_VER)) roomView("新しい版があります", "読み直すと始まります", false, false, true);   // こちらが古い：読み直せば、同じURLで入り直せる
  else { frClose(); roomView("友だちのページが古い版です", "友だちに読み直して、もう一度誘ってもらってください", false, true); }
}
// タイトル：新しい版が出ていたら知らせる（開いたとき・画面に戻ったとき。5分に1回まで）
const MY_SV = (() => { const el = document.querySelector('script[src*="game.js"]'), g = el && /[?&]v=(\d+)/.exec(el.getAttribute("src") || ""); return g ? +g[1] : 0; })();
let updAt = 0;
function updCheck() {
  if (!MY_SV || Date.now() - updAt < 300000 || navigator.onLine === false) return; updAt = Date.now();
  fetch(location.pathname + "?u=" + Date.now().toString(36), {cache: "no-store"}).then(r => r.ok ? r.text() : "").then(t => {
    const g = /game\.js\?v=(\d+)/.exec(t || ""); if (!g || +g[1] <= MY_SV) return;
    const ub = $("#updBar"); ub.dataset.on = "1"; ub.hidden = !$("#vTitle").classList.contains("on"); }).catch(() => {});
}
setTimeout(updCheck, 1500); document.addEventListener("visibilitychange", () => { if (!document.hidden) updCheck(); });
$("#updBtn").addEventListener("click", reloadFresh);
$("#roomReload").addEventListener("click", reloadFresh);
// 作る人：5問を決めて送る（1回目も「もう一回」も）
function frNewMatch() {
  const ps = R.genMatch().map(pack), mid = NET.code6();
  FR.startMsg = {to: FR.opU, mid, ps, v: APP_VER}; FR.net.send("start", FR.startMsg);
  frBegin(ps.map(unpack), mid);
}
function frBegin(ps, mid) {
  FR.mid = mid; FR.started = -1; FR.goQ = new Set(); FR.againMe = false; FR.meR = new Set(); FR.ps = ps;
  roomView("始まります", "", false, false);
  frReady(0);
}
function frReady(q) { if (!FR) return; FR.meR.add(q); frSend("rdy", {q}); frTry(q); }
// 2人とも準備できたら、作った人が「この時刻に始める」（今から1.5秒後）を決めて送る。2人とも、その時刻に始める（スマホの時計はふつう、ほぼそろっている）
// 時計が大きくずれているときは、届いたらすぐ始める（いままでと同じ）
const GO_LEAD = 1500;
function frTry(q) {
  if (!FR || !FR.host || FR.started >= q || FR.goQ.has(q) || !FR.meR.has(q) || !FR.opR.has(FR.mid + ":" + q)) return;
  const at = Date.now() + GO_LEAD; frSend("go", {q, at}); frGoAt(q, at);
}
function frGoAt(q, at) {
  if (!FR || FR.started >= q || FR.goQ.has(q)) return; FR.goQ.add(q);
  if (q > 0) { const b = $("#nextBtn"); b.disabled = true; b.textContent = "始まります"; }
  const ms = Math.min(3000, Math.max(0, at - Date.now()));
  FR.goT = setTimeout(() => frStart(q), ms);
}
function frStart(q) {
  if (!FR || FR.started >= q) return;
  FR.started = q;
  if (q === 0) { beginMatch(FR.ps); return; }
  runId++; skipping = true; wakeAll(); qi = q; startProblem();
}
// 友だちの回答が届いた（自分が答える前なら「友だちが回答！」、答えたあとなら答え合わせへ）
function frOpAns() {
  cpu = frAns(qi); if (!cpu) return;
  if (!cpuShown) cpuAnswered();
  if (mine) { clearInterval(waitIv); later(finishProblem, 600); }
}
// 自分が答えたあと：友だちを待つ（友だちがもう答えていれば、すぐ答え合わせ）
function frWait(t) {
  $("#actRow").style.display = "none";
  if (cpu) { later(finishProblem, 700); return; }
  const w = $("#wait"); w.classList.add("on");
  w.innerHTML = `<p class="big">回答しました（${f1(t)}秒）</p><p class="lead">点は答え合わせまでひみつ。</p><p id="wtx">友だちを待っています… 友だちの倍率 <b id="wt">×${mult(t).toFixed(2)}</b></p>`;
  let late = false;
  waitIv = setInterval(() => { const tt = elapsed(), el = $("#wt"); if (el) el.textContent = `×${mult(Math.min(LIMIT, tt)).toFixed(2)}`;
    if (!late && tt > LIMIT + 20) { late = true; $("#wtx").textContent = "友だちから返事がありません"; const b = document.createElement("button"); b.className = "btn sub"; b.textContent = "やめる"; b.onclick = () => $("#mQuit").classList.add("on"); w.appendChild(b); } }, 200);
}
function frAgain() {
  if (!FR) return; FR.againMe = true; const b = $("#againBtn"); b.disabled = true; b.textContent = "友だち待ち…";
  frSend("again", {}); frAgainTry();
}
function frAgainTry() { if (FR && FR.host && FR.againMe && FR.opAgain.has(FR.mid)) frNewMatch(); }
// タイトル：URLで開いた人には「勝負する」だけを出す
function titleMode(join) { $("#vTitle").classList.toggle("join", !!join); }
titleMode(JOIN);
$("#roomRow").innerHTML = rowHTML(DEMO, [0, 1, 2], {back: true});   // 待つ画面の卓：裏向きの札3枚
$("#friendBtn").addEventListener("click", frHost);
$("#joinBtn").addEventListener("click", frJoin);
$("#shareBtn").addEventListener("click", frShare);
$("#copyBtn").addEventListener("click", frCopy);
$("#roomQuit").addEventListener("click", frLeave);
$("#roomBack").addEventListener("click", frLeave);
$("#mMsgOk").addEventListener("click", frLeave);
$("#cQuit").addEventListener("click", () => $("#mQuit").classList.add("on"));
window.addEventListener("pagehide", () => { if (FR && FR.net) frBye(); });

window.__narabe = {R, reduceSteps, fr: () => FR, st: () => ({qi, ps: probs.map(pack), mine, op: cpu, totals: totals.slice(), goWall}), force(P) { P.sc = R.table(P); P.B = Math.max(...P.sc); P.best = P.sc.indexOf(P.B); P.start = P.sc.indexOf(Math.min(...P.sc)); forced = P; }};
}
