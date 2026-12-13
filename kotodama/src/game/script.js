(function(){
"use strict";
/*__SOUND__*/
var ZUKAN_SRC = `__ZUKAN__`;
var ZUKAN2_SRC = `__ZUKAN2__`;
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
var RULE = 9, MAXST = 4995, MAXLEN = 10, MAXOPT = 6, MAXALL = 8, SH_KEY = "kotodama.shared.v2", CID_KEY = "kotodama.cid.v1", REG_MAX = 600000;
var NT_URL = "__NTFY__";   /* 友だち対戦の通り道（ntfy.sh）。build.py が入れる */
var T_WORD = 60000, T_MADE = 10000, T_GO = 30000, T_HURRY = 10, ROOM_KEY = "kotodama.room.v1.";   /* 友だち対戦：1体60秒／できた札を見せる10秒／「対戦をはじめる」を待つ30秒 */
var N = null, QS = new URLSearchParams(location.search), SLOT = (QS.get("slot") || "").replace(/[^a-z0-9]/g, "").slice(0, 4);
var NET_OK = !!(NT_URL && window.EventSource && window.crypto && crypto.subtle && crypto.getRandomValues && window.TextEncoder);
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
  var len = Array.from(r).length, b = len >= 10 ? 10 : Math.max(0, len - 2), m = 1 + b / 10;   /* 2文字 なし、3文字 +10%、4文字 +20% … 9文字 +70%、10文字だけ +100% */
  var hp = r5(e.hp * m), atk = r5(e.atk * m);
  return {r:r, zr:e.r || r, name:e.name, key:r + "|" + e.name, emoji:e.emoji, g:e.g, note:e.note, hp:hp, atk:atk, total:hp + atk, bonus:b * 10, star:starOf(hp + atk)};
}

/* 文字をくばる。pre＝もう手にある文字（同じ文字は2個まで、「ー」は1個まで、に数える）。
   ban＝引き直しで手放した文字。その引き直しでは来ない（v0.58。2026-12-12 まさちゃんの決まり：
   「のこす」に選ばなかった文字は、作りたい言葉に入らない文字だから。のこした文字は今までどおり来る） */
function deal(n, pre, ban){
  var cnt = {}, out = [], no = {}, tot = 0;
  (pre || []).forEach(function(b){ cnt[b] = (cnt[b] || 0) + 1; });
  (ban || []).forEach(function(b){ no[b] = 1; });
  var keys = Object.keys(W).filter(function(k){ return !no[k]; }), room = 0;
  keys.forEach(function(k){ room += Math.max(0, (k === "ー" ? 1 : 2) - (cnt[k] || 0)); });
  if (room < n) keys = Object.keys(W);   /* v0.74：手放した文字を外すと配りきれない時は、外さずに配る（ここで止まらないように。ふつうの遊びでは起きない：1体で手放すのは多くて20個） */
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
/* 受け取った言葉を、決まりに合うものだけにする（5きざみ。HP・攻撃はそれぞれ MAXST まで）。合わないものは使わない。
   2026-12-13：合計950の上限をなくした（まさちゃんの決まり）。MAXST は強さの上限ではなく、こわれた数字をはじくための止め（文字数ボーナスで2倍になっても4けたに収まる） */
var NAMEIDX = null;
function canon(name){   /* 同じ表記なら、同じ札（2026-12-11 まさちゃんの決まり）。「結果の漢字が一緒なら全く同じものなので同じ点数。ちがうのは、打った文字数の％だけ」。
     図鑑にある表記なら、どの読みで出ても・AIが答えても、図鑑の札（絵・ジャンル・数字・ひとこと）にする。前は人の名前・キャラ・伝説だけだったが、v0.47 で全部の言葉に広げた。
     同じ漢字で意味がちがう言葉は、図鑑のほうで表記を書き分けてある（空（から）、平和（麻雀）など） */
  if (!NAMEIDX){
    NAMEIDX = new Map();
    var add = function(l){ l.forEach(function(e){ if (!NAMEIDX.has(e.name)) NAMEIDX.set(e.name, e); }); };
    EMB.forEach(add); if (typeof BIG !== "undefined") BIG.forEach(add);
  }
  return NAMEIDX.get(name) || null;
}
function tidy(list, r){
  var seen = {}, out = [];
  (Array.isArray(list) ? list : []).forEach(function(d){
    if (!d || typeof d !== "object") return;
    var name = String(d.name || "").trim().slice(0, 16), hp = Number(d.hp), atk = Number(d.atk);
    if (!name || seen[name] || !(hp >= 5) || !(atk >= 5) || hp % 5 || atk % 5 || hp > MAXST || atk > MAXST) return;
    var g = GNAME[d.g] ? d.g : "x";
    var same = canon(name);   /* 図鑑にある表記なら、どの読みで出ても図鑑の札にする（例: いたどりゆうじ → 虎杖悠仁、とわ → 永遠） */
    if (same){ seen[name] = 1; out.push({r:r, name:name, emoji:same.emoji, g:same.g, hp:same.hp, atk:same.atk, note:same.note, gloss:String(d.gloss || "").slice(0, 12)}); return; }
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
try { localStorage.removeItem("kotodama.shared.v1"); } catch (e){}   /* 2026-12-11：通す言葉の決まりを広げた。前の決まりで覚えた判定（断られた読みなど）は捨てる */
function loadReg(){ try { var m = JSON.parse(localStorage.getItem(SH_KEY) || "{}"); return (m && typeof m === "object") ? m : {}; } catch (e){ return {}; } }
function regOf(m, r){ var x = m[r]; return (x && typeof x === "object" && Array.isArray(x.l)) ? {l:skipOut(tidy(x.l, r), r), d:x.d ? 1 : 0, t:Number(x.t) || 0} : null; }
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
/* 大きな図鑑（手で書いた第2部。zukan2.txt）。ここに出てくる読みは、同じ読みの言葉をぜんぶ書いてあるので、AIに聞きに行かない（＝待たずに出る）。
   「読み|=」の行は、「この読みは手書きの399語にある分でぜんぶ」という印。手書きの399語と同じ表記があれば、399語のほうが先 */
var BIG = new Map(), DONE = {};
ZUKAN2_SRC.split("\n").forEach(function(line){
  var p = line.split("|");
  if (p.length === 2 && p[1] === "="){ DONE[p[0]] = 1; return; }
  if (p.length !== 7) return;
  var e = {r:p[0], name:p[1], emoji:p[2], g:p[3], hp:+p[4], atk:+p[5], note:p[6], gloss:""};
  DONE[e.r] = 1;
  if ((EMB.get(e.r) || []).some(function(x){ return x.name === e.name; })) return;
  if (!BIG.has(e.r)) BIG.set(e.r, []);
  BIG.get(e.r).push(e);
});
/* のばす音の決まり（v0.48。2026-12-11 まさちゃんの決まり）：前の文字と母音が同じ「あ・い・う・え・お」は、のばす音「ー」としても読める。
     こおすたあ → こーすたー（コースター）　おおしゃん → おーしゃん（オーシャン）　けえき → けーき（ケーキ）
   ・「おう」「えい」は、のばす音にしない（こうすたー ✗、おうしゃん ✗）。母音が同じときだけ
   ・もとの読みも生きる（おおかみ は狼のまま）。図鑑を引くときに、読みかえた形も合わせて引くだけ
   ・文字数ボーナスは、打った文字数（こおすたあ＝5文字）。読みかえても文字数は変わらない
   ・わけ：「ー」の札は1組に1枚までなので、「ー」が2つある言葉（コーヒー、コースター）は、この決まりがないと作れない
   ・図鑑には、のばす音は「ー」で書く（こーすたー）。check_zukan2.py が「札で作れるか」を同じ考え方で見る */
var BOIN = {};
[["あ","あかさたなはまやらわがざだばぱぁゃ"],["い","いきしちにひみりぎじぢびぴぃ"],["う","うくすつぬふむゆるぐずづぶぷぅゅ"],["え","えけせてねへめれげぜでべぺぇ"],["お","おこそとのほもよろをごぞどぼぽぉょ"]]
  .forEach(function(p){ Array.from(p[1]).forEach(function(c){ BOIN[c] = p[0]; }); });   /* ん・っ・ー には母音がない（そのあとの文字は、のばす音にならない） */
function nobashi(r){   /* 読み r を、のばす音として読みかえた形の一覧（r そのものは入れない） */
  var a = Array.from(r), idx = [], out = [];
  for (var i = 1; i < a.length; i++) if (BOIN[a[i - 1]] === a[i]) idx.push(i);
  for (var m = 1; m < (1 << idx.length); m++){
    var b = a.slice(); idx.forEach(function(p, k){ if (m >> k & 1) b[p] = "ー"; });
    var v = b.join(""); if (v.indexOf("ーー") < 0) out.push(v);
  }
  return out;
}
function knownOf(r){   /* その読みで図鑑にある言葉。打ったままの読みが先、のばす音に読みかえた形があと */
  var out = (EMB.get(r) || []).concat(BIG.get(r) || []);
  nobashi(r).forEach(function(v){
    (EMB.get(v) || []).concat(BIG.get(v) || []).forEach(function(e){ if (!out.some(function(x){ return x.name === e.name; })) out.push(e); });
  });
  return out;
}
function doneOf(r){ return !!DONE[r] || nobashi(r).some(function(v){ return !!DONE[v]; }); }   /* 図鑑にある読み（読みかえた形もふくむ）は、AIに聞きに行かない */
/* ---- みんなが見つけた言葉（v0.72。2026-12-13 まさちゃんの決まり：「一度さがして見つけた言葉は、次からは、さがさなくても候補に入っている」） ----
   受付係の図鑑（みんなの図鑑）にある言葉のうち、大きな図鑑にある読みのもの。
   わけ：大きな図鑑にある読みは、受付係に聞きに行かない（待たずに出すため）。そのままだと、だれかが「ほかの意味をさがす」で見つけた言葉や、
         その読みが図鑑に入る前にAIが見つけていた言葉が、ほかの人のスマホでは出てこない（本物で起きた形：さたん が ミスター・サタン だけになって、サタン がかくれた）。
   ・ページを開いた時に、裏で受付係から一覧をもらう（?op=dump。図鑑の写し用の窓口をそのまま使うので、Googleの貼り直しは要らない）。もらえなくても、遊びは止めない
   ・もらった一覧は端末に覚えておき、次に開いた時は、もらう前からそれを使う
   ・図鑑と同じ表記は、図鑑の札が先（merge）。SKIP（uke_skip.txt）に書いた「読み|表記」は出さない（図鑑の言葉の、書き方ちがい など）
   ・図鑑にない読みは、今までどおり（出した時に受付係に聞く。受付係が、同じ一覧から返す） */
var EX_KEY = "kotodama.extra.v1", EX_MAX = 300000, EXTRA = {}, SKIP = {}, GLET = {};
`__SKIP__`.split("\n").forEach(function(l){ if (l) SKIP[l] = 1; });
Object.keys(GNAME).forEach(function(k){ GLET[GNAME[k]] = k; });
try { var ex0 = JSON.parse(localStorage.getItem(EX_KEY) || "null"); if (ex0 && typeof ex0 === "object" && ex0.m && typeof ex0.m === "object") EXTRA = ex0.m; } catch (e){}
function skipOut(list, r){   /* SKIP に書いた「読み|表記」を外す。読みは、打ったままの形と、のばす音に読みかえた形の両方で見る */
  var vs = [r].concat(nobashi(r));
  return list.filter(function(e){ return !vs.some(function(v){ return SKIP[v + "|" + e.name]; }); });
}
function exBuild(rows){   /* 受付係の図鑑の行（よみ・表記・絵文字・ジャンル・HP・攻撃・ひとこと・説明）から、大きな図鑑にある読みの分だけを取り出す */
  var m = {}, first = {};
  rows = rows.filter(function(w){ return Array.isArray(w) && w.length >= 8 && String(w[0]).trim() && String(w[1]).trim(); });
  rows.forEach(function(w){ var nm = String(w[1]).trim(); if (!first[nm]) first[nm] = w; });
  rows.forEach(function(w){
    var r = String(w[0]).trim(), nm = String(w[1]).trim(); if (!doneOf(r) || SKIP[r + "|" + nm] || knownOf(r).some(function(e){ return e.name === nm; })) return;   /* 図鑑にもうある言葉と、出さないと決めた言葉は、覚えない */
    var c = first[nm];   /* 同じ表記なら同じ札：先に登録された行を使う（受付係と同じ） */
    (m[r] = m[r] || []).push({name:nm, emoji:String(c[2]), g:GLET[String(c[3])] || "x", hp:Number(c[4]), atk:Number(c[5]), note:String(c[6]), gloss:String(c[7])});
  });
  return m;
}
function extraOf(r){   /* その読み（のばす音に読みかえた形もふくむ）で、みんなが見つけた言葉。大きな図鑑にある読みの時だけ */
  if (!doneOf(r)) return [];
  var out = [];
  [r].concat(nobashi(r)).forEach(function(v){ if (Array.isArray(EXTRA[v])) out = out.concat(EXTRA[v]); });
  if (!out.length) return out;
  var have = {}; knownOf(r).forEach(function(e){ have[e.name] = 1; });   /* 図鑑にもうある言葉（同じ読み・同じ表記）は、入れない */
  return skipOut(tidy(out, r), r).filter(function(e){ return !have[e.name]; });
}
var exAt = 0, EX_AGAIN = 10 * 60 * 1000;
function exFetch(){   /* 受付係から、図鑑の一覧をもらう（1回に3000行まで。続きがあれば、続けてもらう）。ページを開いた時と、試合を始める時（前にもらってから10分たっていたら） */
  if (aiOff || (exAt && Date.now() - exAt < EX_AGAIN)) return;
  exAt = Date.now();
  var rows = [], ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function(){ if (ctl) ctl.abort(); }, 60000);
  (function page(from, n){
    return fetch(UK_URL + "?op=dump&from=" + from, {signal:ctl ? ctl.signal : undefined}).then(function(x){ return x.json(); }).then(function(j){
      if (!j || !j.ok || !Array.isArray(j.rows)) throw 0;
      rows = rows.concat(j.rows);
      if (j.next != null && Number(j.next) > from && n < 30) return page(Number(j.next), n + 1);
    });
  })(0, 0).then(function(){
    clearTimeout(tm); EXTRA = exBuild(rows);
    try { var s = JSON.stringify({t:Date.now(), m:EXTRA}); if (s.length <= EX_MAX) localStorage.setItem(EX_KEY, s); else localStorage.removeItem(EX_KEY); } catch (e){}
  }, function(){ clearTimeout(tm); exAt = 0; });   /* もらえなかった時は、前に覚えた分のまま（次の試合を始める時に、もう一度もらいに行く） */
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
/* CPUの引き直し。プレイヤーと同じ決まり：いちばん強い言葉の文字をのこして、ほかを入れかえる。手放した文字は来ない */
function cpuRedraw(tiles, first, pk, ban){   /* pk：ポケットの文字。入れかわらない（同じ文字は2個まで、の数には入る）。ban：この1体のあいだに、もう手放した文字（おまけの引き直しの時。今回手放した分も、ここに足す） */
  pk = pk || []; ban = ban || [];
  var keep = [], gone = tiles.slice(), need = first ? needOf(first.r) : {};
  Object.keys(need).forEach(function(k){ for (var n = 0; n < need[k]; n++){ var i = gone.indexOf(k); if (i >= 0){ keep.push(k); gone.splice(i, 1); } } });   /* 手札にある分をのこす（足りない分はポケットの文字で作る） */
  var out = keep.concat(deal(10 - keep.length, keep.concat(pk), ban.concat(gone)));
  gone.forEach(function(k){ ban.push(k); });
  return out;
}
/* CPUのポケット（v0.59）。プレイヤーが何もしない時と同じ：ポケットに残った文字はそのまま、空きには使わなかった文字がでたらめに入る */
function cpuCarry(tiles, pk, f){
  var need = needOf(f.r), hand = tiles.slice(), keep = (pk || []).slice();
  Object.keys(need).forEach(function(k){ for (var n = 0; n < need[k]; n++){ var i = hand.indexOf(k); if (i >= 0) hand.splice(i, 1); else { i = keep.indexOf(k); if (i >= 0) keep.splice(i, 1); } } });
  while (keep.length < 2 && hand.length) keep.push(hand.splice(Math.floor(Math.random() * hand.length), 1)[0]);
  return keep;
}
/* CPUのおまけの引き直し（v0.74）。プレイヤーと同じ決まり：1試合に1回だけ、どれか1体で、引き直しをもう1回できる。
   使いどころ：1・2体目は、引き直したあとのいちばん強い言葉が CPU_AG より弱い時（CPUのふつうの1体より弱い時）。3体目は、残っていれば必ず使う（残しても意味がないので）。
   数えた（2026-12-13。ポケットあり。8000試合ずつ）：区切り 400 だと3体の合計は +0.2%、700〜900 で +2% ほど（そこが山）、「1体目で必ず使う」は +0.6%。800 にした */
var CPU_AG = 800;
function cpuTeam(pocket, again, th){   /* pocket：ポケットありの試合か（なしなら、CPUも持っていかない）。again：おまけの引き直しありの試合か。th：使いどころの区切り（数える時だけ渡す。ふだんは CPU_AG） */
  var team = [], used = {}, pool = cpuPool(), pk = [], ag = !!again; if (th == null) th = CPU_AG;   /* pk：前の1体から持ってきた文字（2体目からは、新しい10個＋ポケットの2個で作る） */
  for (var r = 0; r < 3; r++){
    var f = null, tiles = [];
    for (var tries = 0; tries < 30 && !f; tries++){
      var ban = [];
      tiles = deal(10, pk); var first = cpuPick(tiles.concat(pk), used, pool, true);
      tiles = cpuRedraw(tiles, first, pk, ban);
      if (ag){
        var mid = cpuPick(tiles.concat(pk), used, pool, true);
        if (r === 2 || !mid || mid.total < th){ tiles = cpuRedraw(tiles, mid, pk, ban); ag = false; }
      }
      f = cpuPick(tiles.concat(pk), used, pool);
    }
    if (!f) f = mk(EMB.get("いぬ")[0], "いぬ");
    used[f.r] = 1; team.push(f);
    pk = pocket && r < 2 ? cpuCarry(tiles, pk, f) : [];
  }
  return team;
}

/* ---- 受付係（みんなの図鑑と、AI判定の窓口）。AIの鍵は受付係の中だけにあり、ページは持たない ---- */
var aiOff = !UK_URL, MISS = {}, FRESH = {}, STALE = 24 * 3600 * 1000, GEN_KEY = "kotodama.gen.v1";
function genSeen(j){   // 受付係の図鑑が作り直されていたら（世代の番号が変わったら）、電話に覚えた前の判定を捨てる
  try { if (!j || typeof j.gen !== "string" || !j.gen) return; var old = localStorage.getItem(GEN_KEY);
    if (old && old !== j.gen){ localStorage.removeItem(SH_KEY); localStorage.removeItem(EX_KEY); EXTRA = {}; MISS = {}; FRESH = {}; }
    localStorage.setItem(GEN_KEY, j.gen); } catch (e){}
}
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
/* ---- すご単語：みんなが作った、6文字以上の言葉。数値は見せない・送らない（「10枚の文字札から長い言葉を作れた」ことだけをよろこぶ場所） ---- */
var SUGO_MIN = 6, WALL_KEY = "kotodama.wall.v1", wallSeq = 0;
function featTell(f){   /* 札が決まって次へ進むときに、受付係に知らせる。失敗しても遊びは止めない。時間切れの札と、CPUの札は知らせない */
  if (!f || f.to || !UK_URL || !S || Array.from(f.r).length < SUGO_MIN) return;
  S.told = S.told || {}; if (S.told[f.key]) return; S.told[f.key] = 1;
  ask({op:"feat", r:f.zr || f.r, name:f.name}, 20000).catch(function(){});   /* 図鑑の言葉は、図鑑の読み（のばす音は「ー」）で知らせる */
}
function wallClean(list){
  var seen = {}, out = [];
  (Array.isArray(list) ? list : []).forEach(function(w){
    if (!w || typeof w.r !== "string" || !/^[ぁ-んー]{6,10}$/.test(w.r) || typeof w.name !== "string" || !w.name.trim()) return;
    var name = w.name.trim().slice(0, 16), k = w.r + "|" + name; if (seen[k]) return; seen[k] = 1;
    out.push({r:w.r, name:name, emoji:typeof w.emoji === "string" ? w.emoji.slice(0, 8) : "", t:Number(w.t) || 0});
  });
  return out.sort(function(a, b){ return Array.from(b.r).length - Array.from(a.r).length || b.t - a.t; }).slice(0, 300);   /* 長い順。同じ長さなら新しい順 */
}
function wallPaint(list, note){
  var box = $("wList"), cur = 0, grp = null; box.replaceChildren();
  list.forEach(function(w){
    var len = Array.from(w.r).length, k = knownOf(w.r).filter(function(x){ return x.name === w.name; })[0], row = el("div", "wr");
    if (len !== cur){ cur = len; box.appendChild(el("h3", "wh", len + "文字")); grp = el("div", "wg"); box.appendChild(grp); }
    row.append(el("span", "we", (k && k.emoji) || firstGrapheme(w.emoji) || "✨"), el("b", "wnm", w.name), el("span", "wy", w.r));
    grp.appendChild(row);
  });
  $("wCnt").textContent = list.length ? "いま " + list.length + "こ" : "";
  $("wMsg").textContent = note || (list.length ? "" : "まだ1つもない。6文字以上の言葉を作ると、ここにのる");
}
function wallOpen(){
  var old = [], my = ++wallSeq;
  try { old = wallClean(JSON.parse(localStorage.getItem(WALL_KEY) || "[]")); } catch (e){}
  show("sWall");
  if (!UK_URL){ wallPaint([], "いまは見られない"); return; }
  wallPaint(old, "読みこんでいる…");   /* 前に見たときのものを先に出しておく */
  ask({op:"wall"}, 20000).then(function(j){
    if (my !== wallSeq) return;
    var list = wallClean(j.list);
    try { localStorage.setItem(WALL_KEY, JSON.stringify(list)); } catch (e){}
    wallPaint(list);
  }, function(){ if (my === wallSeq) wallPaint(old, old.length ? "つながらなかった。前に見たときのものを出している" : "つながらなかった。電波をたしかめて、もう一度"); });
}
/* ---- ゲームマスターの博士（v0.52。2026-12-12 まさちゃんの案） ----
   図鑑にない言葉を調べる場面のひとことを、博士のセリフにする。遊ぶ人に「AIに調べてもらう」という仕組みの言葉を見せない。
   博士の絵は、まさちゃんが用意した（はじめはフクロウの絵文字で見本を作ったが、「フクロウじゃなくてこのじいさん使えたりする？」で、こちらになった）。使うのは顔のところだけ（小さくても読める）
   （まさちゃん:「こちらはあくまでもゲームプレイヤーなので、AIに調べてもらうというシステムに気づくようなそのままのセリフはどうなんだろう」
     「ゲームマスターがいて…ほうほうほう、なるほどな…」「守るべきは面白さっていうか自然な感じ」）。
   決めたこと：
   ・短くする。待ち時間は足さない（今までの知らせと同じ場所に出すだけ）
   ・必要なことは消さない（時間がかかること、図鑑の言葉なら出せること、電波をたしかめること）
   ・「1分ほど」のような数字は出さない（まさちゃん:「現実的な数字を出すよりも、言葉で理解される言い方」）
   ・同じ場面にいくつか用意して、毎回ちがうものを出す（同じものが続かないように）
   ・図鑑の言葉は待たずに出るので、博士が出るのは、図鑑にない言葉のときだけ
   ・タイトルの説明だけは「AIの博士」と書く（どんな言葉でも札になるわけが伝わるように。うそを書かない）
   % は、読みや数に置きかわる */
var GM = {
  look: ["ほうほう、「%」とな。どれどれ…", "「%」か。ちと調べてみよう", "ふむふむ、「%」…どこかで聞いたような", "どれ、「%」をさがしてみるかの"],
  none: ["むむ、「%」は聞いたことがないのう", "「%」…はて、知らん言葉じゃ", "「%」は、どの本にも見当たらん"],
  deep: ["古い本を調べてくる。しばし待っておれ", "奥の書庫まで行ってくる。少し長くなるぞ", "じっくり調べるでな。のんびり待っておれ"],
  more: ["ほかの意味じゃな。書庫を見てくるぞ", "まだあったかのう…少し長くなるぞ"],
  deepNone: ["すまんのう、「%」は見つからんかった", "どの本にも「%」はのっておらん"],
  moreNone: ["ほかの意味は、見つからんかった", "ふむ、これで全部のようじゃ"],
  found: ["あったあった！ %つ見つけたぞ", "ほれ、%つふえたぞ"],
  e_none: ["図鑑にない言葉じゃ。わしは今、調べに出られん"],
  e_off: ["わしは今ちと休んでおる。図鑑の言葉なら出せるぞ"],
  e_cap: ["きょうはもう調べつかれた。図鑑の言葉なら出せるぞ"],
  e_busy: ["いま手がふさがっておる。少し待って、もう一度"],
  e_bad: ["その言葉は、調べられんかった"],
  e_net: ["声がとどかん。電波をたしかめて、もう一度"],
  e_fail: ["調べそこねた。すまんが、もう一度"]
};
var GMI = -1, GML = {};   /* GMI：検査用。0以上なら、いつもその番号のセリフ */
function gm(kind, x){
  var a = GM[kind] || [""], i = GMI >= 0 ? GMI % a.length : Math.floor(Math.random() * a.length);
  if (GMI < 0 && a.length > 1 && i === GML[kind]) i = (i + 1) % a.length;
  GML[kind] = i;
  return a[i].replace("%", x == null ? "" : x);
}
function ukWhy(err){
  var c = err && err.code;
  return gm(c === "none" ? "e_none" : c === "off" ? "e_off" : c === "cap" ? "e_cap" : c === "busy" ? "e_busy" : c === "bad" ? "e_bad" : c === "net" ? "e_net" : "e_fail");
}
var GM_ON = "図鑑にない言葉は、博士が調べてくれる", GM_OFF = "博士はお休み中。図鑑の言葉で遊べる";
var GM_IMG = "data:image/png;base64,__HAKASE__";
if (aiOff) $("aiStat").textContent = GM_OFF;
else ask({op:"ping"}, 20000).then(function(j){ genSeen(j); $("aiStat").textContent = j.ai ? GM_ON : GM_OFF; exFetch(); },
  function(){ $("aiStat").textContent = GM_OFF; });
function isDeep(r){ var x = regOf(loadReg(), r); return !!((x && x.d) || (MISS[r] && MISS[r].d)); }
function keep(r, j, known){
  var l = skipOut(tidy(j.list, r), r);
  if (l.length || known.length){ delete MISS[r]; return saveReg(r, l, j.deep); }
  MISS[r] = {d:j.deep ? 1 : 0}; return l;   /* 見つからなかった読みは、この回だけ覚える（あとでだれかが見つけたら出せるように） */
}
function deepSearch(r){
  var known = knownOf(r), x = regOf(loadReg(), r), have = merge(merge(known, x ? x.l : []), extraOf(r)).slice(0, MAXALL);
  return ask({op:"deep", r:r}, 120000).then(function(j){
    var list = merge(merge(known, keep(r, {list:j.list, deep:1}, known)), extraOf(r)).slice(0, MAXALL);
    return {list:list, added:Math.max(0, list.length - have.length)};
  }).catch(function(err){ return {list:have, added:0, why:ukWhy(err)}; });
}
function candidates(r){
  var known = knownOf(r), x = regOf(loadReg(), r);
  function done(extra, why, ai){ return {list:merge(known, extra).slice(0, MAXALL), why:why === "言葉として見つからなかった" ? "" : why, ai:!!ai}; }   /* why が空＝ふつうに「見つからなかった」。セリフは settle で決める */
  if (doneOf(r)) return Promise.resolve(done(merge(x && x.d ? x.l : [], extraOf(r)), "言葉として見つからなかった", true));   /* 大きな図鑑にある読み：すぐ出す（このスマホで「くわしく調べる」で足した分と、みんなが見つけた分を合わせる） */
  if (x){
    /* 前に受け取った言葉は、すぐ出す。1日たっていたら、裏で新しい候補がないかだけ見ておく */
    if (!aiOff && !FRESH[r] && Date.now() - x.t > STALE){ FRESH[r] = 1; ask({op:"look", r:r}, 45000).then(function(j){ keep(r, j, known); }, function(){}); }
    return Promise.resolve(done(x.l, "言葉として見つからなかった", true));
  }
  if (MISS[r]) return Promise.resolve(done([], "言葉として見つからなかった", true));
  if (aiOff) return Promise.resolve(done([], gm("e_none")));
  return ask({op:"look", r:r}, known.length ? 15000 : 45000).then(function(j){
    return done(keep(r, j, known), "言葉として見つからなかった", true);
  }).catch(function(err){ return done(tidy(err && err.list, r), ukWhy(err)); });
}

/* ---- 部品 ---- */
/* 虹（v0.70。2026-12-13 まさちゃんの決まり）：HPか攻撃の片方でも NIJI（1000）以上＝4けたの数字が出た札は、帯と枠を虹にする。星の数や音は、今までどおり合計で決まる */
var NIJI = 1000;
function isNiji(f){ return f.hp >= NIJI || f.atk >= NIJI; }
function cardEl(f, small){
  var c = el("div", "card" + (small ? " sm" : "")); c.dataset.star = f.star; if (isNiji(f)) c.dataset.niji = "1";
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
  var m = el("div", "mini"); m.dataset.star = f.star; if (isNiji(f)) m.dataset.niji = "1";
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
function show(id){ ["sTitle", "sBuild", "sBattle", "sTest", "sRoom", "sWall"].forEach(function(s){ $(s).classList.toggle("on", s === id); }); }

/* ---- ポケット あり／なし（v0.60。2026-12-12 まさちゃんの案：「どっちで遊ぶか選べるように。友達でもCPUでもややこしくないように」）----
   えらぶ場所はタイトルの切りかえ1つだけ。えらんだ方は端末が覚える（はじめは「あり」）。
   CPU戦：その時えらんでいる方（CPUも同じ）。友だち対戦：部屋を作った人がえらんでいた方で、2人とも遊ぶ（入る人はえらばない）。
   試合ごとの印は S.pkOn。「なし」の試合では、ポケットを出さず、次の1体へ何も持っていかない */
var PK_KEY = "kotodama.pocket.v1", pkOn = true;
try { pkOn = localStorage.getItem(PK_KEY) !== "0"; } catch (e){}
function pkPaint(){
  $("pkSw").classList.toggle("off", !pkOn); $("bPkOn").classList.toggle("on", pkOn); $("bPkOff").classList.toggle("on", !pkOn);
  $("bPkOn").setAttribute("aria-pressed", String(pkOn)); $("bPkOff").setAttribute("aria-pressed", String(!pkOn));
}
[["bPkOn", true], ["bPkOff", false]].forEach(function(x){
  $(x[0]).addEventListener("click", function(){ if (pkOn !== x[1]){ pkOn = x[1]; try { localStorage.setItem(PK_KEY, pkOn ? "1" : "0"); } catch (e){} } snd("choose"); pkPaint(); });
});
pkPaint();
/* ---- おまけの引き直し あり／なし（v0.74。2026-12-13 まさちゃんの案：「3局に1局だけ、引き直しが2回選べる」「これも言葉残しボックスのようにオンオフ選択できる形に」）----
   決まり：1試合に1回だけ、3体のうちどれか1体で、引き直しをもう1回できる。その回の引き直しを使ったあとに「引き直す」を押すと、はい／いいえ を聞く。
   ・えらぶ場所は、タイトルの切りかえ（ポケットの切りかえのとなり。絵と「あり」「なし」だけ）。端末が覚える（はじめは「あり」）
   ・CPU戦：その時えらんでいる方（CPUも同じ）。友だち対戦：部屋を作った人がえらんでいた方で、2人とも遊ぶ（ポケットと同じ）
   ・試合ごとの印は S.agOn。残っているかは S.ag。おまけを使うのは、その回のふつうの引き直しを使ったあとだけ（順番は決まっている）
   ・聞いている間も、時計は止めない（止めると、考える時間かせぎになる）
   ・その1体のあいだに手放した文字（S.gone）は、2回目の引き直しでも来ない */
/* ★ v0.76（2026-12-13 18:32 まさちゃん：「一旦なしにして。ぼくが戻そうと言ったら戻せるように」）：おまけの引き直しを、いったん外してある。
   AG_READY が false の間は、タイトルの切りかえも、「+1」も、聞く小窓も出ない。決まりは v0.73 までと同じ（CPUも、友だち対戦も）。作りと検査（t32.py）は残してある。
   ◆ 戻す時：ここを true にする → RULE を1つ上げる → build.py の「AG_READY = false」を見ている行を直す → t32.py の「本番のページ」の所を直す（指示書の 12月13日 18時32分 の記録に手順） */
var AG_READY = false;
var AG_KEY = "kotodama.again.v1", agOn = true;
try { agOn = localStorage.getItem(AG_KEY) !== "0"; } catch (e){}
function agNow(){ return AG_READY && agOn; }   /* いま始める試合は、おまけありか */
function agPaint(){
  $("agSw").hidden = !AG_READY; $("agSw").parentNode.classList.toggle("two", AG_READY);   /* 外してある間は、切りかえはポケットの1つだけ（v0.73 までと同じ見た目） */
  $("rAgI").hidden = !AG_READY; $("rAgT").hidden = !AG_READY;
  $("agSw").classList.toggle("off", !agOn); $("bAgOn").classList.toggle("on", agOn); $("bAgOff").classList.toggle("on", !agOn);
  $("bAgOn").setAttribute("aria-pressed", String(agOn)); $("bAgOff").setAttribute("aria-pressed", String(!agOn));
}
[["bAgOn", true], ["bAgOff", false]].forEach(function(x){
  $(x[0]).addEventListener("click", function(){ if (agOn !== x[1]){ agOn = x[1]; try { localStorage.setItem(AG_KEY, agOn ? "1" : "0"); } catch (e){} } snd("choose"); agPaint(); });
});
agPaint();

/* ---- 作る画面 ---- */
var S = null, uid = 0;
/* ボタンの場所（設定でえらぶ。v0.69）。b＝新しい形（「提出」はポケットの段の右。はじめはこれ）／a＝前の形（下の段に、もどす・引き直す・提出の3つ） */
var BTN_KEY = "kotodama.btn.v1", btnB = true;
try { btnB = localStorage.getItem(BTN_KEY) !== "a"; } catch (e){}
/* ポケット（v0.59）。S.pk＝[札 or null, 札 or null]。
   ・S.hand はいつも10枚。手札からポケットへ入れた札は、S.hand にも居たまま（手札のますは空いて見える。もどす時の席）
   ・前の1体から持ってきた札は、S.pk だけに居る（手札の席はない）。手札の札と入れかえると、席ごと入れかわる
   ・ポケットの札も、その回の言葉に使える。札ができた時にポケットに残っている札が、次の1体へ行く（空きは、使わなかった札からでたらめ） */
function inPk(t){ return S.pk.indexOf(t); }
function inWord(t){ return S.word.indexOf(t.id) >= 0; }
function stays(t){ return !!t.keep || inWord(t) || inPk(t) >= 0; }   /* 引き直しで入れかわらない札 */
function allTiles(){ return S.hand.concat(S.pk.filter(function(t){ return t && S.hand.indexOf(t) < 0; })); }
function stayN(){ return S.hand.filter(stays).length; }   /* 引き直しで入れかわらない手札の数（えらんだ分・言葉の欄の分・ポケットに入れた分）。10ならもう引き直せない */
function keptN(){ return S.word.length + S.hand.filter(function(t){ return t.keep && !inWord(t); }).length; }   /* 「のこす」と見えている数：言葉の欄にならべた分と、手札でえらんだ分（v0.61：見えている数に合わせた） */
function tileChar(t){ return VAR[t.b] ? Array.from(VAR[t.b])[t.v] : t.b; }
function findTile(id){ return allTiles().filter(function(t){ return t.id === id; })[0]; }
function wordStr(){ return S.word.map(function(id){ return tileChar(findTile(id)); }).join(""); }
function setMsg(text, cls, spin, owl){   /* owl：博士のセリフ（顔の札を前に付ける）。調べている間（spin）は、くるくるの印のかわりに、博士が首をかしげる */
  var m = $("msg"); m.className = "msg" + (cls ? " " + cls : "") + (owl ? " gmsay" : ""); m.replaceChildren();
  if (owl){
    var g = el("span", "gm" + (spin ? " think" : "")), im = document.createElement("img"); im.src = GM_IMG; im.alt = "博士"; im.width = 40; im.height = 40; im.draggable = false; g.append(im);
    m.append(g, el("span", "gmt", text || "")); return;   /* 顔は左、セリフは右。長いセリフは、セリフの中で折り返す */
  }
  if (spin) m.append(el("span", "spin"));
  m.append(document.createTextNode(text || ""));
}

function newMatch(){
  S = {round:0, fighters:[], cpu:cpuTeam(pkOn, agNow()), pkOn:pkOn, agOn:agNow(), ag:agNow(), gone:[], redraw:true, hand:[], word:[], pk:[null, null], arm:-1, phase:"edit", opts:[], optR:"", deepR:"", net:0, dl:0, left:0};
  show("sBuild"); bgmStart("main"); nextRound(); exFetch();
}
function dealHand(){
  S.hand = []; S.word = [];
  deal(10, S.pk.filter(Boolean).map(function(t){ return t.b; })).forEach(function(b){ S.hand.push({id:++uid, b:b, v:0}); });   /* 同じ文字は、手札＋ポケットで2個まで */
}
/* 時間のくりこし（v0.51。2026-12-12 まさちゃんの決まり）：札ができた時に時計に残っていた分は、次の1体に足す。
     1体目を5秒で作れば、2体目は 60＋55＝115秒。2体目も5秒なら、3体目は170秒。3体の合計は、だれでも最大180秒
   ・好きな体に好きなだけ使える180秒ではない。余りを次へ送るだけ（1体目は最大60秒のまま）
   ・時間切れの札は、余り0。AIの判定中は時計が止まる（前からの決まり）ので、余りはへらない。できた札を見せる10秒は、これとは別
   ・ねらい（まさちゃん）：早く作った人が損をしない＝対等。余りがあれば「最後はじっくり考えよう」となり、ただ待つ時間が考える時間に変わる
   ・余りは S.bank（ミリ秒）。took で決めて、nextRound で使う */
function nextRound(){
  var extra = S.round >= 1 ? Math.max(0, Math.min(T_WORD * 2, S.bank || 0)) : 0;
  var carry = S.pkOn && S.round >= 1 && S.carryR === S.round && S.carry ? S.carry : [null, null];   /* 前の1体から持ってきた文字（ポケットなしの試合では、いつも空） */
  featTell(S.fighters[S.round - 1]); S.round++; S.phase = "edit"; S.deepR = ""; S.solo = null; S.must = false; S.redraw = true; S.gone = []; S.arm = -1;
  S.pk = [0, 1].map(function(i){ return carry[i] ? {id:++uid, b:carry[i], v:0, fresh:false} : null; }); S.carry = null; S.arr = null; dealHand();
  S.bank = 0; S.dl = Date.now() + T_WORD + extra; S.left = 0;
  setMsg(extra >= 1000 ? "あまった" + Math.ceil(extra / 1000) + "秒をたした" : ""); render(); snd("shuffle");
}
function accept(e, r){
  var f = mk(e, r); f.src = {r:r, name:e.name, emoji:e.emoji, g:e.g, hp:e.hp, atk:e.atk, note:e.note};
  took(f);
}
function took(f){
  S.solo = S.soloNext || null; S.soloNext = null; S.must = false;
  S.fighters.push(f);
  S.bank = f.to ? 0 : Math.max(0, S.left ? S.left : S.dl ? S.dl - Date.now() : 0);   /* 時計に残っていた分。次の1体に足す（時間切れなら0） */
  var fly = carryOver(f);
  S.phase = "made"; S.left = 0; S.dl = S.round < 3 ? Date.now() + T_MADE : S.net ? 0 : Date.now() + T_GO;   /* できた札を見せる時間。3体目のあと、CPU戦は少し待って対戦へ（友だち対戦は、2人そろってから数える） */
  var sg = !f.to && !!UK_URL && Array.from(f.r).length >= SUGO_MIN;
  var nb = !f.to && f.zr && f.zr !== f.r;   /* のばす音に読みかえて見つけた札（こおすたあ → こーすたー）。何が起きたかを、ひとことで見せる */
  setMsg(f.to ? "時間切れ！" : sg ? "✨ " + Array.from(f.r).length + "文字！ すご単語だ" : nb ? "のばす音で読んだ：" + f.zr : "", f.to ? "bad" : sg ? "hot" : ""); render();
  if (f.to) snd("reject"); else snd("card", f.star);
  flyPk(fly);
  if (S.net) nCard();
}
/* 札ができた時に、次の1体へ持っていく文字を決める（1つの回に1度だけ。さがし直しで札が変わっても、変えない）。
   ポケットに残っている札（言葉に使わなかった札）はそのまま。空いているますには、使わなかった手札から、でたらめに入る。
   返すのは、動いて入る札の一覧（どこから・どのますへ）。3体目のあとは、持っていく先がないので何もしない */
function carryOver(f){
  if (!S.pkOn || S.round >= 3){ S.carry = null; S.carryR = S.round; return []; }
  if (S.carryR === S.round && S.carry) return [];
  var used = f.to ? [] : S.word.slice(), moves = [];
  var rest = S.hand.filter(function(t){ return used.indexOf(t.id) < 0 && inPk(t) < 0; });
  S.carry = [0, 1].map(function(i){
    var t = S.pk[i]; if (t && used.indexOf(t.id) < 0) return t.b;
    if (!rest.length) return null;
    var x = rest.splice(Math.floor(Math.random() * rest.length), 1)[0], d = $("hand").querySelector('.tile[data-id="' + x.id + '"]');
    moves.push({slot:i, b:x.b, from:d ? d.getBoundingClientRect() : null});
    return x.b;
  });
  S.carryR = S.round;
  return moves;
}
function flyPk(moves){
  if (!moves || !moves.length) return;
  var cells = $("pk").children, still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  S.arr = {until:Date.now() + 470, slots:moves.map(function(m){ return m.slot; })};
  moves.forEach(function(m){
    var dst = cells[m.slot], to = dst ? dst.getBoundingClientRect() : null;
    if (still || !m.from || !m.from.width || !to || !to.width) return;
    dst.style.visibility = "hidden";
    var g = el("div", "tile fly", m.b); g.style.width = m.from.width + "px"; g.style.height = m.from.height + "px"; g.style.fontSize = (m.from.width * .56) + "px";
    g.style.transform = "translate(" + m.from.left + "px," + m.from.top + "px)"; document.body.append(g);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){
      g.style.transition = "transform .42s cubic-bezier(.3,.8,.3,1)";
      g.style.transform = "translate(" + to.left + "px," + to.top + "px) scale(" + (to.width / m.from.width) + ")";
    }); });
    setTimeout(function(){ g.remove(); }, 470);
  });
  var mine = S, arr = S.arr; setTimeout(function(){   /* 入り終わったら、ぽんと出す。もう次の1体に進んでいたら、何もしない（描き直すと、つかんでいるポケットの札が落ちるので） */
    if (S !== mine || S.arr !== arr) return;
    S.arr = null; if (S.phase === "made") renderPk(true);
  }, 475);
}
function render(){
  var pips = $("pips"); pips.replaceChildren();
  for (var i = 0; i < 3; i++){
    var f = S.fighters[i], p = el("div", "pip" + (f ? " done" : i === S.round - 1 ? " now" : ""));
    if (f) p.append(el("span", "pe", f.emoji), el("span", "pn", f.name), el("span", "pt", String(f.total)));
    else {
      p.append(el("span", "solo", (i + 1) + "体目" + (i === S.round - 1 ? " を作る" : "")));
      if (i === S.round - 1){ var tm = el("b", "tm"); tm.id = "tm"; p.classList.add("tmd"); p.append(tm); }   /* 残り時間 */
    }
    pips.append(p);
  }
  var ph = S.phase, editing = ph === "edit" || ph === "judging" || ph === "pick", shown = ph === "made";
  $("ask").textContent = ph === "pick" ? "" : editing ? "文字をならべて言葉を作ろう" : ph === "choose" ? "どの「" + S.optR + "」で戦う？" : S.round < 3 ? S.round + "体目ができた！" : "3体そろった！";
  $("word").hidden = !editing; $("cardwrap").hidden = !shown; $("opts").hidden = ph !== "choose";
  if (editing) renderWord();
  if (ph === "choose") renderOpts();
  /* 大きい札は、「いま出ている札」が入れかわった時だけ描き直す（同じ札を何度も描くと、ぽんと出る動きがやり直しになる）。
     v0.71：見分けを「何体目か」から「札そのもの」に変えた。前は、同じ回のうちに「ちがう言葉だった？」でえらび直すと、前の札の絵が残った（2026-12-13 まさちゃんが見つけた） */
  if (shown){ var cw = $("cardwrap"), cf = S.fighters[S.fighters.length - 1]; if (!cw.firstChild || cw._f !== cf){ cw.replaceChildren(cardEl(cf, window.innerHeight < 640)); cw._f = cf; } }
  renderHand(); renderPk();
  $("handbox").hidden = ph === "made"; $("hand").classList.toggle("dim", ph === "choose" || ph === "judging");
  var nk = ph === "pick" ? keptN() : 0, nr = 10 - stayN();   /* nr：入れかわる手札の数 */
  $("hhd").classList.toggle("on", ph === "pick"); $("word").classList.toggle("dim", ph === "pick" && !S.word.length);
  $("hcnt").textContent = ph !== "pick" ? "" : S.pickWarn ? "9個まで" : nk ? "のこす " + nk + "個" : "";
  $("hcnt").classList.toggle("bad", !!S.pickWarn);
  var canRedraw = (S.redraw || S.ag) && (ph === "edit" || ph === "pick");   /* S.ag：おまけの引き直しが残っている（その回の分を使ったあとも、押せる） */
  if (!$("agBg").hidden && (ph !== "edit" || S.redraw || !S.ag)) agClose();   /* 聞いている間に場面が変わったら（時間切れ など）、聞くのをやめる */
  $("acts").classList.toggle("one", ph === "made" || ph === "choose");
  $("acts").classList.toggle("three", !btnB && canRedraw && ph === "edit");   /* 前の形：下の段に3つ */
  $("bClear").hidden = ph === "made" || (ph === "choose" && !!S.must);   /* さがし直したあとは、言葉の作り直しはできない（札の強さを見てからの、やり直しになるので） */ $("bClear").textContent = ph === "choose" ? "言葉を作り直す" : ph === "pick" ? "やめる" : "もどす";
  /* v0.68：「引き直す」は、使ったあとも灰色で同じ場所に残す（ボタンの場所が場面で変わらないように）。押しても何も起きない */
  $("bRedraw").hidden = btnB ? !(ph === "edit" || ph === "pick") : !canRedraw; $("bRedraw").classList.toggle("off", btnB && ph === "edit" && !S.redraw && !S.ag);
  $("bRedraw").classList.toggle("ag", !!S.ag && ph === "edit");   /* おまけが残っている間は、ボタンに「+1」の印 */
  $("bRedraw").textContent = ph === "pick" ? (nk || nr < 10 ? nr + "個を引き直す" : "全部引き直す") : "引き直す";
  /* v0.68：「提出」はポケットの段の右。札ができたあとの「◯体目を作る」「対戦をはじめる」は、今までどおり下の段（同じボタンを、置き場所だけ移す） */
  var sHome = btnB && ph !== "made" ? $("pkrow") : $("acts");   /* 前の形では、いつも下の段 */ if ($("bSubmit").parentNode !== sHome) sHome.appendChild($("bSubmit"));
  $("bSubmit").hidden = ph === "choose" || ph === "pick";
  $("bSubmit").textContent = ph === "made" ? (S.round < 3 ? (S.round + 1) + "体目を作る" : "対戦をはじめる") : ph === "judging" ? "しらべ中…" : "提出";
  $("bSubmit").classList.toggle("off", ph === "judging" || (ph === "edit" && S.word.length < 2));
  var canDeep = !aiOff && S.deepR && !isDeep(S.deepR) && ((ph === "edit" && wordStr() === S.deepR) || (ph === "choose" && S.optR === S.deepR && S.opts.length < MAXALL));
  /* 候補が1つでそのまま札になったとき：ちがう言葉だったら、賢いAIでさがし直せる（1つの読みにつき1回。友だち対戦の3体目は、もう相手に封をして送っているので出さない） */
  var canWrong = ph === "made" && !aiOff && !!S.solo && S.solo.round === S.round && S.fighters.length === S.round && !isDeep(S.solo.r) && !(S.net && S.round >= 3);
  $("bDeep").hidden = !canDeep && !canWrong;
  $("bDeep").textContent = ph === "made" ? "ちがう言葉だった？" : ph === "choose" ? "ほかの意味をさがす" : "もっとよく調べてもらう";
  /* 候補が入りきらない画面では、えらぶ間だけ手札をかくす */
  var sb = $("sBuild"), stg = $("stage"); sb.classList.remove("tight", "tight2");
  if (ph === "choose" && stg.scrollHeight > stg.clientHeight + 1){
    sb.classList.add("tight");
    if (stg.scrollHeight > stg.clientHeight + 1) sb.classList.add("tight2");   /* それでも入りきらなければ、候補の札を少しつめる */
  }
  nPaint(); if (S.net) nKeep();
}
function renderOpts(){
  var box = $("opts"); box.replaceChildren(); box.classList.toggle("two", S.opts.length > 3);
  S.opts.forEach(function(e){
    var used = S.fighters.some(function(f){ return f.name === e.name; });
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
function wordTs(n){   /* 置き場に n 文字ならべるときの、文字札1枚の大きさ */
  var width = $("sBuild").clientWidth - 32;
  return Math.min(60, Math.floor((width - 32) / 5), Math.floor((width - 10 - (Math.max(n, 5) - 1) * 6) / Math.max(n, 5)));
}
function renderWord(hole){   /* hole：つかんでいる文字が「はなすとここに入る」場所（手札から持ってきたときだけ使う）。その番号に黄色い点線のわくを描く */
  var w = $("word"); w.replaceChildren();
  var has = hole != null, n = S.word.length + (has ? 1 : 0), ts = wordTs(n);
  var put = function(){ var c = el("div", "cell drop"); c.append(el("div", "dropc"), el("div", "pillsp")); w.append(c); };
  w.style.setProperty("--t", ts + "px"); w.classList.toggle("empty", n === 0);
  S.word.forEach(function(id, i){
    if (has && i === hole) put();
    var t = findTile(id), cell = el("div", "cell"); cell.dataset.id = id;
    var te = tileEl(t, "word"); if (S.phase === "pick") te.classList.add("keep");   /* 引き直しをえらぶ間：ならべた文字は「のこす」 */
    cell.append(te);
    if (S.phase === "pick") cell.append(el("div", "pillsp"));
    else if (VAR[t.b]){
      var forms = Array.from(VAR[t.b]), pill = el("button", "pill", forms[(t.v + 1) % forms.length]);
      pill.type = "button"; pill.setAttribute("aria-label", "「" + forms[(t.v + 1) % forms.length] + "」に変える");
      pill.addEventListener("click", function(){ if (S.phase !== "edit") return; t.v = (t.v + 1) % forms.length; S.deepR = ""; render(); snd("pill"); });
      cell.append(pill);
    } else cell.append(el("div", "pillsp"));
    w.append(cell);
  });
  if (has && hole >= S.word.length) put();
  for (var i = n; i < 5; i++){ var c = el("div", "cell"); c.append(el("div", "gapc"), el("div", "pillsp")); w.append(c); }
}
/* ポケットを描く。作っている間：S.pk の札（言葉に使っている札のますは、空いて見える）。札ができた画面：次へ持っていく文字（S.carry）。
     3体そろったあとの画面では出さない（持っていく先がないので）。pop：いま入ったばかりの札を、ぽんと出す */
function renderPk(pop){
  var row = $("pkrow"), box = $("pk"), ph = S.phase, made = ph === "made";
  var show = !!S.pkOn && (made ? S.round < 3 && !!S.carry : true);   /* 作っている間は、1〜3体目のどれでも出す（v0.62：3体目だけ別あつかいにしない） */
  /* 段そのものは、「提出」がいる間（作っている間・しらべ中）は、ポケットなしでも出しておく */
  box.hidden = !show; row.hidden = !show && !(btnB && (ph === "edit" || ph === "judging")); box.replaceChildren(); if (!show) return;
  box.classList.toggle("dim", ph === "choose" || ph === "judging"); box.classList.remove("off");
  [0, 1].forEach(function(i){
    var d;
    if (made){ d = S.carry[i] ? el("div", "tile", S.carry[i]) : el("div", "slot"); if (S.carry[i]) d.style.cursor = "default"; }
    else {
      var t = S.pk[i];
      if (t && !inWord(t)){ d = tileEl(t, "pk"); if (t.fresh){ d.classList.add("fresh"); t.fresh = false; } }
      else {
        d = el("div", "slot" + (S.arm === i && !t ? " arm" : ""));
        if (!t) d.addEventListener("click", function(){   /* 空きますをタップ：次にタップした手札の文字が、ここに入る（もう一度タップでやめる） */
          if (S.phase !== "edit") return;
          S.arm = S.arm === i ? -1 : i; snd("choose"); renderPk();
        });
      }
    }
    if (S.arr && S.arr.slots.indexOf(i) >= 0 && Date.now() < S.arr.until) d.style.visibility = "hidden";
    else if (pop && made && S.carry[i]) d.classList.add("fresh");
    box.append(d);
  });
}
function renderHand(){
  var h = $("hand"); h.replaceChildren();
  S.hand.forEach(function(t){
    if (inWord(t) || inPk(t) >= 0){ h.append(el("div", "slot")); return; }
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
    if (S.phase !== "pick" || where === "pk") return;   /* ポケットの札は、引き直しで入れかわらない（えらぶ対象ではない） */
    if (where === "word"){ S.word.splice(S.word.indexOf(t.id), 1); t.v = 0; t.keep = false; S.pickWarn = false; snd("remove"); render(); return; }   /* ならべた文字をタップ：手札にもどす（＝のこさない） */
    if (!t.keep && stayN() >= 9){ S.pickWarn = true; render(); snd("reject"); return; }
    S.pickWarn = false; t.keep = !t.keep; snd(t.keep ? "place" : "remove", keptN() - 1);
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
  if (drag.moved){
    dragShow(e);
    var gx = e.clientX - drag.w / 2, gy = e.clientY - drag.h * .95, dock = drag.hole >= 0;
    if (dock){   /* 置き場の上では、持っている札を「入る場所」の真上にぴたっと寄せる（指やほかの札にかくれず、どこに入るかがひと目で分かる） */
      var m = S.word.length + (S.word.indexOf(drag.t.id) >= 0 ? 0 : 1), ts = wordTs(m), slots = Math.max(m, 5), r = $("word").getBoundingClientRect();
      gx = r.left + (r.width - (slots * ts + (slots - 1) * 6)) / 2 + drag.hole * (ts + 6) + ts / 2 - drag.w / 2;
      gy = r.top - drag.h * .72;
    }
    drag.ghost.classList.toggle("dock", dock);
    drag.ghost.style.transform = "translate(" + gx + "px," + gy + "px) scale(1.12)";
  }
}
/* つかんで動かしている間、「はなすとここに入る」場所を見せる（v0.43。まさちゃんの案：iPhoneのホーム画面のように、ほかの文字がよける）。
   手札から持ってきた文字：置き場を「入ったあとの形」に描き直して、入る所に黄色い点線のわくを出す（つかんでいる札は手札の中にあるので、置き場を描き直しても落ちない）。
   置き場の中の文字：描き直すとつかんでいる札が消えてしまうので、描き直さずに、まわりの札を横にすべらせる。
   はなしたときは、そのとき見えていた場所（drag.hole）にそのまま入れる。見えている場所と入る場所がずれないように、どちらも dropIndex で決める */
function dropIndex(x, m){   /* m：はなしたあとの文字数。指の真下のますの番号（0〜m-1）を返す */
  var r = $("word").getBoundingClientRect(), ts = wordTs(m), slots = Math.max(m, 5), left = r.left + (r.width - (slots * ts + (slots - 1) * 6)) / 2;
  return Math.max(0, Math.min(m - 1, Math.floor((x - left + 3) / (ts + 6))));
}
function slide(fn){   /* 置き場を描き直す前とあとで、同じ文字札の場所を見くらべて、すべって動いたように見せる */
  var w = $("word"), old = {};
  w.querySelectorAll(".cell[data-id]").forEach(function(c){ old[c.dataset.id] = c.getBoundingClientRect().left; });
  fn();
  w.querySelectorAll(".cell[data-id]").forEach(function(c){
    var o = old[c.dataset.id]; if (o == null) return;
    var dx = o - c.getBoundingClientRect().left; if (Math.abs(dx) < 1) return;
    c.style.transition = "none"; c.style.transform = "translateX(" + dx + "px)"; void c.offsetWidth; c.style.transition = ""; c.style.transform = "";
  });
}
/* ---- ポケットへの出し入れ ---- */
/* v0.62（2026-12-12 まさちゃん：「3体目だけ引き直せないのシステム変じゃん」）：ポケットと手札の出し入れは、1〜3体目のどれでも同じ。
   3体目でも、ポケットの文字を手札に置けば引き直しで入れかわるし、手札の文字をポケットに入れれば引き直しで入れかわらない。
   ちがいは、3体目のあとは持っていく先がないこと（carryOver）だけ */
function pkZone(e){   /* 指がポケットの上なら、ますの番号（0・1） */
  if (!S.pkOn || $("pkrow").hidden) return -1;
  var r = $("pk").getBoundingClientRect(), m = 12;
  if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) return -1;
  return e.clientX < (r.left + r.right) / 2 ? 0 : 1;
}
function toPk(t, slot){   /* 札 t をポケットのます slot へ。そこに札があれば入れかわる */
  var w = S.word.indexOf(t.id); if (w >= 0) S.word.splice(w, 1);
  t.v = 0;
  var cur = inPk(t), other = S.pk[slot];
  if (cur === slot) return;
  if (cur >= 0){ S.pk[cur] = other; S.pk[slot] = t; return; }   /* ポケットの中で、ますを入れかえる */
  if (other && S.hand.indexOf(other) < 0) S.hand[S.hand.indexOf(t)] = other;   /* 持ってきた札と入れかえ：その札が、この札の手札の席にすわる */
  S.pk[slot] = t;   /* （手札から入れた札が居たなら、その札は自分の席にもどる） */
}
/* ポケットの札 t を手札の上ではなした時に、入るますの番号（v0.61。2026-12-12 まさちゃん：「手札に置くっていうこと。必ず手札って開くじゃん、単語を出せば」）。
   自分の席がある札（その回に手札から入れた札）は、その席。持ってきた札は、空いて見えるます（言葉の欄に出した文字のます・ポケットへ入れた文字のます）のうち、いちばん近い所。
   空いたますが1つもない時だけ、いちばん近いますの文字と入れかわる */
function handDrop(t, x, y){
  var own = S.hand.indexOf(t); if (own >= 0) return own;
  var cells = $("hand").children, open = -1, od = 1e9, near = -1, nd = 1e9;
  for (var i = 0; i < cells.length; i++){
    var r = cells[i].getBoundingClientRect(), d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)), o = S.hand[i];
    if (d < nd){ nd = d; near = i; }
    if (o && (inWord(o) || inPk(o) >= 0) && d < od){ od = d; open = i; }
  }
  return open >= 0 ? open : near;
}
function toHand(t, x, y){   /* ポケットの札 t を手札へ。手札に入った札は、ふつうの手札（引き直しで入れかわる）。空いたますに入った時、そのますの持ち主（言葉の欄に出ている文字）の帰る先は、ポケットになる */
  var s = inPk(t); if (s < 0) return;
  if (S.hand.indexOf(t) >= 0){ S.pk[s] = null; return; }
  var best = handDrop(t, x, y);
  if (best < 0) return;
  var o = S.hand[best];
  S.hand[best] = t; S.pk[s] = inPk(o) >= 0 ? null : o;   /* 空いて見えるます（その札がポケットに居る）なら、ただ入る。札があれば、その札がポケットへ */
  if (S.pk[s] && !inWord(S.pk[s])) S.pk[s].v = 0;
}
function dragMark(g, hole, clear){   /* 置き場の中の文字を動かしているとき：まわりの札をずらす。置き場の外（＝手札にもどる）なら、もどる先のますを光らせる。clear：目印をぜんぶ消す */
  var at = S.word.indexOf(g.t.id), step = wordTs(S.word.length) + 6, ps = inPk(g.t), hi = S.hand.indexOf(g.t), slots = ps >= 0 ? $("pk").children : $("hand").children;
  if (ps >= 0) hi = ps;   /* ポケットの札は、ポケットのますにもどる */
  $("word").querySelectorAll(".cell[data-id]").forEach(function(c, k){
    var dx = 0;
    if (hole >= 0){ if (k === at) dx = (hole - at) * step; else if (at < k && k <= hole) dx = -step; else if (hole <= k && k < at) dx = step; }
    c.style.transform = dx ? "translateX(" + dx + "px)" : "";
    c.classList.toggle("landing", !clear && k === at && hole >= 0); c.classList.toggle("going", !clear && k === at && hole < 0);
  });
  if (slots[hi]) slots[hi].classList.toggle("back", !clear && hole < 0);
}
function dragShow(e){
  var g = drag; if (!g || !g.moved) return;
  var wz = $("word").getBoundingClientRect(), hz = $("hand").getBoundingClientRect(), inWord = e.clientY < (wz.bottom + hz.top) / 2, at = S.word.indexOf(g.t.id), hole = -1;
  var pz = pkZone(e); if (pz >= 0) inWord = false;   /* ポケットの上：はなすと、そのますに入る */
  if (inWord) hole = at >= 0 ? dropIndex(e.clientX, S.word.length) : S.word.length < MAXLEN ? dropIndex(e.clientX, S.word.length + 1) : -1;
  g.out = !inWord;
  if (pz !== g.pz){ g.pz = pz; Array.prototype.forEach.call($("pk").children, function(c, i){ c.classList.toggle("over", i === pz && c !== g.d); }); }
  var hz2 = g.where === "pk" && at < 0 && pz < 0 && !inWord ? handDrop(g.t, e.clientX, e.clientY) : -1;   /* ポケットの札を手札の上へ：入るますを光らせる */
  if (hz2 !== g.hz){ g.hz = hz2; Array.prototype.forEach.call($("hand").children, function(c, i){ c.classList.toggle("back", i === hz2 && c.classList.contains("slot")); c.classList.toggle("over", i === hz2 && c.classList.contains("tile")); }); }
  if (hole === g.hole && g.shown) return;
  g.hole = hole; g.shown = true;
  if (at < 0) slide(function(){ renderWord(hole >= 0 ? hole : null); });
  else dragMark(g, hole);
}
function endDrag(){
  var g = drag; drag = null; if (!g) return null;
  g.d.removeEventListener("pointermove", onMove); g.d.removeEventListener("pointerup", onUp); g.d.removeEventListener("pointercancel", onCancel);
  if (g.ghost) g.ghost.remove(); g.d.classList.remove("lift");
  Array.prototype.forEach.call($("pk").children, function(c){ c.classList.remove("over"); });
  if (g.hz >= 0) Array.prototype.forEach.call($("hand").children, function(c){ c.classList.remove("over", "back"); });
  if (g.shown){   /* 目印をかたづける */
    if (S.word.indexOf(g.t.id) < 0){ if ($("word").querySelector(".cell.drop")) renderWord(); }
    else dragMark(g, -1, true);
  }
  return g;
}
function onCancel(){ endDrag(); }
function onUp(e){
  if (drag && drag.moved && S.phase === "edit") dragShow(e);
  var g = endDrag(); if (!g || S.phase !== "edit") return;
  var id = g.t.id, at = S.word.indexOf(id), arm = S.arm; S.arm = -1;
  if (!g.moved){
    if (g.where === "hand" && arm >= 0){ toPk(g.t, arm); snd("place", 0); }   /* ポケットの空きますをタップしたあと：この文字がポケットに入る */
    else if (g.where === "hand" || g.where === "pk"){ if (S.word.length >= MAXLEN){ setMsg("ならべられるのは10文字まで", "bad"); return; } S.word.push(id); snd("place", S.word.length - 1); }
    else if (at >= 0){ S.word.splice(at, 1); snd("remove"); }
  } else {
    if (g.pz >= 0){ toPk(g.t, g.pz); snd("place", 0); }   /* ポケットの上ではなした */
    else if (g.out && at < 0 && g.where === "pk"){ toHand(g.t, e.clientX, e.clientY); snd("remove"); }   /* ポケットの札を、手札の上ではなした */
    else if (!g.out){   /* 置き場の上ではなした：見えていた場所（g.hole）に入れる */
      if (at < 0 && S.word.length >= MAXLEN){ setMsg("ならべられるのは10文字まで", "bad"); return; }
      if (at >= 0) S.word.splice(at, 1);
      var idx = Math.max(0, Math.min(S.word.length, g.hole >= 0 ? g.hole : S.word.length));
      S.word.splice(idx, 0, id); snd("place", idx);
    } else if (at >= 0){ S.word.splice(at, 1); snd("remove"); }
  }
  S.deepR = ""; setMsg(""); render();
  if (S.word.some(function(w){ return VAR[findTile(w).b]; })) setMsg("黄色いボタンで、濁点や小さい文字に変わる");
}

var pickAt = 0, redrawAt = 0, PICKWAIT = 350;   /* 「引き直す」と「◯個を引き直す」は同じ場所に出るので、切りかわった直後の0.35秒は受けつけない */
function toPick(){   /* のこす文字をえらぶ場面へ */
  /* 言葉の欄にならべた文字は、そのまま欄に残して「のこす」にする（ならべた＝使うつもりの文字なので） */
  S.deepR = ""; S.arm = -1; allTiles().forEach(function(t){ if (!inWord(t)) t.v = 0; t.keep = false; });
  S.phase = "pick"; S.pickWarn = false; pickAt = Date.now(); setMsg(""); render(); snd("choose");
}
var agAt = 0;
function agAsk(){ agAt = Date.now(); $("agBg").hidden = false; snd("choose"); }
function agClose(){ $("agBg").hidden = true; }
$("bAgYes").addEventListener("click", function(){
  if (Date.now() - agAt < PICKWAIT) return;   /* 出た直後の0.35秒は受けつけない（2回押しで、知らないうちに「はい」にならないように） */
  agClose(); if (S && S.phase === "edit" && !S.redraw && S.ag) toPick();
});
$("bAgNo").addEventListener("click", function(){ agClose(); snd("remove"); });
$("agBg").addEventListener("click", function(e){ if (e.target === $("agBg")) agClose(); });
$("bRedraw").addEventListener("click", function(){
  if (!S.redraw && !S.ag) return;
  if (S.phase === "edit"){
    if (S.redraw){ toPick(); return; }
    if (Date.now() - redrawAt < PICKWAIT) return;   /* 引き直した直後の0.35秒は受けつけない（「◯個を引き直す」の2回押しで、すぐ聞かれないように） */
    agAsk(); return;   /* その回の引き直しは使った：おまけを使うかを聞く */
  }
  if (S.phase !== "pick") return;
  if (Date.now() - pickAt < PICKWAIT) return;   /* 「引き直す」を2回すばやく押した時に、のこす文字を選ぶ前に引き直してしまわないように */
  var kept = S.hand.filter(stays), nk = keptN(), gone = S.hand.filter(function(t){ return !stays(t); }).map(function(t){ return t.b; });
  var have = allTiles().filter(function(t){ return S.hand.indexOf(t) < 0 || stays(t); }).map(function(t){ return t.b; });   /* 手もとに残る文字（のこした札と、ポケットの札）。同じ文字は2個まで、の数に入る */
  var was = S.gone || [];
  var fresh = deal(10 - kept.length, have, was.concat(gone)), k = 0;   /* 手放した文字（gone）は、この引き直しでは来ない。おまけの引き直しでは、その1体のあいだに前に手放した文字（was）も来ない */
  S.gone = was.concat(gone);
  /* のこした文字は、場所を動かさない。入れかわる文字のあった所に、新しい文字が入る */
  S.hand = S.hand.map(function(t){ if (stays(t)){ t.keep = false; return t; } return {id:++uid, b:fresh[k++], v:0, fresh:true}; });
  if (S.redraw) S.redraw = false; else S.ag = false;   /* その回の分を先に使う。使ったあとなら、おまけを使った */
  S.phase = "edit"; redrawAt = Date.now();
  setMsg(nk ? nk + "個のこして引き直した" : fresh.length === 10 ? "全部引き直した" : fresh.length + "個引き直した"); render(); snd("shuffle");
});
$("bClear").addEventListener("click", function(){
  snd("remove");
  if (S.phase === "pick"){ S.hand.forEach(function(t){ t.keep = false; }); S.phase = "edit"; setMsg(""); render(); return; }
  if (S.phase === "choose"){ S.phase = "edit"; S.deepR = ""; setMsg(""); render(); return; }
  if (S.phase !== "edit") return;
  S.deepR = ""; S.word = []; S.arm = -1; allTiles().forEach(function(t){ t.v = 0; }); setMsg(""); render();   /* ならべた文字を、手札とポケットへもどす（ポケットの中身はそのまま） */
});
$("bSubmit").addEventListener("click", function(){
  if (S.phase === "made"){ if (S.round < 3) nextRound(); else if (S.net) nGo(); else startBattle(S.fighters, S.cpu, 0); return; }
  if (S.phase !== "edit") return;
  if (Date.now() - redrawAt < PICKWAIT) return;   /* 前の形では「◯個を引き直す」と「提出」が同じ場所に出るので、引き直した直後の0.35秒は受けつけない */
  S.arm = -1;
  if (S.word.length < 2){ setMsg("2文字以上ならべてから提出しよう", "bad"); snd("reject"); return; }
  var r = wordStr(), round = S.round, match = S;
  snd("submit");
  S.phase = "judging"; setMsg(gm("look", r), "", true, true); render();
  candidates(r).then(function(res){
    if (S !== match || S.round !== round || S.phase !== "judging") return;
    settle(r, res.list, res.why, res.ai);
  });
});
function settle(r, list, why, ai){
  if (!list.length){ S.phase = "edit"; S.deepR = ai ? r : ""; setMsg(why || gm("none", r), "bad", false, true); render(); snd("reject"); return; }
  if (list.length === 1){
    if (S.fighters.some(function(f){ return f.name === list[0].name; })){ S.phase = "edit"; setMsg("「" + list[0].name + "」はもう出した。同じ札は1試合に1回まで", "bad"); render(); snd("reject"); return; }
    S.soloNext = {r:r, e:list[0], round:S.round, left:S.left || Math.max(1, S.dl - Date.now())};   /* 候補が1つで、えらばずに札になった。「ちがう言葉だった？」で、さがし直せるようにする */
    accept(list[0], r); return;
  }
  S.opts = list; S.optR = r; S.deepR = r; S.phase = "choose"; setMsg("えらぶまで、強さは見えない"); render(); snd("choose");
}
$("bDeep").addEventListener("click", function(){
  var r = S.deepR, from = S.phase, round = S.round, match = S;
  if (from === "made"){
    var so = S.solo;
    if (aiOff || !so || so.round !== round || S.fighters.length !== round || isDeep(so.r) || (S.net && round >= 3)) return;
    var back = S.fighters.pop(); S.solo = null;   /* できた札をいったん取り消して、さがし直す。時計は、言葉を出したときの残りにもどす（さがしている間は止まる） */
    S.phase = "judging"; S.dl = 0; S.left = so.left; setMsg(gm("more"), "", true, true); render();
    deepSearch(so.r).then(function(res){
      if (S !== match || S.round !== round || S.phase !== "judging") return;
      var list = res.list.filter(function(x){ return !S.fighters.some(function(f){ return f.name === x.name; }); });
      if (res.added && list.length > 1){
        S.opts = list; S.optR = so.r; S.deepR = so.r; S.must = true; S.phase = "choose";
        setMsg(gm("found", res.added) + "。えらび直すがよい", "", false, true); render(); snd("choose"); return;
      }
      S.fighters.push(back); S.phase = "made"; S.left = 0; S.dl = round < 3 ? Date.now() + T_MADE : S.net ? 0 : Date.now() + T_GO;
      setMsg(res.why || gm("moreNone"), "bad", false, true); render(); snd("reject");
    });
    return;
  }
  if (!r || (from !== "edit" && from !== "choose")) return;
  S.phase = "judging"; setMsg(gm(from === "choose" ? "more" : "deep"), "", true, true); render();
  deepSearch(r).then(function(res){
    if (S !== match || S.round !== round || S.phase !== "judging") return;
    if (from === "choose"){
      S.opts = res.list; S.phase = "choose";
      setMsg(res.added ? gm("found", res.added) : (res.why || gm("moreNone")), res.added ? "" : "bad", false, true); render(); snd(res.added ? "choose" : "reject"); return;
    }
    if (!res.list.length){ S.phase = "edit"; S.deepR = ""; setMsg(res.why || gm("deepNone", r), "bad", false, true); render(); snd("reject"); return; }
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
function startBattle(me, op, net){
  me.forEach(featTell);
  stReset(!!net);
  B = {i:-1, lock:false, stage:"intro", me:me, op:op, res:[null, null, null], cm:null, co:null, net:net, step:0, want:0};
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
  setTimeout(function(){ if (B !== b || B.i !== i) return; B.lock = false; $("bHint").textContent = "タップでぶつける！"; nPump(); }, 900);
}
function showDmg(w, dmg){
  var d = el("div", "dmgf"); d.append(el("span", "", "❤️"), el("b", "", "−" + dmg)); w.append(d);
  anim(d, [{transform:"translateX(-50%) scale(.4)", opacity:0}, {transform:"translateX(-50%) scale(1.3)", opacity:1, offset:.6}, {transform:"translateX(-50%) scale(1)", opacity:1}], {duration:300});
  return d;
}
/* 減る数字は、くらった間だけ見せて消す（v0.50。2026-12-12 まさちゃんの案）。
   わけ：勝ち負けを決めるのは「のこりHP」。赤くて大きい「−500」が最後まで残っていると、そちらに目が行って、「大きく減ったほうが負け」と一瞬かんちがいする
   （図鑑の札どうしで数えると、勝負のついた組の8回に1回は、勝った側のほうが大きいマイナスを受けている）。
   出ている時間：攻撃の数字が光るのと同時に出て、HPゲージが減りきるところまで。勝ち負けの札が付く前に消える */
function hideDmg(d){
  if (!d) return;
  var done = function(){ if (d.parentNode) d.parentNode.removeChild(d); };
  if (REDUCE || !d.animate){ done(); return; }
  try {
    var a = d.animate([{transform:"translateX(-50%) scale(1)", opacity:1}, {transform:"translateX(-50%) scale(.8)", opacity:0}], {duration:300, easing:"ease-in", fill:"forwards"});
    a.onfinish = done; setTimeout(done, 400);
  } catch (e){ done(); }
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
  var i = B.i, m = B.me[i], o = B.op[i], cm = B.cm, co = B.co, r = duelResult(m, o), ml = m.hp - o.atk, ol = o.hp - m.atk, b = B;
  B.lock = true; B.stage = "clashing"; $("bHint").textContent = ""; $("bMsg").textContent = "";
  snd("clash");
  function lunge(dy){ return [{transform:"translateY(0)"}, {transform:"translateY(" + (-dy * .25) + "px)", offset:.18}, {transform:"translateY(" + dy + "px)", offset:.4},
    {transform:"translateY(" + (dy * .85) + "px)", offset:.5}, {transform:"translateY(0)"}]; }
  anim(cm, lunge(-44), {duration:560, easing:"ease-in-out"}); anim(co, lunge(44), {duration:560, easing:"ease-in-out"});
  /* 1つずつ順番に見せる：ぶつかる → うけた数字 → ゲージがへる → （うけた数字が消える）→ 勝ち負け */
  setTimeout(function(){
    var fx = $("bFx"); fx.textContent = "💥";
    anim(fx, [{transform:"scale(.3)", opacity:0}, {transform:"scale(1.5)", opacity:1, offset:.3}, {transform:"scale(1.1)", opacity:0}], {duration:520});
    anim($("sBattle"), [{transform:"translate(0,0)"}, {transform:"translate(-6px,3px)"}, {transform:"translate(5px,-4px)"}, {transform:"translate(-3px,2px)"}, {transform:"translate(0,0)"}], {duration:260});
  }, 210);
  /* 相手の攻撃の数字が光ってから、そのぶんの数字が出る。目で「あの数字のぶん」とつながるように */
  var FLASH = [{transform:"scale(1)"}, {transform:"scale(1.22)", background:"#ffd43b", offset:.35}, {transform:"scale(1)"}];
  var dM = null, dO = null;
  setTimeout(function(){ anim(cm._at, FLASH, {duration:520}); anim(co._at, FLASH, {duration:520}); dM = showDmg(cm, o.atk); dO = showDmg(co, m.atk); snd("dmg"); }, 700);
  setTimeout(function(){ drain(cm, m, ml); drain(co, o, ol); snd("count", 0.9, true); }, 1350);
  setTimeout(function(){ hideDmg(dM); hideDmg(dO); }, 2150);   /* ゲージが減りきるころに消しはじめる（勝ち負けが出るのは 2550） */
  setTimeout(function(){
    if (B !== b) return;
    B.res[i] = r; paintMarks();
    /* 勝敗を決めるのは残りHPの数字。勝ったほうの数字を目立たせる */
    if (r !== 2) (r === 0 ? cm : co)._card.querySelector(".st.hp").classList.add("best");
    cm.classList.add(r === 0 ? "won" : r === 1 ? "lost" : "even"); co.classList.add(r === 1 ? "won" : r === 0 ? "lost" : "even");
    cm.append(el("div", "badge", r === 0 ? "勝ち" : r === 1 ? "負け" : "引き分け")); co.append(el("div", "badge", r === 1 ? "勝ち" : r === 0 ? "負け" : "引き分け"));
    $("bMsg").textContent = r === 0 ? "じぶんの勝ち！" : r === 1 ? "あいての勝ち" : "引き分け";
    snd("duel", r); B.stage = "judged";
    setTimeout(function(){ if (B !== b) return; B.lock = false; $("bHint").textContent = i < 2 ? "タップで次の1体" : "タップで結果を見る"; nPump(); }, 450);
  }, 2550);
}
function result(){
  var w = wins(0), l = wins(1), dr = 3 - w - l, t = $("rT");
  t.className = "rt " + (w > l ? "win" : w < l ? "lose" : "");
  t.textContent = w > l ? "勝ち！" : w < l ? "負け…" : "引き分け";
  $("rM").textContent = w + "勝"; $("rO").textContent = l + "勝";
  $("rS").textContent = "多く勝ったほうの勝ち" + (dr ? "（引き分け " + dr + "）" : "");
  B.stage = "result"; $("res").classList.add("on");
  $("bAgain").textContent = "もう一度あそぶ"; $("bAgain").classList.remove("off"); $("rN").hidden = true;
  bgmQuiet(); snd(w > l ? "win" : w < l ? "lose" : "draw");
  nPaintRes();
}
/* 1手進める：1体を出す → ぶつける → 次の1体 … → 結果 */
function bAdvance(){
  B.step++;
  if (B.stage === "shown"){ clash(); return; }
  if (B.i < 2){ B.i++; showPair(); } else result();
}
$("sBattle").addEventListener("click", function(){
  if (!$("stPanel").hidden){ stClose(); return; }
  if (!B || B.lock || B.stage === "result" || B.stage === "clashing") return;
  if (B.net) nTap(); else bAdvance();
});
$("bAgain").addEventListener("click", function(e){ e.stopPropagation(); if (N) nAgain(); else newMatch(); });
$("bHome").addEventListener("click", function(e){ e.stopPropagation(); if (N) nLeave(); else { show("sTitle"); bgmStart("main"); } });
/* ---------- 設定（v0.69）：音と、ボタンの場所。入口は、前に「♪ 音あり」があった2か所 ---------- */
function setPaint(){
  Array.from($("segSnd").children).forEach(function(b){ var on = +b.dataset.m === sndMode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  Array.from($("segBtn").children).forEach(function(b){ var on = (b.dataset.b === "b") === btnB; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
}
function setOpen(){ setPaint(); $("setBg").hidden = false; }
function setClose(){ $("setBg").hidden = true; }
["bSet", "bSet2"].forEach(function(id){ $(id).addEventListener("click", setOpen); });
$("bSetClose").addEventListener("click", setClose);
$("setBg").addEventListener("click", function(e){ if (e.target === $("setBg")) setClose(); });
$("segSnd").addEventListener("click", function(e){ var b = e.target.closest("button"); if (!b) return; sndSet(+b.dataset.m); setPaint(); });
$("segBtn").addEventListener("click", function(e){
  var b = e.target.closest("button"); if (!b) return;
  btnB = b.dataset.b === "b"; try { localStorage.setItem(BTN_KEY, btnB ? "b" : "a"); } catch (err){}
  setPaint(); snd("choose");
  if (S && $("sBuild").classList.contains("on")) render();   /* 作っている途中でも、その場で切りかわる */
});
["bStart", "bTest", "bTestBack", "bWall", "bWallBack", "bRunQ", "bRunD", "bAgain", "bHome", "bDeep", "bFriend", "bJoin", "bLeave", "bShare", "bCopy", "bQuit"].forEach(function(id){ $(id).addEventListener("click", function(){ snd("click"); }); });
$("bStart").addEventListener("click", newMatch);

/* ---- 友だち対戦 ----
   通り道は ntfy.sh（札の卓と同じ。名前は kotodama1-部屋 なので、ほかのゲームとは混ざらない）。部屋でやりとりするのは短い知らせだけ：
   hi（入った）／p（何体できたか）／c（3体そろった。中身は当てられない印だけ）／r（中身。2人とも c を出して「対戦をはじめる」を押してから）／
   s（対戦を何手目まで進めたか）／a（もう一度）／bye（部屋を出た）。
   画面は、通り道に残っている知らせを最初から読み直して組み立てる。だから、閉じて開き直しても続きから遊べる。
   決まりはCPU戦と同じ。1体を作るのは60秒まで（AIの判定中は時計を止める）。時間切れの1体は「じかんぎれ」の札になる。時計は、CPU戦でも同じように動く（v0.22から）。 */
function rnd(n, A){ var s = "", a = new Uint32Array(n); crypto.getRandomValues(a); for (var i = 0; i < n; i++) s += A.charAt(a[i] % A.length); return s; }
function sha(s){ return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(function(b){ return Array.from(new Uint8Array(b)).map(function(x){ return ("0" + x.toString(16)).slice(-2); }).join(""); }); }
function mkTimeout(i){ return {r:"", name:"じかんぎれ", key:"!to|" + i, emoji:"⏰", g:"x", note:"時間切れ", hp:5, atk:5, total:10, bonus:0, star:1, to:1, src:{to:1}}; }
/* 知らせで届いた3体（または、端末に覚えておいた自分の札）を、札の形にもどす。手書きの図鑑にある言葉は、手書きの数値を使う。決まりに合わないものがあれば null */
function teamFrom(list){
  if (!Array.isArray(list) || list.length > 3) return null;
  var out = [], seen = {};
  for (var i = 0; i < list.length; i++){
    var c = list[i], f = null;
    if (c && c.to === 1) f = mkTimeout(i + 1);
    else if (c && typeof c.r === "string" && /^[ぁ-んー]{2,10}$/.test(c.r)){
      var e = knownOf(c.r).filter(function(x){ return x.name === c.name; })[0] || tidy([c], c.r)[0];
      if (e){ f = mk(e, c.r); f.src = {r:c.r, name:e.name, emoji:e.emoji, g:e.g, hp:e.hp, atk:e.atk, note:e.note}; }
    }
    var sk = f && (f.to ? f.key : f.name);   /* 同じ名前は同じ札。ただし「じかんぎれ」は3体まで並ぶ */
    if (!f || seen[sk]) return null;
    seen[sk] = 1; out.push(f);
  }
  return out;
}
function nKey(code){ return ROOM_KEY + code + (SLOT ? "." + SLOT : ""); }
function nSave(){ if (!N) return; N.rec.at = Date.now(); try { localStorage.setItem(nKey(N.code), JSON.stringify(N.rec)); } catch (e){} }
function nLoad(code){ try { var r = JSON.parse(localStorage.getItem(nKey(code)) || "null"); if (r && typeof r === "object" && /^[a-z0-9]{12}$/.test(r.pid)) return r; } catch (e){} return null; }
function nSweep(){   /* 1日より前の部屋の覚えは捨てる */
  try {
    var old = [];
    for (var i = 0; i < localStorage.length; i++){ var k = localStorage.key(i); if (k && k.indexOf(ROOM_KEY) === 0){ var r = null; try { r = JSON.parse(localStorage.getItem(k) || "null"); } catch (e){} if (!r || !(Date.now() - r.at < 864e5)) old.push(k); } }
    old.forEach(function(k){ localStorage.removeItem(k); });
  } catch (e){}
}
/* 通り道につなぐ。切れたら1本だけつなぎ直す（間を倍ずつあける）。送るほうは、届くまで送り直す。札の卓・3枚ならべで動いている作りと同じ */
function nConnect(topic, onMsg, onOpen, warn){
  var base = NT_URL + "/" + topic, es = null, last = "all", tmr = null, wait = 1500, alive = Date.now(), closed = false, pend = [];
  function open(){
    clearTimeout(tmr); tmr = null; if (closed) return;
    try { if (es) es.close(); } catch (e){}
    alive = Date.now();
    var me = es = new EventSource(base + "/sse?since=" + last);
    me.onopen = function(){ if (me !== es) return; wait = 1500; alive = Date.now(); warn(""); onOpen(); };
    me.addEventListener("keepalive", function(){ if (me === es) alive = Date.now(); });
    me.onmessage = function(e){
      if (me !== es) return; wait = 1500; alive = Date.now();
      try { var d = JSON.parse(e.data); if (d.event && d.event !== "message") return; if (d.id) last = d.id; onMsg(JSON.parse(d.message), d.id); } catch (x){}
    };
    me.onerror = function(){ if (me !== es) return; try { me.close(); } catch (x){} if (!tmr && !closed){ tmr = setTimeout(open, wait); if (wait > 1500) warn("net"); wait = Math.min(wait * 2, 60000); } };
  }
  function rm(job){ var i = pend.indexOf(job); if (i >= 0) pend.splice(i, 1); }
  function kick(){ pend.slice().forEach(function(j){ if (j.tmr){ clearTimeout(j.tmr); j.go(); } }); }
  function vis(){ if (!document.hidden && !closed){ open(); kick(); } }
  function onl(){ if (!closed){ open(); kick(); } }
  var dog = setInterval(function(){ if (!closed && !document.hidden && Date.now() - alive > 100000) open(); }, 15000);   /* 100秒なにも来ない＝線が切れた */
  document.addEventListener("visibilitychange", vis); window.addEventListener("online", onl);
  function post(m){
    return fetch(base, {method:"POST", body:JSON.stringify(m)}).then(function(r){
      if (r.status === 429) return r.json().catch(function(){ return null; }).then(function(j){ throw (j && (j.code === 42908 || /daily|quota/i.test(j.error || ""))) ? "cap" : 429; });
      if (!r.ok) throw 0;
    });
  }
  function send(m){
    var job = {n:0, tmr:null};
    job.go = function(){
      job.tmr = null; if (closed) return;
      post(m).then(function(){ rm(job); }, function(e){
        job.n++; if (closed){ rm(job); return; }
        if (e === "cap") warn("cap"); else if (job.n >= 3) warn("net");
        job.tmr = setTimeout(job.go, e === "cap" || job.n > 20 ? 60000 : e === 429 ? Math.min(6000 * job.n, 30000) : Math.min(800 * job.n, 15000));
      });
    };
    pend.push(job); job.go();
  }
  open();
  return {send:send,
    bye:function(m){ try { fetch(base, {method:"POST", body:JSON.stringify(m), keepalive:true}).catch(function(){}); } catch (e){} },
    close:function(){ closed = true; clearTimeout(tmr); clearInterval(dog); pend.forEach(function(j){ clearTimeout(j.tmr); }); pend = [];
      document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", onl); try { if (es) es.close(); } catch (e){} }};
}
function nOpen(code, fresh){
  nSweep();
  var rec = (!fresh && nLoad(code)) || {pid:rnd(12, "abcdefghijklmnopqrstuvwxyz0123456789"), hi:0, n:0, b:null, salt:"", kk:"", h:"", go:0, at:0};
  var me = N = {code:code, rec:rec, pl:[], gone:{}, rd:{}, ids:{}, out:{}, live:false, go:false, warn:"", bad:false, vs:{}, ks:{}, gs:{}, op:"", conn:null, liveT:null, goAt:0, quitAt:0, rk:""};
  N.conn = nConnect("kotodama1-" + code.toLowerCase(), function(m, id){
    if (N !== me) return;
    if (id){ if (N.ids[id]) return; N.ids[id] = 1; }
    nApply(m); nSync();
  }, function(){
    if (N !== me || N.live || N.liveT) return;
    N.liveT = setTimeout(function(){ if (N !== me) return; N.live = true; nSync(); }, fresh ? 0 : 2000);   /* たまっていた知らせを読み終えるまで、少し待つ */
  }, function(w){ if (N !== me || N.warn === w) return; N.warn = w; if ($("sRoom").classList.contains("on")) nSync(); else if (S && S.net) nPaint(); });
  return N;
}
function nRd(n){ return N.rd[n] || (N.rd[n] = {k:{}, c:{}, r:{}, v:{}, a:{}, s:0}); }
function nAg(){ return AG_READY && (N.pl.length ? !!N.gs[N.pl[0]] : agOn); }   /* この部屋は、おまけの引き直しありか（ポケットと同じ決め方：部屋を作った人がえらんでいた方） */
function nPk(){ return N.pl.length ? !!N.ks[N.pl[0]] : pkOn; }   /* この部屋はポケットありか：部屋を作った人（1人目）がえらんでいた方。まだだれも居なければ、自分のえらんでいる方 */
/* いま何試合目か：2人とも「もう一度」を出した試合は、終わった試合 */
function nCur(){ var n = 1; while (N.pl.length === 2 && N.rd[n] && N.rd[n].a[N.pl[0]] && N.rd[n].a[N.pl[1]]) n++; return n; }
/* 知らせを1つ受け取る。同じ知らせが何度届いても、結果は同じになるように書く */
function nApply(m){
  if (!m || typeof m !== "object" || typeof m.p !== "string" || !/^[a-z0-9]{12}$/.test(m.p)) return;
  var p = m.p, t = m.t, n = m.n | 0;
  if (t === "hi"){ if (N.pl.indexOf(p) < 0 && N.pl.length < 2){ N.pl.push(p); N.vs[p] = m.v | 0; N.ks[p] = m.k ? 1 : 0; N.gs[p] = m.g ? 1 : 0; } if (N.pl.indexOf(p) >= 0) delete N.gone[p]; return; }
  if (N.pl.indexOf(p) < 0) return;   /* 部屋の2人以外の知らせは使わない */
  if (t === "bye"){ N.gone[p] = 1; return; }
  if (!(n >= 1 && n <= 9999)) return;
  var d = nRd(n);
  if (t === "p") d.k[p] = Math.max(d.k[p] || 0, Math.min(2, Math.max(0, m.k | 0)));
  else if (t === "c"){ if (!d.c[p] && /^[0-9a-f]{64}$/.test(String(m.h))) d.c[p] = m.h; }
  else if (t === "r"){
    if (d.c[p] && !d.r[p] && typeof m.s === "string" && typeof m.kk === "string" && m.kk.length <= 3000){
      d.r[p] = 1;
      var me = N;
      sha(m.s + "|" + m.kk).then(function(h){   /* 先に出した印と合うかを確かめる（そろったあとで札をすりかえられないように） */
        if (N !== me) return;
        var team = null; try { team = h === d.c[p] ? teamFrom(JSON.parse(m.kk)) : null; } catch (e){}
        if (team && team.length === 3) d.v[p] = team; else N.bad = true;
        nSync();
      });
    }
  }
  else if (t === "s") d.s = Math.max(d.s, Math.min(7, Math.max(0, m.i | 0)));
  else if (t === "a") d.a[p] = 1;
  else if (t === "e"){   /* スタンプ。番号だけを受けとる（文字は送らせない）。たまっていた古い知らせでは出さない */
    d.e = (d.e || 0) + 1;
    if (N.live && p !== N.rec.pid && d.e <= 60 && B && B.net === n) stShow(m.k | 0, false);
  }
}
/* 自分の知らせを送る。同じ知らせは、この画面を開いている間に1回だけ（届くまでの送り直しは nConnect がやる） */
function nWant(key, m){
  if (!N || !N.live || N.out[key]) return;
  N.out[key] = 1; m.p = N.rec.pid; N.conn.send(m);
}
/* 通り道の知らせと、端末に覚えてあることから、いまの画面を決める。何度呼んでもよい */
function nSync(){
  if (!N) return;
  var me = N.rec.pid, inRoom = N.pl.indexOf(me) >= 0, rec = N.rec;
  if (N.bad){ nRoom("bad"); return; }
  if (N.pl.length === 2 && !inRoom){ nRoom("full"); return; }
  if (!N.go){ nRoom(rec.hi ? "resume" : "invite"); return; }   /* 開いたばかり：ボタンを押してもらう（音を出せるようにするためでもある） */
  if (!N.live){ nRoom("conn"); return; }
  if (!inRoom) nWant("hi", {t:"hi", v:RULE, k:pkOn ? 1 : 0, g:agNow() ? 1 : 0});   /* k：ポケット あり／なし。g：おまけの引き直し あり／なし。部屋を作った人（1人目）の k・g で、2人とも遊ぶ */
  if (N.pl.length < 2 || !inRoom){ nRoom("wait"); return; }
  var op = N.op = N.pl[0] === me ? N.pl[1] : N.pl[0], n = nCur(), d = nRd(n);
  if ((N.vs[me] | 0) !== (N.vs[op] | 0)){ nRoom("ver"); return; }   /* 片方だけ古い版だと、札の強さの計算が食いちがう */
  if (rec.n !== n){ rec.n = n; rec.b = null; rec.salt = rec.kk = rec.h = ""; rec.go = 0; N.goAt = 0; nSave(); }   /* 新しい試合 */
  if (d.v[me] && d.v[op]){   /* 2人とも中身を出した：対戦 */
    if (!B || B.net !== n) nBattle(n, d.v[me], d.v[op], d.s);
    else { B.want = Math.max(B.want, d.s); nPump(); nPaintRes(); }
    return;
  }
  var fresh = !S || S.net !== n;
  if (fresh) nBuild(n);
  if (rec.kk){
    if (!d.c[me]) nWant("c" + n, {t:"c", n:n, h:rec.h});
    else if (d.c[op]){
      if (!N.goAt) N.goAt = Date.now() + T_GO;
      if (rec.go === n && !d.r[me]) nWant("r" + n, {t:"r", n:n, s:rec.salt, kk:rec.kk});
    }
  }
  if (fresh || S.phase === "made") render(); else nPaint();   /* 文字をならべている途中は、画面を作り直さない（つかんでいる文字札が落ちないように） */
}
function nRoom(kind){
  var url = location.href.split("#")[0].split("?")[0] + "?r=" + N.code, w = N.warn;
  show("sRoom");
  $("rLead").textContent = kind === "wait" ? "このURLを友だちに送ってね。友だちが開いたら、はじまる。" : kind === "invite" ? "友だちから、対戦のさそいが来ているよ。" : kind === "resume" ? "対戦のつづきがあるよ。"
    : kind === "full" ? "この部屋は、もう2人で遊んでいる。新しい部屋を作ってね。" : kind === "bad" ? "通信の中身が合わなかった。新しい部屋で、もう一度ためしてね。" : kind === "ver" ? "友だちとゲームの版がちがうみたい。2人とも開き直して、新しい部屋で遊んでね。" : "";
  $("rUrl").hidden = kind !== "wait"; $("rUrl").textContent = url;
  var pkShow = kind === "wait" || ((kind === "invite" || kind === "resume") && N.pl.length >= 1);   /* この部屋のポケット あり／なし（入る人にも、どっちか分かるように） */
  $("rPk").hidden = !pkShow; $("rPk").classList.toggle("off", !nPk()); $("rPkT").textContent = nPk() ? "あり" : "なし";
  $("rAgI").classList.toggle("off", !nAg()); $("rAgT").textContent = nAg() ? "あり" : "なし";
  $("bShare").hidden = kind !== "wait" || !navigator.share; $("bCopy").hidden = kind !== "wait"; $("bCopy").className = navigator.share ? "btn" : "btn go big";
  $("bJoin").hidden = !(kind === "invite" || kind === "resume"); $("bJoin").textContent = kind === "resume" ? "つづきから遊ぶ" : "対戦に入る";
  $("bLeave").textContent = kind === "full" || kind === "bad" || kind === "ver" ? "タイトルへ" : "やめる";
  $("rHow").hidden = kind !== "invite";   /* はじめての友だちに、あそび方を見せる */
  if (N.rk !== kind + "|" + w){   /* 同じ中身なら書き直さない（くるくるが止まらないように） */
    N.rk = kind + "|" + w;
    var m = $("rMsg"), t = w === "cap" ? "通信が、きょうの上限に来た。あしたまた遊んでね" : w === "net" ? "つながりにくい…電波をたしかめてね" : kind === "wait" ? "友だちを待っている…" : kind === "conn" ? "つないでいる…" : "";
    m.className = "msg" + (w ? " bad" : ""); m.replaceChildren();
    if (!w && (kind === "wait" || kind === "conn")) m.append(el("span", "spin"));
    m.append(document.createTextNode(t));
  }
}
/* 作る画面をはじめる。途中まで作ってあれば、そこから（手札と残り時間も、閉じる前のまま） */
function nBuild(n){
  var b = N.rec.b, fs = b && b.n === n ? teamFrom(b.fs) : null;
  B = null; $("res").classList.remove("on");
  S = {round:0, fighters:[], cpu:null, pkOn:nPk(), agOn:nAg(), ag:nAg(), gone:[], redraw:true, hand:[], word:[], pk:[null, null], arm:-1, phase:"edit", opts:[], optR:"", deepR:"", net:n, dl:0, left:0};
  show("sBuild"); bgmStart("main");
  if (fs && b.round >= 1 && b.round <= 3 && fs.length <= b.round && fs.length >= b.round - 1 && Array.isArray(b.hand) && b.hand.length === 10){
    S.fighters = fs; S.round = b.round; S.redraw = !!b.redraw; S.ag = S.agOn && !!b.ag; S.gone = Array.isArray(b.gone) ? b.gone.filter(function(k){ return !!W[k]; }) : [];
    S.hand = b.hand.map(function(t){ return {id:++uid, b:W[t && t.b] ? t.b : "ん", v:0}; });
    if (S.pkOn && Array.isArray(b.pk)) S.pk = [0, 1].map(function(i){   /* ポケット：手札から入れた札（h＝手札の席）は同じ札を指す。持ってきた札は作り直す */
      var x = b.pk[i]; if (!x || !W[x.b]) return null;
      return x.h >= 0 && x.h < 10 && S.hand[x.h].b === x.b ? S.hand[x.h] : {id:++uid, b:x.b, v:0};
    });
    if (S.pkOn && Array.isArray(b.carry) && b.carryR === S.round){ S.carry = [0, 1].map(function(i){ return W[b.carry[i]] ? b.carry[i] : null; }); S.carryR = S.round; }
    S.phase = fs.length >= S.round ? "made" : "edit";
    S.bank = S.phase === "made" ? Math.max(0, Math.min(T_WORD * 2, Number(b.bank) || 0)) : 0;   /* できた札の画面で閉じていたら、くりこす余りも元にもどす */
    S.dl = S.phase === "made" ? (S.round < 3 ? Date.now() + T_MADE : 0) : b.left > 0 ? Date.now() + b.left : (b.dl || Date.now() + T_WORD);
    setMsg("");
    if (fs.length === 3 && !N.rec.kk) nSeal();
  } else nextRound();
}
/* 作っている途中を、端末に覚える（開き直しても、同じ手札・同じ残り時間から） */
function nKeep(){
  if (!N || !S || !S.net) return;
  N.rec.b = {n:S.net, round:S.round, fs:S.fighters.map(function(f){ return f.src; }), hand:S.hand.map(function(t){ return {b:t.b}; }), redraw:S.redraw, ag:S.ag ? 1 : 0, gone:S.gone || [], dl:S.dl, left:S.phase === "judging" ? S.left : 0, bank:S.bank || 0,
    pk:S.pk.map(function(t){ return t ? {b:t.b, h:S.hand.indexOf(t)} : null; }), carry:S.carry || null, carryR:S.carryR || 0};
  nSave();
}
/* 1体できた：何体目かだけを知らせる。3体そろったら、中身を当てられない印（c）を作る */
function nCard(){
  var k = S.fighters.length;
  if (k < 3){ nWant("p" + S.net + "." + k, {t:"p", n:S.net, k:k}); return; }
  nSeal();
}
function nSeal(){
  var me = N, n = S.net, kk = JSON.stringify(S.fighters.map(function(f){ return f.src; })), salt = rnd(32, "0123456789abcdef");
  sha(salt + "|" + kk).then(function(h){ if (N !== me || N.rec.n !== n || N.rec.kk) return; N.rec.kk = kk; N.rec.salt = salt; N.rec.h = h; nSave(); nSync(); });
}
/* 「対戦をはじめる」を押した：自分の3体の中身を出す。2人とも出したら、対戦がはじまる */
function nGo(){
  var d = nRd(S.net);
  if (!N.rec.kk || !d.c[N.rec.pid] || !d.c[N.op] || N.rec.go === S.net) return;
  N.rec.go = S.net; nSave(); nSync();
}
/* 作る画面の、時計まわりの表示（CPU戦も友だち対戦も同じ）：残り時間、ボタンの文字。友だち対戦のときは、あいてのようすも */
function nPaint(){
  if (!S || (S.net && !N)) return;
  var net = !!S.net, b = $("bSubmit"), now = Date.now();
  if (net){
    var d = nRd(S.net), me = N.rec.pid, op = N.op, k = d.c[op] ? 3 : (d.k[op] || 0);
    $("opSt").textContent = N.warn === "cap" ? "通信がきょうの上限に来た" : N.warn === "net" ? "つながりにくい…" : N.gone[op] ? "あいて：部屋を出た" : "あいて：" + (k === 3 ? "3体そろった！" : k ? k + "体できた" : "作っている…");
    $("bQuit").hidden = false;
    if (!(N.quitAt && now - N.quitAt < 3000)) $("bQuit").textContent = "部屋を出る";
  }
  var tm = $("tm"), big = $("tmBig"), s = Math.ceil((S.phase === "judging" && S.left ? S.left : Math.max(0, S.dl - now)) / 1000);
  if (tm){ tm.textContent = "のこり " + s + "秒"; tm.classList.toggle("hot", s <= 10); }
  /* のこり10秒からは、手札のすぐ上に大きく出す（上の小さい表示は、文字札を見ていると気づかないので）。えらんでいる途中は、候補の下の知らせに出す */
  var hurry = s <= T_HURRY && S.dl > 0, txt = "のこり " + s + "秒";
  if (hurry && (S.phase === "edit" || S.phase === "pick")){
    big.classList.toggle("up", S.phase === "pick");
    if (big.hidden || big.textContent !== txt){ big.hidden = false; big.textContent = txt; big.classList.remove("tick"); void big.offsetWidth; big.classList.add("tick"); }
  } else big.hidden = true;
  if (hurry && S.phase === "choose" && S.hurryS !== s){ S.hurryS = s; setMsg(txt + "！ えらばないと一番上に決まる", "hot"); }
  if (S.phase !== "made") return;
  if (S.round < 3){ b.textContent = (S.round + 1) + "体目を作る（" + Math.max(0, Math.ceil((S.dl - now) / 1000)) + "）"; return; }
  if (!net){ b.textContent = "対戦をはじめる（" + Math.max(0, Math.ceil((S.dl - now) / 1000)) + "）"; return; }
  var both = !!(d.c[me] && d.c[op]), went = N.rec.go === S.net;
  b.textContent = !both ? "あいてを待っている…" : went ? "あいてのタップを待っている…" : "対戦をはじめる" + (N.goAt ? "（" + Math.max(0, Math.ceil((N.goAt - now) / 1000)) + "）" : "");
  b.classList.toggle("off", !both || went);
}
/* 時間切れ：候補をえらんでいる途中なら、いちばん上の候補に決まる。そうでなければ「じかんぎれ」の札 */
function nTimeout(){
  if (drag) endDrag();
  if (S.phase === "choose"){
    var e = S.opts.filter(function(x){ return !S.fighters.some(function(f){ return f.name === x.name; }); })[0];
    if (e){ accept(e, S.optR); setMsg("時間切れ。いちばん上の候補に決まった"); return; }
  }
  took(mkTimeout(S.round));
}
setInterval(function(){
  if (!S || (S.net && !N) || !$("sBuild").classList.contains("on")) return;
  var now = Date.now();
  if (S.phase === "judging"){ if (!S.left && S.dl){ S.left = Math.max(1, S.dl - now); S.dl = 0; } nPaint(); return; }   /* AIの判定中は、時計を止める */
  if (S.left){ S.dl = now + S.left; S.left = 0; }
  if (S.phase === "made"){
    if (S.round < 3){ if (S.dl && now >= S.dl){ nextRound(); return; } }
    else if (S.net){ if (N.goAt && now >= N.goAt && N.rec.go !== S.net) nGo(); }
    else if (S.dl && now >= S.dl){ startBattle(S.fighters, S.cpu, 0); return; }
    nPaint(); return;
  }
  if (S.dl && now >= S.dl){ nTimeout(); return; }
  nPaint();
}, 250);
/* 対戦：2人の画面を同じところまで進める。どちらかがタップしたら、2人とも1手進む。開き直したときは、いまの1体から見せる */
function nBattle(n, mine, theirs, want){
  S = null;
  startBattle(mine, theirs, n);
  var s0 = want >= 1 ? 2 * Math.floor((want - 1) / 2) : 0;
  for (var j = 0; j < s0 / 2; j++) B.res[j] = duelResult(mine[j], theirs[j]);
  B.step = s0; B.i = s0 / 2 - 1; B.want = want;
  if (s0){ B.stage = "judged"; paintMarks(); $("bMsg").textContent = ""; $("bHint").textContent = ""; }
  nPump();
}
/* スタンプ：友だち対戦の、札を見せ合う画面と結果の画面で使う。2秒に1回、1試合20回まで（通り道に1日の上限があるため） */
var STAMPS = [["すっご！", "#ff8fab"], ["つよ！", "#ffd43b"], ["やるやん", "#8ce0c4"], ["天才か", "#c5a3ff"], ["なにそれ！？", "#8fd3ff"], ["草", "#b6f08a"], ["うそやん…", "#ffd9c7"], ["まいった", "#d9dcf0"], ["もう一回！", "#ffb86b"]];
var ST = {at:0, n:0};
function stClose(){ $("stPanel").hidden = true; $("bStamp").classList.remove("on"); $("bStamp2").classList.remove("on"); }
function stReset(net){ ST = {at:0, n:0}; stClose(); $("bStamp").hidden = $("bStamp2").hidden = !net; Array.prototype.forEach.call(document.querySelectorAll(".stamp"), function(e){ e.remove(); }); }
function stShow(k, mine){
  var def = STAMPS[k]; if (!def || !$("sBattle").classList.contains("on")) return;
  var e = document.createElement("div"); e.className = "stamp"; e.textContent = def[0]; e.style.background = def[1];
  if (!mine){ var w = document.createElement("small"); w.textContent = "あいて"; e.appendChild(w); }
  var res = B && B.stage === "result", card = $(mine ? "cdM" : "cdO").getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
  e.style.right = Math.max(10, vw - card.right + 14) + "px";
  if (res){ if (mine) e.style.bottom = "20px"; else e.style.top = "26px"; }
  else if (mine) e.style.top = Math.max(8, card.top - 18) + "px";
  else e.style.top = Math.min(vh - 70, card.bottom - 46) + "px";
  Array.prototype.forEach.call(document.querySelectorAll(".stamp" + (mine ? ".mine" : ":not(.mine)")), function(x){ x.remove(); });   /* 同じ側に重ねない */
  if (mine) e.classList.add("mine");
  $("sBattle").appendChild(e); snd("pill");
  setTimeout(function(){ e.remove(); }, 2000);
}
function stSend(k){
  stClose();
  if (!N || !N.live || !B || !B.net || !STAMPS[k]) return;
  var now = Date.now();
  if (now - ST.at < 2000 || ST.n >= 20) return;
  ST.at = now; ST.n++;
  N.conn.send({p:N.rec.pid, t:"e", n:B.net, k:k, x:rnd(4, "abcdefghijklmnopqrstuvwxyz0123456789")});
  stShow(k, true);
}
(function(){
  var box = $("stPanel");
  STAMPS.forEach(function(d, k){ var b = document.createElement("button"); b.type = "button"; b.className = "st"; b.textContent = d[0]; b.style.background = d[1]; b.addEventListener("click", function(ev){ ev.stopPropagation(); stSend(k); }); box.appendChild(b); });
  box.addEventListener("click", function(ev){ ev.stopPropagation(); });
  ["bStamp", "bStamp2"].forEach(function(id){ $(id).addEventListener("click", function(ev){
    ev.stopPropagation();
    if (!box.hidden){ stClose(); return; }
    if (ST.n >= 20){ return; }
    box.hidden = false; $(id).classList.add("on");
  }); });
})();
function nTap(){
  var i = B.step + 1; if (i > 7) return;
  B.want = Math.max(B.want, i);
  nWant("s" + B.net + "." + i, {t:"s", n:B.net, i:i});
  nPump();
}
function nPump(){
  if (!B || !B.net || B.lock || B.stage === "result" || B.stage === "clashing" || B.step >= B.want) return;
  bAdvance();
}
function nPaintRes(){
  if (!N || !B || !B.net || B.stage !== "result") return;
  var d = nRd(B.net), b = $("bAgain"), note = $("rN");
  var mine = !!d.a[N.rec.pid] || !!N.out["a" + B.net], theirs = !!d.a[N.op], gone = !!N.gone[N.op];
  b.textContent = gone ? "あいては部屋を出た" : mine ? "あいての返事を待っている…" : "もう一度あそぶ";
  b.classList.toggle("off", gone || mine);
  note.hidden = !(theirs && !mine && !gone); note.textContent = "あいてが「もう一度」をえらんだ！";
}
function nAgain(){
  if (!B || !B.net || B.stage !== "result" || N.gone[N.op]) return;
  nWant("a" + B.net, {t:"a", n:B.net}); nPaintRes();
}
function nLeave(){
  var me = N; if (!me) return;
  if (me.pl.indexOf(me.rec.pid) >= 0) me.conn.bye({p:me.rec.pid, t:"bye"});
  me.conn.close(); clearTimeout(me.liveT);
  try { localStorage.removeItem(nKey(me.code)); } catch (e){}
  N = null; S = null; B = null; $("res").classList.remove("on"); $("bQuit").hidden = true; $("opSt").textContent = ""; $("tmBig").hidden = true;
  try { history.replaceState(null, "", location.pathname + (SLOT ? "?slot=" + SLOT : "")); } catch (e){}
  show("sTitle"); bgmStart("main");
}
$("bFriend").addEventListener("click", function(){
  if (!NET_OK || N) return;
  var code = rnd(8, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789");
  nOpen(code, true); N.rec.hi = 1; N.go = true; nSave();
  try { history.replaceState(null, "", "?r=" + code + (SLOT ? "&slot=" + SLOT : "")); } catch (e){}
  bgmStart("main"); nSync();
});
$("bJoin").addEventListener("click", function(){ if (!N) return; N.rec.hi = 1; N.go = true; nSave(); bgmStart("main"); nSync(); });
$("bLeave").addEventListener("click", nLeave);
$("bQuit").addEventListener("click", function(){   /* まちがえて押しても出ないように、2回押してもらう */
  if (!N) return;
  if (N.quitAt && Date.now() - N.quitAt < 3000){ nLeave(); return; }
  N.quitAt = Date.now(); $("bQuit").textContent = "もう一度押すと、部屋を出る";
});
$("bShare").addEventListener("click", function(){
  if (!N || !navigator.share) return;
  try { navigator.share({title:"ことだまバトル", text:"ことだまバトルで対戦しよう", url:$("rUrl").textContent}).catch(function(){}); } catch (e){}
});
$("bCopy").addEventListener("click", function(){
  if (!N) return;
  var url = $("rUrl").textContent, b = $("bCopy");
  function done(ok){ b.textContent = ok ? "コピーした！" : "コピーできなかった。上のURLを長押ししてね"; setTimeout(function(){ b.textContent = "URLをコピー"; }, 2500); }
  function old(){ var t = document.createElement("textarea"); t.value = url; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;left:-999px;top:0"; document.body.append(t); t.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e){} t.remove(); done(ok); }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function(){ done(true); }, old); else old();
});
if (!NET_OK) $("bFriend").hidden = true;
else (function(){ var code = (QS.get("r") || "").toUpperCase(); if (/^[A-HJ-NP-Z2-9]{8}$/.test(code)){ nOpen(code, false); nSync(); } })();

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
  ["ぬぬ",[],"none"],["ほげぷー",[],"none"],["はしる",["走る"]],
  // 2026-12-11 の決まり（通す言葉を広げた）の分
  ["きらく",["気楽"]],["たべる",["食べる"]],["あかい",["赤い"]],["どきどき",["どきどき","ドキドキ"]],["ありがとう",["ありがとう","有難う","有り難う"]],
  ["めっちゃ",["めっちゃ","滅茶"]],["とうきょう",["東京"]],["はしった",[],"none"],["あかいはな",[],"none"]
];
var testBusy = false;
function runTest(tier, label){
  if (testBusy) return;
  var msg = $("tMsg"), box = $("tRes");
  testBusy = true; msg.className = "msg"; msg.replaceChildren(el("span", "spin"), document.createTextNode(label + "で調べている…" + (tier === "default" ? "1〜2分かかることがある" : "少し待ってね")));
  ask({op:"test", tier:tier === "default" ? "deep" : "quick"}, 240000).then(function(j){
    var d = j.d;
    var ok = 0, rows = [];
    var asked = TESTS.filter(function(t){ return d && Object.prototype.hasOwnProperty.call(d, t[0]); });   // 受付係が実際に聞いた言葉だけを数える（受付係が古い版だと、新しく足した言葉は聞かない）
    asked.forEach(function(t){
      var got = (d && Array.isArray(d[t[0]]) ? d[t[0]] : []).filter(function(c){ return c && toHira(c.yomi) === t[0]; }).map(function(c){ return String(c.name || "").slice(0, 16); });
      function has(x){ return got.some(function(g){ return g.indexOf(x) >= 0; }); }
      var pass = t[2] === "none" ? got.length === 0 : t[2] === "all" ? t[1].every(has) : t[1].some(has);
      if (pass) ok++; else rows.push([t[0], t[2] === "none" ? "出ないのが正解" : "ほしかった: " + t[1].slice(0, 2).join(t[2] === "all" ? " と " : " / "), "出たもの: " + (got.length ? got.join("、") : "なし")]);
    });
    msg.textContent = "";
    var head = el("div", "tsum"); head.append(el("b", "", label + "： " + asked.length + "語中 " + ok + "語 正しく判定"), el("span", "", rows.length ? "下が、うまくいかなかった言葉" : "全部うまくいった"));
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
  ask({op:"ping"}, 20000).then(function(j){ genSeen(j); n.textContent = "受付係の返事：" + ((performance.now() - t0) / 1000).toFixed(1) + "秒" + (j.ai ? "" : "（AIはお休み中）"); }, function(){ n.textContent = "受付係に届かない"; });
}
$("bTest").addEventListener("click", function(){ show("sTest"); netTime(); });
$("bWall").hidden = !UK_URL;
$("bWall").addEventListener("click", wallOpen);
$("bWallBack").addEventListener("click", function(){ wallSeq++; show("sTitle"); });
$("bTestBack").addEventListener("click", function(){ show("sTitle"); });
$("bRunQ").addEventListener("click", function(){ runTest("quick", "速いAI"); });
$("bRunD").addEventListener("click", function(){ runTest("default", "賢いAI"); });

/* あそび方の3コマ（文字札 → 札 → ぶつける）。タイトルと、友だちが入る画面に同じものを出す。札は手書きの図鑑の「くま」をそのまま使う */
function howFill(box){
  var flow = el("div", "flow"), pts = el("ul", "pts");
  function step(n, label, vis){ var s = el("div", "fs"), v = el("div", "fv"), p = el("p"); v.append(vis); p.append(el("b", "num", String(n)), document.createTextNode(label)); s.append(v, p); return s; }
  var ft = el("div", "ft"); ft.append(el("div", "tile", "く"), el("div", "tile", "ま"));
  var vw = el("div"), vs = el("div", "vs"), vr = el("div", "vsr"); vs.append(el("span", "", "🐻"), el("b", "", "💥"), el("span", "", "🐈")); vr.append("のこりHPが", el("br"), "多いほうの勝ち"); vw.append(vs, vr);
  flow.append(step(1, "言葉を作る", ft), el("i", "fa", "▶"), step(2, "札になる", miniEl(mk(EMB.get("くま")[0], "くま"))), el("i", "fa", "▶"), step(3, "ぶつける", vw));
  ["3体作って、1体ずつ勝負。多く勝ったほうの勝ち", "1体60秒まで。余った時間は次の1体へ", "札の強さとひとことは、AIの博士が決める"].forEach(function(x){ pts.append(el("li", "", x)); });
  box.append(flow, pts);
}
howFill($("tHow")); howFill($("rHowIn"));
/* 新しい版が出ていたら、遊びはじめる前に一度だけ読み直す（ブラウザは10分ほど、前に開いたページを出すことがあるので） */
function verNum(x){ var m = /v(\d+)\.(\d+)/.exec(x || ""); return m ? (+m[1]) * 1000 + (+m[2]) : 0; }
(function(){
  if (location.protocol !== "https:" || QS.get("v")) return;
  var cur = verNum(document.querySelector(".ver").textContent);
  fetch("version.txt?v=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.ok ? r.text() : ""; }).then(function(t){   /* 版の番号だけの小さなファイル */
    var m = /(v\d+\.\d+)/.exec(t);
    if (!m || verNum(m[1]) <= cur || S || (N && N.go)) return;   /* もう遊びはじめていたら、じゃましない */
    var q = new URLSearchParams(location.search); q.set("v", String(Date.now()));
    location.replace(location.pathname + "?" + q.toString());
  }).catch(function(){});
})();
document.addEventListener("touchmove", function(e){ if (e.target && e.target.closest && e.target.closest(".tres")) return; e.preventDefault(); }, {passive:false});
window.__kotodama = {extraOf:extraOf, duelResult:duelResult, makeKit:makeKit, mk:mk, deal:deal, cpuTeam:cpuTeam, cpuRedraw:cpuRedraw, cpuCarry:cpuCarry, cpuPick:cpuPick, cpuPool:cpuPool, EMB:EMB, BIG:BIG, knownOf:knownOf, nobashi:nobashi, gm:gm, GM:GM, tidy:tidy, toHira:toHira};
})();
