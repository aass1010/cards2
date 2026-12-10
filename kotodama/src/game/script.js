(function(){
"use strict";
/*__SOUND__*/
var ZUKAN_SRC = `__ZUKAN__`;
var W = __WEIGHTS__;
var ORDER = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんー";
var VAR = {"か":"かが","き":"きぎ","く":"くぐ","け":"けげ","こ":"こご","さ":"さざ","し":"しじ","す":"すず","せ":"せぜ","そ":"そぞ",
  "た":"ただ","ち":"ちぢ","つ":"つづっ","て":"てで","と":"とど","は":"はばぱ","ひ":"ひびぴ","ふ":"ふぶぷ","へ":"へべぺ","ほ":"ほぼぽ",
  "あ":"あぁ","い":"いぃ","う":"うぅ","え":"えぇ","お":"おぉ","や":"やゃ","ゆ":"ゆゅ","よ":"よょ"};
var BASEOF = {};
Object.keys(VAR).forEach(function(b){ Array.from(VAR[b]).forEach(function(c){ BASEOF[c] = b; }); });
var GNAME = {a:"どうぶつ",f:"たべもの",n:"しぜん",o:"もの",p:"ひと",h:"れきし",c:"キャラ",m:"でんせつ",k:"ものごと",x:"そのた"};
var GKEY = {}; Object.keys(GNAME).forEach(function(k){ GKEY[GNAME[k]] = k; });
var GEMO = {a:"🐾",f:"🍽️",n:"🌿",o:"📦",p:"🧑",h:"📜",c:"🎭",m:"🔮",k:"💭",x:"💠"};
var MAXLEN = 8, MAXOPT = 6, MAXALL = 8, SH_KEY = "kotodama.shared.v1", CID_KEY = "kotodama.cid.v1", REG_MAX = 600000;
var UK_URL = "__UKETSUKE__";   /* 受付係の場所。build.py が入れる。空なら、手書きの図鑑だけで遊ぶ */

function needOf(r){ var n = {}; Array.from(r).forEach(function(c){ var b = BASEOF[c] || c; n[b] = (n[b] || 0) + 1; }); return n; }
var EMB = new Map(), EMB_LIST = [];
ZUKAN_SRC.split("\n").forEach(function(line){
  var p = line.split("|"); if (p.length !== 7) return;
  var e = {r:p[0], name:p[1], emoji:p[2], g:p[3], hp:+p[4], atk:+p[5], note:p[6], gloss:"", need:needOf(p[0])};
  if (!EMB.has(e.r)) EMB.set(e.r, []);
  EMB.get(e.r).push(e); EMB_LIST.push(e);
});

function $(id){ return document.getElementById(id); }
function el(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function r5(x){ return Math.max(5, Math.round(x / 5) * 5); }
function starOf(t){ return t < 180 ? 1 : t < 400 ? 2 : t < 650 ? 3 : t < 900 ? 4 : 5; }
function mk(e, r){
  var len = Array.from(r).length, b = Math.min(4, Math.max(0, len - 2)), m = 1 + b / 10;
  var hp = r5(e.hp * m), atk = r5(e.atk * m);
  return {r:r, name:e.name, key:r + "|" + e.name, emoji:e.emoji, g:e.g, note:e.note, hp:hp, atk:atk, total:hp + atk, bonus:b * 10, star:starOf(hp + atk)};
}

function deal(n, pre){
  var cnt = {}, out = [], keys = Object.keys(W), tot = 0;
  (pre || []).forEach(function(b){ cnt[b] = (cnt[b] || 0) + 1; });
  keys.forEach(function(k){ tot += W[k]; });
  while (out.length < n){
    var x = Math.random() * tot, k = keys[keys.length - 1];
    for (var i = 0; i < keys.length; i++){ x -= W[keys[i]]; if (x < 0){ k = keys[i]; break; } }
    if ((cnt[k] || 0) >= (k === "ー" ? 1 : 2)) continue;
    cnt[k] = (cnt[k] || 0) + 1; out.push(k);
  }
  return out.sort(function(a, b){ return ORDER.indexOf(a) - ORDER.indexOf(b); });
}

/* ---- みんなの図鑑（受付係から受け取った言葉は、端末にも覚えておく。数値は全員共通で、変わらない） ---- */
function firstGrapheme(s){
  s = String(s || "").trim(); if (!s) return "";
  var g;
  try { g = new Intl.Segmenter("ja", {granularity:"grapheme"}).segment(s)[Symbol.iterator]().next().value.segment; }
  catch (e){ g = Array.from(s)[0]; }
  return /[\p{L}\p{N}\p{P}\s]/u.test(g) ? "" : g;
}
function toHira(s){
  return String(s || "").replace(/[ァ-ヶ]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0x60); }).replace(/[\s・･]/g, "");
}
/* 受け取った言葉を、決まりに合うものだけにする（5きざみ、合計950まで）。合わないものは使わない */
function tidy(list, r){
  var seen = {}, out = [];
  (Array.isArray(list) ? list : []).forEach(function(d){
    if (!d || typeof d !== "object") return;
    var name = String(d.name || "").trim().slice(0, 16), hp = Number(d.hp), atk = Number(d.atk);
    if (!name || seen[name] || !(hp >= 5) || !(atk >= 5) || hp % 5 || atk % 5 || hp + atk > 950) return;
    var g = GNAME[d.g] ? d.g : "x";
    seen[name] = 1;
    out.push({r:r, name:name, emoji:firstGrapheme(d.emoji) || GEMO[g], g:g, hp:hp, atk:atk, note:String(d.note || "").slice(0, 14), gloss:String(d.gloss || "").slice(0, 12)});
  });
  return out;
}
/* 手書きの図鑑を先に。同じ表記は、手書きのほうを正とする */
function merge(known, extra){
  var seen = {}; known.forEach(function(e){ seen[e.name] = 1; });
  return known.concat(extra.filter(function(e){ if (seen[e.name]) return false; seen[e.name] = 1; return true; }));
}
function loadReg(){ try { var m = JSON.parse(localStorage.getItem(SH_KEY) || "{}"); return (m && typeof m === "object") ? m : {}; } catch (e){ return {}; } }
function regOf(m, r){ var x = m[r]; return (x && typeof x === "object" && Array.isArray(x.l)) ? {l:tidy(x.l, r), d:x.d ? 1 : 0, t:Number(x.t) || 0} : null; }
function saveReg(r, list, deep){
  var l = tidy(list, r);
  try {
    var m = loadReg(); m[r] = {l:l.map(function(e){ return {name:e.name, emoji:e.emoji, g:e.g, hp:e.hp, atk:e.atk, note:e.note, gloss:e.gloss}; }), d:deep ? 1 : 0, t:Date.now()};
    var s = JSON.stringify(m);
    /* 端末の保存場所は、同じ置き場のほかのゲーム（札の卓）と分け合っている。大きくなりすぎたら、古い読みから忘れる。忘れても、次に出したとき受付係から同じ数値が返る */
    if (s.length > REG_MAX){
      var ks = Object.keys(m).filter(function(k){ return k !== r; }).sort(function(x, y){ return (m[x].t || 0) - (m[y].t || 0); });
      while (s.length > REG_MAX * 0.7 && ks.length){ ks.splice(0, Math.ceil(ks.length / 4)).forEach(function(k){ delete m[k]; }); s = JSON.stringify(m); }
    }
    localStorage.setItem(SH_KEY, s);
  } catch (e){}
  return l;
}
function cpuPool(){
  var pool = EMB_LIST.slice(), reg = loadReg();
  Object.keys(reg).forEach(function(r){
    var x = regOf(reg, r); if (!x) return;
    merge(EMB.get(r) || [], x.l).slice((EMB.get(r) || []).length).forEach(function(e){ pool.push({r:r, name:e.name, emoji:e.emoji, g:e.g, hp:e.hp, atk:e.atk, note:e.note, need:needOf(r)}); });
  });
  return pool;
}
function cpuPick(tiles, used, pool, top){
  var have = {}; tiles.forEach(function(b){ have[b] = (have[b] || 0) + 1; });
  var best = {};
  pool.forEach(function(e){
    if (used[e.r]) return;
    for (var k in e.need) if ((have[k] || 0) < e.need[k]) return;
    var f = mk(e, e.r); if (!best[e.r] || f.total > best[e.r].total) best[e.r] = f;
  });
  var c = Object.keys(best).map(function(r){ return best[r]; }).sort(function(a, b){ return b.total - a.total; });
  if (!c.length) return null;
  if (top) return c[0];
  var p = Math.random(), i = p < .5 ? 0 : p < .8 ? 1 : p < .95 ? 2 : 3;
  return c[Math.min(i, c.length - 1)];
}
function cpuTeam(){
  var team = [], used = {}, pool = cpuPool();
  for (var r = 0; r < 3; r++){
    var f = null;
    for (var tries = 0; tries < 30 && !f; tries++){
      var tiles = deal(10), first = cpuPick(tiles, used, pool, true);
      if (first){
        var keep = [], need = needOf(first.r);
        Object.keys(need).forEach(function(k){ for (var n = 0; n < need[k]; n++) keep.push(k); });
        tiles = keep.concat(deal(10 - keep.length, keep));
      } else tiles = deal(10);
      f = cpuPick(tiles, used, pool);
    }
    if (!f) f = mk(EMB.get("いぬ")[0], "いぬ");
    used[f.r] = 1; team.push(f);
  }
  return team;
}

/* ---- 受付係（みんなの図鑑と、AI判定の窓口）。AIの鍵は受付係の中だけにあり、ページは持たない ---- */
var aiOff = !UK_URL, MISS = {}, FRESH = {}, STALE = 24 * 3600 * 1000;
function cid(){
  var c = "";
  try { c = localStorage.getItem(CID_KEY) || ""; } catch (e){}
  if (!/^[a-z0-9]{8,24}$/.test(c)){
    c = ""; for (var i = 0; i < 12; i++) c += "abcdefghijklmnopqrstuvwxyz0123456789".charAt(Math.floor(Math.random() * 36));
    try { localStorage.setItem(CID_KEY, c); } catch (e){}
  }
  return c;
}
/* 受付係に聞く。返事が ok でなければ {code:わけ} で失敗にする。ms をすぎたら、あきらめる */
function ask(o, ms){
  if (!UK_URL) return Promise.reject({code:"none"});
  var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function(){ if (ctl) ctl.abort(); }, ms);
  o.c = cid();
  return fetch(UK_URL, {method:"POST", body:JSON.stringify(o), signal:ctl ? ctl.signal : undefined}).then(function(x){ return x.json(); }).then(function(j){
    clearTimeout(tm);
    if (!j || !j.ok) throw {code:(j && j.why) || "fail", list:j && j.list};
    return j;
  }, function(){ clearTimeout(tm); throw {code:"net"}; });
}
function ukWhy(err){
  var c = err && err.code;
  if (c === "none") return "図鑑にない言葉。AI判定がいまは使えない";
  if (c === "off") return "AI判定がいまは使えない。図鑑の言葉なら出せる";
  if (c === "cap") return "きょうのAI判定は上限まで使った。図鑑の言葉なら出せる";
  if (c === "busy") return "AIがこみあっている。少し待ってもう一度";
  if (c === "bad") return "判定できない言葉だった";
  if (c === "net") return "つながらなかった。電波をたしかめて、もう一度";
  return "判定に失敗した。もう一度ためしてね";
}
if (aiOff) $("aiStat").textContent = "いまはAI判定なし。図鑑の言葉で遊べる";
else ask({op:"ping"}, 20000).then(function(j){ $("aiStat").textContent = j.ai ? "図鑑にない言葉はAIが判定する" : "いまはAI判定なし。図鑑の言葉で遊べる"; },
  function(){ $("aiStat").textContent = "いまはAI判定なし。図鑑の言葉で遊べる"; });
function isDeep(r){ var x = regOf(loadReg(), r); return !!((x && x.d) || (MISS[r] && MISS[r].d)); }
function keep(r, j, known){
  var l = tidy(j.list, r);
  if (l.length || known.length){ delete MISS[r]; return saveReg(r, l, j.deep); }
  MISS[r] = {d:j.deep ? 1 : 0}; return l;   /* 見つからなかった読みは、この回だけ覚える（あとでだれかが見つけたら出せるように） */
}
function deepSearch(r){
  var known = (EMB.get(r) || []).slice(), x = regOf(loadReg(), r), have = merge(known, x ? x.l : []);
  return ask({op:"deep", r:r}, 120000).then(function(j){
    var list = merge(known, keep(r, {list:j.list, deep:1}, known)).slice(0, MAXALL);
    return {list:list, added:Math.max(0, list.length - have.length)};
  }).catch(function(err){ return {list:have, added:0, why:ukWhy(err)}; });
}
function candidates(r){
  var known = (EMB.get(r) || []).slice(), x = regOf(loadReg(), r);
  function done(extra, why, ai){ return {list:merge(known, extra).slice(0, MAXALL), why:why, ai:!!ai}; }
  if (x){
    /* 前に受け取った言葉は、すぐ出す。1日たっていたら、裏で新しい候補がないかだけ見ておく */
    if (!aiOff && !FRESH[r] && Date.now() - x.t > STALE){ FRESH[r] = 1; ask({op:"look", r:r}, 45000).then(function(j){ keep(r, j, known); }, function(){}); }
    return Promise.resolve(done(x.l, "言葉として見つからなかった", true));
  }
  if (MISS[r]) return Promise.resolve(done([], "言葉として見つからなかった", true));
  if (aiOff) return Promise.resolve(done([], "図鑑にない言葉。AI判定がいまは使えない"));
  return ask({op:"look", r:r}, known.length ? 15000 : 45000).then(function(j){
    return done(keep(r, j, known), "言葉として見つからなかった", true);
  }).catch(function(err){ return done(tidy(err && err.list, r), ukWhy(err)); });
}

/* ---- 部品 ---- */
function cardEl(f, small){
  var c = el("div", "card" + (small ? " sm" : "")); c.dataset.star = f.star;
  var top = el("div", "top");
  top.append(el("span", "stars", "★★★★★".slice(0, f.star) + "☆☆☆☆☆".slice(0, 5 - f.star)), el("span", "", GNAME[f.g] || "そのた"));
  var bd = el("div", "bd"), info = el("div", "inf"), rd = el("div", "rd");
  rd.append(el("span", "", f.r));
  if (f.bonus) rd.append(el("span", "bonus", Array.from(f.r).length + "文字 +" + f.bonus + "%"));
  info.append(el("div", "nm", f.name), rd);
  if (f.note) info.append(el("div", "nt", f.note));
  var sts = el("div", "sts");
  var at = el("div", "st at"), atV = el("b", "v", String(f.atk)), atL = el("div", "ln"); atL.append(atV);
  at.append(el("span", "lb", "⚔️ 攻撃"), atL);
  var hp = el("div", "st hp"), hpV = el("b", "v", String(f.hp)), hpL = el("div", "ln"), trk = el("div", "trk"), bar = el("div", "hpbar"), ghost = el("u"), fill = el("i");
  bar.append(ghost, fill); trk.append(bar); hpL.append(hpV, trk);
  hp.append(el("span", "lb", "❤️ HP"), hpL);
  sts.append(at, hp);
  bd.append(el("div", "emo", f.emoji), info, sts); c.append(top, bd);
  c._vals = [{el:hpV, n:f.hp}, {el:atV, n:f.atk}]; c._hpFill = fill; c._hpGhost = ghost; c._hpVal = hpV; c._hpBar = bar; c._at = at;
  return c;
}
function miniEl(f){
  var m = el("div", "mini"); m.dataset.star = f.star;
  m.append(el("div", "band", "★".repeat(f.star)), el("div", "e", f.emoji), el("div", "n", f.name), el("div", "k", f.r), el("div", "s", "❤️ " + f.hp), el("div", "s", "⚔️ " + f.atk));
  return m;
}
function countTo(node, from, to, ms, done, suf){
  var t0 = performance.now();
  (function step(now){
    var p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
    node.textContent = String(Math.round(from + (to - from) * e)) + (suf || "");
    if (p < 1) requestAnimationFrame(step); else if (done) done();
  })(t0);
}
function show(id){ ["sTitle", "sBuild", "sBattle", "sTest"].forEach(function(s){ $(s).classList.toggle("on", s === id); }); }

/* ---- 作る画面 ---- */
var S = null, uid = 0;
function tileChar(t){ return VAR[t.b] ? Array.from(VAR[t.b])[t.v] : t.b; }
function findTile(id){ return S.hand.filter(function(t){ return t.id === id; })[0]; }
function wordStr(){ return S.word.map(function(id){ return tileChar(findTile(id)); }).join(""); }
function setMsg(text, cls, spin){
  var m = $("msg"); m.className = "msg" + (cls ? " " + cls : ""); m.replaceChildren();
  if (spin) m.append(el("span", "spin"));
  m.append(document.createTextNode(text || ""));
}
function newMatch(){
  S = {round:0, fighters:[], cpu:cpuTeam(), redraw:true, hand:[], word:[], phase:"edit", opts:[], optR:"", deepR:""};
  show("sBuild"); bgmStart("main"); nextRound();
}
function dealHand(){
  S.hand = []; S.word = [];
  deal(10).forEach(function(b){ S.hand.push({id:++uid, b:b, v:0}); });
}
function nextRound(){ S.round++; S.phase = "edit"; S.deepR = ""; S.redraw = true; dealHand(); setMsg(""); render(); snd("shuffle"); }
function accept(e, r){
  var f = mk(e, r); S.fighters.push(f);
  S.phase = "made"; setMsg(""); render(); snd("card", f.star);
}
function render(){
  var pips = $("pips"); pips.replaceChildren();
  for (var i = 0; i < 3; i++){
    var f = S.fighters[i], p = el("div", "pip" + (f ? " done" : i === S.round - 1 ? " now" : ""));
    if (f) p.append(el("span", "pe", f.emoji), el("span", "pn", f.name), el("span", "pt", String(f.total)));
    else p.append(el("span", "solo", (i + 1) + "体目" + (i === S.round - 1 ? " を作る" : "")));
    pips.append(p);
  }
  var ph = S.phase, editing = ph === "edit" || ph === "judging" || ph === "pick", shown = ph === "made";
  $("ask").textContent = ph === "pick" ? "" : editing ? "文字をならべて言葉を作ろう" : ph === "choose" ? "どの「" + S.optR + "」で戦う？" : S.round < 3 ? S.round + "体目ができた！" : "3体そろった！";
  $("word").hidden = !editing; $("cardwrap").hidden = !shown; $("opts").hidden = ph !== "choose";
  if (editing) renderWord();
  if (ph === "choose") renderOpts();
  if (shown){ var cw = $("cardwrap"); if (!cw.firstChild || cw.dataset.r !== String(S.round)){ cw.replaceChildren(cardEl(S.fighters[S.fighters.length - 1], window.innerHeight < 640)); cw.dataset.r = String(S.round); } }
  renderHand();
  $("handbox").hidden = ph === "made"; $("hand").classList.toggle("dim", ph === "choose" || ph === "judging");
  var nk = S.hand.filter(function(x){ return x.keep; }).length;
  $("hhd").classList.toggle("on", ph === "pick"); $("word").classList.toggle("dim", ph === "pick");
  $("hcnt").textContent = ph !== "pick" ? "" : S.pickWarn ? "9個まで" : nk ? "のこす " + nk + "個" : "";
  $("hcnt").classList.toggle("bad", !!S.pickWarn);
  var canRedraw = S.redraw && (ph === "edit" || ph === "pick");
  $("acts").classList.toggle("one", ph === "made" || ph === "choose");
  $("acts").classList.toggle("three", canRedraw && ph === "edit");
  $("bClear").hidden = ph === "made"; $("bClear").textContent = ph === "choose" ? "言葉を作り直す" : ph === "pick" ? "やめる" : "もどす";
  $("bRedraw").hidden = !canRedraw;
  $("bRedraw").textContent = ph === "pick" ? (nk ? (10 - nk) + "個を引き直す" : "全部引き直す") : "引き直す";
  $("bSubmit").hidden = ph === "choose" || ph === "pick";
  $("bSubmit").textContent = ph === "made" ? (S.round < 3 ? (S.round + 1) + "体目を作る" : "対戦をはじめる") : ph === "judging" ? "判定中…" : "提出";
  $("bSubmit").classList.toggle("off", ph === "judging" || (ph === "edit" && S.word.length < 2));
  var canDeep = !aiOff && S.deepR && !isDeep(S.deepR) && ((ph === "edit" && wordStr() === S.deepR) || (ph === "choose" && S.optR === S.deepR && S.opts.length < MAXALL));
  $("bDeep").hidden = !canDeep;
  $("bDeep").textContent = ph === "choose" ? "ほかの意味をさがす" : "賢いAIでくわしく調べる";
  /* 候補が入りきらない画面では、えらぶ間だけ手札をかくす */
  var sb = $("sBuild"), stg = $("stage"); sb.classList.remove("tight", "tight2");
  if (ph === "choose" && stg.scrollHeight > stg.clientHeight + 1){
    sb.classList.add("tight");
    if (stg.scrollHeight > stg.clientHeight + 1) sb.classList.add("tight2");   /* それでも入りきらなければ、候補の札を少しつめる */
  }
}
function renderOpts(){
  var box = $("opts"); box.replaceChildren(); box.classList.toggle("two", S.opts.length > 3);
  S.opts.forEach(function(e){
    var used = S.fighters.some(function(f){ return f.key === S.optR + "|" + e.name; });
    var b = el("button", "opt" + (used ? " used" : "")); b.type = "button";
    b.append(el("span", "oe", e.emoji), el("span", "on", e.name), el("span", "og", used ? "もう出した" : (e.gloss || GNAME[e.g] || "")));
    b.addEventListener("click", function(){
      if (S.phase !== "choose") return;
      if (used){ setMsg("同じものは1試合に1回まで", "bad"); snd("reject"); return; }
      accept(e, S.optR);
    });
    box.append(b);
  });
}
function renderWord(){
  var w = $("word"); w.replaceChildren();
  var n = S.word.length, width = $("sBuild").clientWidth - 32;
  var ts = Math.min(60, Math.floor((width - 32) / 5), Math.floor((width - (Math.max(n, 5) - 1) * 6) / Math.max(n, 5)));
  w.style.setProperty("--t", ts + "px");
  S.word.forEach(function(id){
    var t = findTile(id), cell = el("div", "cell"); cell.dataset.id = id;
    cell.append(tileEl(t, "word"));
    if (VAR[t.b]){
      var forms = Array.from(VAR[t.b]), pill = el("button", "pill", forms[(t.v + 1) % forms.length]);
      pill.type = "button"; pill.setAttribute("aria-label", "「" + forms[(t.v + 1) % forms.length] + "」に変える");
      pill.addEventListener("click", function(){ if (S.phase !== "edit") return; t.v = (t.v + 1) % forms.length; S.deepR = ""; render(); snd("pill"); });
      cell.append(pill);
    } else cell.append(el("div", "pillsp"));
    w.append(cell);
  });
  for (var i = n; i < 5; i++){ var c = el("div", "cell"); c.append(el("div", "slot"), el("div", "pillsp")); w.append(c); }
}
function renderHand(){
  var h = $("hand"); h.replaceChildren();
  S.hand.forEach(function(t){
    if (S.word.indexOf(t.id) >= 0){ h.append(el("div", "slot")); return; }
    var d = tileEl(t, "hand");
    if (S.phase === "pick" && t.keep) d.classList.add("keep");
    if (t.fresh){ d.classList.add("fresh"); t.fresh = false; }
    h.append(d);
  });
}
function tileEl(t, where){
  var d = el("div", "tile", tileChar(t));
  d.dataset.id = t.id; d.setAttribute("role", "button");
  d.addEventListener("pointerdown", function(e){ onDown(e, t, where, d); });
  d.addEventListener("click", function(){
    if (S.phase !== "pick" || where !== "hand") return;
    if (!t.keep && S.hand.filter(function(x){ return x.keep; }).length >= 9){ S.pickWarn = true; render(); snd("reject"); return; }
    S.pickWarn = false; t.keep = !t.keep; snd(t.keep ? "place" : "remove", S.hand.filter(function(x){ return x.keep; }).length - 1);
    render();
  });
  return d;
}

/* ---- ドラッグとタップ ---- */
var drag = null;
function onDown(e, t, where, d){
  if (S.phase !== "edit" || drag) return;
  e.preventDefault();
  drag = {t:t, where:where, d:d, x:e.clientX, y:e.clientY, moved:false, ghost:null};
  try { d.setPointerCapture(e.pointerId); } catch (err){}
  d.addEventListener("pointermove", onMove); d.addEventListener("pointerup", onUp); d.addEventListener("pointercancel", onCancel);
}
function onMove(e){
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10){
    drag.moved = true;
    var r = drag.d.getBoundingClientRect(), g = drag.d.cloneNode(true);
    g.classList.add("ghost"); g.style.width = r.width + "px"; g.style.height = r.height + "px"; g.style.fontSize = getComputedStyle(drag.d).fontSize;
    document.body.append(g); drag.ghost = g; drag.w = r.width; drag.h = r.height; drag.d.classList.add("lift");
  }
  if (drag.moved) drag.ghost.style.transform = "translate(" + (e.clientX - drag.w / 2) + "px," + (e.clientY - drag.h * .95) + "px) scale(1.12)";
}
function endDrag(){
  var g = drag; drag = null; if (!g) return null;
  g.d.removeEventListener("pointermove", onMove); g.d.removeEventListener("pointerup", onUp); g.d.removeEventListener("pointercancel", onCancel);
  if (g.ghost) g.ghost.remove(); g.d.classList.remove("lift");
  return g;
}
function onCancel(){ endDrag(); }
function onUp(e){
  var g = endDrag(); if (!g || S.phase !== "edit") return;
  var id = g.t.id, at = S.word.indexOf(id);
  if (!g.moved){
    if (g.where === "hand"){ if (S.word.length >= MAXLEN){ setMsg("ならべられるのは8文字まで", "bad"); return; } S.word.push(id); snd("place", S.word.length - 1); }
    else if (at >= 0){ S.word.splice(at, 1); snd("remove"); }
  } else {
    var wz = $("word").getBoundingClientRect(), hz = $("hand").getBoundingClientRect();
    if (e.clientY < (wz.bottom + hz.top) / 2){
      if (at >= 0) S.word.splice(at, 1);
      else if (S.word.length >= MAXLEN){ setMsg("ならべられるのは8文字まで", "bad"); return; }
      var idx = S.word.length, cells = $("word").querySelectorAll(".cell[data-id]"), k = 0;
      for (var i = 0; i < cells.length; i++){
        if (cells[i].dataset.id === String(id)) continue;
        var cr = cells[i].getBoundingClientRect();
        if (e.clientX < cr.left + cr.width / 2){ idx = k; break; }
        k++;
      }
      S.word.splice(idx, 0, id); snd("place", idx);
    } else if (at >= 0){ S.word.splice(at, 1); snd("remove"); }
  }
  S.deepR = ""; setMsg(""); render();
  if (S.word.some(function(w){ return VAR[findTile(w).b]; })) setMsg("黄色いボタンで、濁点や小さい文字に変わる");
}

$("bRedraw").addEventListener("click", function(){
  if (!S.redraw) return;
  if (S.phase === "edit"){
    S.word = []; S.deepR = ""; S.hand.forEach(function(t){ t.v = 0; t.keep = false; });
    S.phase = "pick"; S.pickWarn = false; setMsg(""); render(); snd("choose"); return;
  }
  if (S.phase !== "pick") return;
  var kept = S.hand.filter(function(t){ return t.keep; }), fresh = deal(10 - kept.length, kept.map(function(t){ return t.b; }));
  kept.forEach(function(t){ t.keep = false; });
  S.hand = kept.concat(fresh.map(function(b){ return {id:++uid, b:b, v:0, fresh:true}; }))
    .sort(function(a, b){ return ORDER.indexOf(a.b) - ORDER.indexOf(b.b); });
  S.redraw = false; S.phase = "edit";
  setMsg(kept.length ? kept.length + "個のこして引き直した" : "全部引き直した"); render(); snd("shuffle");
});
$("bClear").addEventListener("click", function(){
  snd("remove");
  if (S.phase === "pick"){ S.hand.forEach(function(t){ t.keep = false; }); S.phase = "edit"; setMsg(""); render(); return; }
  if (S.phase === "choose"){ S.phase = "edit"; S.deepR = ""; setMsg(""); render(); return; }
  if (S.phase !== "edit") return;
  S.deepR = ""; S.word = []; S.hand.forEach(function(t){ t.v = 0; }); setMsg(""); render();
});
$("bSubmit").addEventListener("click", function(){
  if (S.phase === "made"){ if (S.round < 3) nextRound(); else startBattle(); return; }
  if (S.phase !== "edit") return;
  if (S.word.length < 2){ setMsg("2文字以上ならべてから提出しよう", "bad"); snd("reject"); return; }
  var r = wordStr(), round = S.round, match = S;
  snd("submit");
  S.phase = "judging"; setMsg("「" + r + "」を判定している…", "", true); render();
  candidates(r).then(function(res){
    if (S !== match || S.round !== round || S.phase !== "judging") return;
    settle(r, res.list, res.why, res.ai);
  });
});
function settle(r, list, why, ai){
  if (!list.length){ S.phase = "edit"; S.deepR = ai ? r : ""; setMsg("「" + r + "」は出せない：" + (why || "言葉として見つからなかった"), "bad"); render(); snd("reject"); return; }
  if (list.length === 1){
    if (S.fighters.some(function(f){ return f.key === r + "|" + list[0].name; })){ S.phase = "edit"; setMsg("「" + r + "」はもう出した。同じものは1試合に1回まで", "bad"); render(); snd("reject"); return; }
    accept(list[0], r); return;
  }
  S.opts = list; S.optR = r; S.deepR = r; S.phase = "choose"; setMsg("えらぶまで、強さは見えない"); render(); snd("choose");
}
$("bDeep").addEventListener("click", function(){
  var r = S.deepR, from = S.phase, round = S.round, match = S;
  if (!r || (from !== "edit" && from !== "choose")) return;
  S.phase = "judging"; setMsg("賢いAIで「" + r + "」を調べている…1分ほどかかることがある", "", true); render();
  deepSearch(r).then(function(res){
    if (S !== match || S.round !== round || S.phase !== "judging") return;
    if (from === "choose"){
      S.opts = res.list; S.phase = "choose";
      setMsg(res.added ? "候補が " + res.added + "つ ふえた" : (res.why || "ほかの意味は見つからなかった"), res.added ? "" : "bad"); render(); snd(res.added ? "choose" : "reject"); return;
    }
    if (!res.list.length){ S.phase = "edit"; S.deepR = ""; setMsg("「" + r + "」は出せない：" + (res.why || "くわしく調べても見つからなかった"), "bad"); render(); snd("reject"); return; }
    settle(r, res.list, res.why, true);
  });
});

/* ---- 対戦画面（1体ずつ、同時にぶつかる） ---- */
var B = null;
var REDUCE = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
function ph(text){ return el("div", "ph", text); }
function anim(node, frames, opts){ if (REDUCE || !node || !node.animate) return; try { node.animate(frames, opts); } catch (e){} }
function wins(side){ return B.res.filter(function(r){ return r === side; }).length; }
function paintMarks(){
  [["mkM", 0], ["mkO", 1]].forEach(function(x){
    var box = $(x[0]); box.replaceChildren();
    for (var i = 0; i < 3; i++){
      var r = B.res[i], m = el("i", r == null ? "" : r === 2 ? "d" : r === x[1] ? "w" : "l", r == null ? String(i + 1) : r === 2 ? "分" : r === x[1] ? "勝" : "負");
      box.append(m);
    }
  });
  $("wnM").textContent = wins(0) + "勝"; $("wnO").textContent = wins(1) + "勝";
}
function duelCard(f, small){
  var w = el("div", "cw"), c = cardEl(f, small);
  w.append(c); w._card = c; w._hpFill = c._hpFill; w._hpGhost = c._hpGhost; w._hpVal = c._hpVal; w._at = c._at;
  return w;
}
function rollIn(c){
  c._vals.forEach(function(v){ countTo(v.el, 0, v.n, 520); });
  anim(c._hpFill, [{width:"0%"}, {width:"100%"}], {duration:540, easing:"cubic-bezier(.2,.8,.2,1)"});
}
function startBattle(){
  B = {i:-1, lock:false, stage:"intro", me:S.fighters, op:S.cpu, res:[null, null, null], cm:null, co:null};
  paintMarks();
  $("cdM").replaceChildren(ph("じぶんの1体目")); $("cdO").replaceChildren(ph("あいての1体目"));
  $("res").classList.remove("on");
  $("bMsg").textContent = "3体そろった！"; $("bHint").textContent = "タップで1体目を出す";
  show("sBattle"); bgmStart("battle"); snd("click");
}
function showPair(){
  var i = B.i, m = B.me[i], o = B.op[i], small = window.innerHeight < 690;
  var b = B;
  B.lock = true; B.stage = "shown";
  B.cm = duelCard(m, small); B.co = duelCard(o, small);
  $("cdM").replaceChildren(B.cm); $("cdO").replaceChildren(B.co);
  $("bMsg").textContent = (i + 1) + "体目"; $("bHint").textContent = "";
  /* 札は全部そろった形で出す。出た直後に、ゲージが伸びて数字が数え上がる */
  [B.cm._card, B.co._card].forEach(function(c){ c._vals.forEach(function(v){ v.el.textContent = "0"; }); });
  snd("don");
  setTimeout(function(){ if (B !== b || B.i !== i) return; rollIn(B.cm._card); rollIn(B.co._card); snd("count", 0.5); }, 230);
  setTimeout(function(){ if (B !== b || B.i !== i) return; B.lock = false; $("bHint").textContent = "タップでぶつける！"; }, 900);
}
function showDmg(w, dmg){
  var d = el("div", "dmgf"); d.append(el("span", "", "❤️"), el("b", "", "−" + dmg)); w.append(d);
  anim(d, [{transform:"translateX(-50%) scale(.4)", opacity:0}, {transform:"translateX(-50%) scale(1.3)", opacity:1, offset:.6}, {transform:"translateX(-50%) scale(1)", opacity:1}], {duration:300});
}
/* 1体の勝負：相手の攻撃のぶんHPが減り、残ったHPの数字が大きいほうの勝ち。同じなら引き分け */
function duelResult(m, o){ var ml = m.hp - o.atk, ol = o.hp - m.atk; return ml > ol ? 0 : ml < ol ? 1 : 2; }
function drain(w, f, left){
  w._hpGhost.style.width = "100%"; w._hpGhost.style.opacity = "1";
  w._hpFill.style.width = Math.max(0, Math.round(left / f.hp * 100)) + "%";
  setTimeout(function(){ w._hpGhost.style.opacity = "0"; }, 1500);
  w._card.querySelector(".st.hp .lb").textContent = "❤️ のこりHP";
  countTo(w._hpVal, f.hp, left, 900, function(){ if (left <= 0) w._hpVal.classList.add("zero"); });
}
function clash(){
  var i = B.i, m = B.me[i], o = B.op[i], cm = B.cm, co = B.co, r = duelResult(m, o), ml = m.hp - o.atk, ol = o.hp - m.atk;
  B.lock = true; B.stage = "clashing"; $("bHint").textContent = ""; $("bMsg").textContent = "";
  snd("clash");
  function lunge(dy){ return [{transform:"translateY(0)"}, {transform:"translateY(" + (-dy * .25) + "px)", offset:.18}, {transform:"translateY(" + dy + "px)", offset:.4},
    {transform:"translateY(" + (dy * .85) + "px)", offset:.5}, {transform:"translateY(0)"}]; }
  anim(cm, lunge(-44), {duration:560, easing:"ease-in-out"}); anim(co, lunge(44), {duration:560, easing:"ease-in-out"});
  /* 1つずつ順番に見せる：ぶつかる → うけた数字 → ゲージがへる → 勝ち負け */
  setTimeout(function(){
    var fx = $("bFx"); fx.textContent = "💥";
    anim(fx, [{transform:"scale(.3)", opacity:0}, {transform:"scale(1.5)", opacity:1, offset:.3}, {transform:"scale(1.1)", opacity:0}], {duration:520});
    anim($("sBattle"), [{transform:"translate(0,0)"}, {transform:"translate(-6px,3px)"}, {transform:"translate(5px,-4px)"}, {transform:"translate(-3px,2px)"}, {transform:"translate(0,0)"}], {duration:260});
  }, 210);
  /* 相手の攻撃の数字が光ってから、そのぶんの数字が出る。目で「あの数字のぶん」とつながるように */
  var FLASH = [{transform:"scale(1)"}, {transform:"scale(1.22)", background:"#ffd43b", offset:.35}, {transform:"scale(1)"}];
  setTimeout(function(){ anim(cm._at, FLASH, {duration:520}); anim(co._at, FLASH, {duration:520}); showDmg(cm, o.atk); showDmg(co, m.atk); snd("dmg"); }, 700);
  setTimeout(function(){ drain(cm, m, ml); drain(co, o, ol); snd("count", 0.9, true); }, 1350);
  setTimeout(function(){
    B.res[i] = r; paintMarks();
    /* 勝敗を決めるのは残りHPの数字。勝ったほうの数字を目立たせる */
    if (r !== 2) (r === 0 ? cm : co)._card.querySelector(".st.hp").classList.add("best");
    cm.classList.add(r === 0 ? "won" : r === 1 ? "lost" : "even"); co.classList.add(r === 1 ? "won" : r === 0 ? "lost" : "even");
    cm.append(el("div", "badge", r === 0 ? "勝ち" : r === 1 ? "負け" : "引き分け")); co.append(el("div", "badge", r === 1 ? "勝ち" : r === 0 ? "負け" : "引き分け"));
    $("bMsg").textContent = r === 0 ? "じぶんの勝ち！" : r === 1 ? "あいての勝ち" : "引き分け";
    snd("duel", r); B.stage = "judged";
    setTimeout(function(){ B.lock = false; $("bHint").textContent = i < 2 ? "タップで次の1体" : "タップで結果を見る"; }, 450);
  }, 2550);
}
function result(){
  var w = wins(0), l = wins(1), dr = 3 - w - l, t = $("rT");
  t.className = "rt " + (w > l ? "win" : w < l ? "lose" : "");
  t.textContent = w > l ? "勝ち！" : w < l ? "負け…" : "引き分け";
  $("rM").textContent = w + "勝"; $("rO").textContent = l + "勝";
  $("rS").textContent = "多く勝ったほうの勝ち" + (dr ? "（引き分け " + dr + "）" : "");
  B.stage = "result"; $("res").classList.add("on");
  bgmQuiet(); snd(w > l ? "win" : w < l ? "lose" : "draw");
}
$("sBattle").addEventListener("click", function(){
  if (!B || B.lock || B.stage === "result" || B.stage === "clashing") return;
  if (B.stage === "shown"){ clash(); return; }
  if (B.i < 2){ B.i++; showPair(); } else result();
});
$("bAgain").addEventListener("click", function(e){ e.stopPropagation(); newMatch(); });
$("bHome").addEventListener("click", function(e){ e.stopPropagation(); show("sTitle"); bgmStart("main"); });
function sndPaint(){ $("bSnd").textContent = sndLabel(); $("bSnd2").textContent = sndLabel(); }
["bSnd", "bSnd2"].forEach(function(id){ $(id).addEventListener("click", function(){ sndCycle(); sndPaint(); }); });
sndPaint();
["bStart", "bTest", "bTestBack", "bRunQ", "bRunD", "bAgain", "bHome", "bDeep"].forEach(function(id){ $(id).addEventListener("click", function(){ snd("click"); }); });
$("bStart").addEventListener("click", newMatch);

/* ---- 判定テスト ---- */
var TESTS = [
  ["かものはし",["カモノハシ"]],["あるぱか",["アルパカ"]],["たぴおか",["タピオカ"]],["しゃもじ",["しゃもじ","杓文字"]],["そむりえ",["ソムリエ"]],
  ["なべぶた",["鍋蓋","鍋ぶた","鍋ブタ"]],["おーろら",["オーロラ"]],["いんふれ",["インフレ"]],["でじゃぶ",["デジャブ","デジャヴ"]],["ねぼう",["寝坊"]],
  ["のぶなが",["信長"]],["まさむね",["政宗","正宗"]],["ひじかた",["土方"]],["よしつね",["義経"]],["むさし",["武蔵"]],["ひみこ",["卑弥呼"]],
  ["かんう",["関羽"]],["りょふ",["呂布"]],["しばい",["司馬懿"]],["ちょうりょう",["張遼"]],["こうがい",["黄蓋"]],["かくか",["郭嘉"]],
  ["なぽれおん",["ナポレオン"]],["くれおぱとら",["クレオパトラ"]],["しーざー",["シーザー"]],
  ["いたどり",["虎杖"]],["ごじょう",["五条"]],["ふしぐろ",["伏黒"]],["くぎさき",["釘崎"]],["げとう",["夏油"]],
  ["えれん",["エレン"]],["りばい",["リヴァイ"]],["あるみん",["アルミン"]],["るふぃ",["ルフィ"]],["ちょっぱー",["チョッパー"]],
  ["たんじろう",["炭治郎"]],["ぎゆう",["義勇"]],["かかし",["カカシ"]],["べじーた",["ベジータ"]],["あーにゃ",["アーニャ"]],
  ["ふりーれん",["フリーレン"]],["まおまお",["猫猫"]],["ほわちょん",["花城"]],["しえりぇん",["謝憐"]],
  ["ぴかちゅう",["ピカチュウ"]],["くらうど",["クラウド"]],["せふぃろす",["セフィロス"]],["かーびぃ",["カービィ"]],["すらいむ",["スライム"]],
  ["あまてらす",["天照","アマテラス"]],["すさのお",["スサノオ","須佐之男","素戔嗚"]],["ぜうす",["ゼウス"]],["ぬらりひょん",["ぬらりひょん"]],["つちのこ",["ツチノコ","つちのこ"]],
  ["きしゃ",["記者","汽車"],"all"],["こうしょう",["交渉","高尚"],"all"],["はし",["橋","箸"],"all"],["たいじん",["タイ人"]],
  ["ぬぬ",[],"none"],["ほげぷー",[],"none"],["はしる",[],"none"]
];
var testBusy = false;
function runTest(tier, label){
  if (testBusy) return;
  var msg = $("tMsg"), box = $("tRes");
  testBusy = true; msg.className = "msg"; msg.replaceChildren(el("span", "spin"), document.createTextNode(label + "で調べている…" + (tier === "default" ? "1〜2分かかることがある" : "少し待ってね")));
  ask({op:"test", tier:tier === "default" ? "deep" : "quick"}, 240000).then(function(j){
    var d = j.d;
    var ok = 0, rows = [];
    TESTS.forEach(function(t){
      var got = (d && Array.isArray(d[t[0]]) ? d[t[0]] : []).filter(function(c){ return c && toHira(c.yomi) === t[0]; }).map(function(c){ return String(c.name || "").slice(0, 16); });
      function has(x){ return got.some(function(g){ return g.indexOf(x) >= 0; }); }
      var pass = t[2] === "none" ? got.length === 0 : t[2] === "all" ? t[1].every(has) : t[1].some(has);
      if (pass) ok++; else rows.push([t[0], t[2] === "none" ? "出ないのが正解" : "ほしかった: " + t[1].slice(0, 2).join(t[2] === "all" ? " と " : " / "), "出たもの: " + (got.length ? got.join("、") : "なし")]);
    });
    msg.textContent = "";
    var head = el("div", "tsum"); head.append(el("b", "", label + "： " + TESTS.length + "語中 " + ok + "語 正しく判定"), el("span", "", rows.length ? "下が、うまくいかなかった言葉" : "全部うまくいった"));
    var blk = el("div", "tblk"); blk.append(head);
    rows.forEach(function(r){ var row = el("div", "trow2"); row.append(el("b", "", r[0]), el("span", "", r[1]), el("span", "", r[2])); blk.append(row); });
    box.prepend(blk);
  }).catch(function(err){
    msg.className = "msg bad";
    msg.textContent = err && (err.code === "none" || err.code === "net") ? "いまはAIにつながらない" : err && err.code === "cap" ? "きょうのテストは上限まで使った。あしたまた試してね" : ukWhy(err);
  }).then(function(){ testBusy = false; });
}
/* 受付係の返事にかかる時間を、開くたびにはかって出す */
function netTime(){
  var n = $("tNet"), t0 = performance.now();
  if (aiOff){ n.textContent = ""; return; }
  n.textContent = "受付係の返事をはかっている…";
  ask({op:"ping"}, 20000).then(function(j){ n.textContent = "受付係の返事：" + ((performance.now() - t0) / 1000).toFixed(1) + "秒" + (j.ai ? "" : "（AIはお休み中）"); }, function(){ n.textContent = "受付係に届かない"; });
}
$("bTest").addEventListener("click", function(){ show("sTest"); netTime(); });
$("bTestBack").addEventListener("click", function(){ show("sTitle"); });
$("bRunQ").addEventListener("click", function(){ runTest("quick", "速いAI"); });
$("bRunD").addEventListener("click", function(){ runTest("default", "賢いAI"); });

["くま", "のぶなが", "じかん"].forEach(function(r){ $("tMinis").append(miniEl(mk(EMB.get(r)[0], r))); });
document.addEventListener("touchmove", function(e){ if (e.target && e.target.closest && e.target.closest(".tres")) return; e.preventDefault(); }, {passive:false});
window.__kotodama = {duelResult:duelResult, makeKit:makeKit, mk:mk, deal:deal, cpuTeam:cpuTeam, EMB:EMB, tidy:tidy, toHira:toHira};
})();
