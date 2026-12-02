// 札の卓：友だち戦の結果をシートに残し、腕前（レート）・大金星・対戦の回数・勝率を計算する（Google Apps Script）
// 使い方は「戦績シートの準備」の手順を見てください。このコードを、シートの「拡張機能 → Apps Script」に貼って、ウェブアプリとして公開します。
// 名前：番号（スマホ）ごとに、重ならない名前を1つ、「名前」の表（台帳）に持つ。自分で変えられる（5文字まで・24時間に1回）。ランキングは、腕前の高い順。
//
// 腕前：全員0から。勝負ごとに「勝てる見込み」を、2人の腕前の差と手札の星の差から出し、見込みより良ければ上がり、悪ければ下がる。
//   ★1つ＝40点。動く点の上限は32で、星の差が4（下克上）なら2倍、8（大下克上）なら3倍…と大きくなる（星の差 ÷ 4 を足した倍率）。
// 大金星：星が少ない手札で勝った勝負のうち、星の差がいちばん大きかったもの（同じ差なら、自分の星が少ないほう）。
// 勝率：勝ち ÷（勝ち＋負け）。引き分けは数えない。
// 結果は「結果」の表に1勝負1行でためる。腕前はいつも、はじめから全部の行を順に計算し直す（計算のしかたを変えても、全員そろって直る）。

const RES = '結果', SUM = '腕前', STAR = 40, K0 = 32;
const HEAD = ['日時', '勝負', '番号A', '名前A', '星A', '点A', '番号B', '名前B', '星B', '点B'];

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(head); s.setFrozenRows(1); }
  return s;
}
function rows_() {
  const s = sheet_(RES, HEAD), n = s.getLastRow();
  return n < 2 ? [] : s.getRange(2, 1, n - 1, 10).getValues();
}
function better_(b, n) {
  if (!b) return n;
  const db = b[1] - b[0], dn = n[1] - n[0];
  return dn > db || (dn === db && n[0] < b[0]) ? n : b;
}
// 全部の行を順に計算する。P：番号ごとの腕前／ G：勝負ごとの動き
function calc_(rows) {
  const P = {}, G = {};
  const get = (id, nm) => P[id] || (P[id] = { rate: 0, games: 0, win: 0, lose: 0, best: null, nm: nm });
  rows.forEach(r => {
    const key = String(r[1]), ia = String(r[2]), na = String(r[3]), sa = +r[4], pa = +r[5];
    const ib = String(r[6]), nb = String(r[7]), sb = +r[8], pb = +r[9];
    if (!ia || !ib || ia === ib || !(sa > 0) || !(sb > 0)) return;
    const A = get(ia, na), B = get(ib, nb); A.nm = na; B.nm = nb;
    const S = pa > pb ? 1 : pa < pb ? 0 : 0.5;
    const x = (A.rate - B.rate) + STAR * (sa - sb), E = 1 / (1 + Math.pow(10, -x / 400));
    const K = K0 * (1 + Math.abs(sa - sb) / 4), d = K * (S - E);
    A.rate += d; B.rate -= d; A.games++; B.games++;
    if (S === 1) { A.win++; B.lose++; } else if (S === 0) { B.win++; A.lose++; }
    let ka = false, kb = false;
    if (S === 1 && sa < sb) { const nb2 = better_(A.best, [sa, sb]); ka = nb2 !== A.best; A.best = nb2; }
    if (S === 0 && sb < sa) { const nb2 = better_(B.best, [sb, sa]); kb = nb2 !== B.best; B.best = nb2; }
    G[key] = { d: d, ka: ka, kb: kb, ia: ia, ib: ib };
  });
  return { P: P, G: G };
}
function view_(p) { return p ? { rate: Math.round(p.rate), games: p.games, win: p.win, lose: p.lose, best: p.best, nm: p.nm } : { rate: 0, games: 0, win: 0, lose: 0, best: null }; }
function pct_(p) { return p.win + p.lose ? Math.round(100 * p.win / (p.win + p.lose)) + '%' : ''; }
function json_(o) { o.v = 2; return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }   // v：2＝名前の台帳とランキングがある版
const okId = x => typeof x === 'string' && /^u[a-z0-9]{6,16}$/.test(x);
const okNm = x => typeof x === 'string' && x.length > 0 && x.length <= 12 && !/[<>&"']/.test(x);
const okSt = x => Number.isInteger(x) && x >= 5 && x <= 30;
const okSc = x => Number.isInteger(x) && x >= 0 && x <= 10;

// 読む：?ids=番号,番号 → その人たちの腕前・戦数・いちばんの金星（名前は、台帳の名前）
//       ?me=番号&k=合い言葉&nm=動物 → 自分の名前（まだ台帳になければ、重ならない名前をここで決める）
//       ?rank=1&me=番号 → ランキング（腕前の高い順）
function doGet(e) {
  const q = (e && e.parameter) || {};
  if (q.rank) return json_(rank_(String(q.me || '')));
  if (q.me) return json_(me_(String(q.me), String(q.k || ''), String(q.nm || '')));
  const ids = String(q.ids || '').split(',').filter(okId).slice(0, 20);
  const P = calc_(rows_()).P, L = ledger_(), o = {};
  ids.forEach(id => { o[id] = view_(P[id]); if (L.by[id]) o[id].nm = L.by[id].nm; });
  return json_({ ok: 1, p: o });
}
// 書く：1勝負の結果（2人のスマホが両方送ってくるが、同じ勝負は1行だけ）→ その勝負で動いた点と、2人の今の腕前を返す
function doPost(e) {
  let m;
  try { m = JSON.parse(e.postData.contents); } catch (_) { return json_({ ok: 0 }); }
  if (m && m.op === 'name') return json_(rename_(m));   // 名前を変える
  const a = m && m.a, b = m && m.b, key = m && m.key;
  if (!(typeof key === 'string' && /^[A-Za-z0-9:_-]{4,80}$/.test(key))) return json_({ ok: 0 });
  if (!a || !b || !okId(a.id) || !okId(b.id) || a.id === b.id || !okNm(a.nm) || !okNm(b.nm)) return json_({ ok: 0 });
  if (!okSt(a.st) || !okSt(b.st) || !okSc(a.sc) || !okSc(b.sc) || a.sc + b.sc !== 10) return json_({ ok: 0 });
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const rows = rows_();
    if (!rows.some(r => String(r[1]) === key)) {
      const row = [new Date(), key, a.id, a.nm, a.st, a.sc, b.id, b.nm, b.st, b.sc];
      sheet_(RES, HEAD).appendRow(row); rows.push(row);
    }
    const c = calc_(rows), g = c.G[key] || { d: 0, ka: false, kb: false, ia: a.id, ib: b.id };
    const L = ledger_(); sync_(L, c.P);   // 勝負した2人が台帳にまだいなければ、名前を決めておく
    summary_(c.P, L);
    // 先に書いた人と、A・Bの向きが逆でも合うように、番号で返す
    const mv = {}; mv[g.ia] = { d: Math.round(g.d), kin: g.ka }; mv[g.ib] = { d: -Math.round(g.d), kin: g.kb };
    const p = {}; p[a.id] = view_(c.P[a.id]); p[b.id] = view_(c.P[b.id]);
    [a.id, b.id].forEach(id => { if (L.by[id]) p[id].nm = L.by[id].nm; });
    return json_({ ok: 1, mv: mv, p: p });
  } finally { lock.releaseLock(); }
}
// 「腕前」の表：見る用（腕前の高い順）。結果の表から毎回作り直す
function summary_(P, L) {
  L = L || ledger_();
  const s = sheet_(SUM, ['名前', '腕前', '対戦', '勝率', '大金星', '番号']);
  const list = Object.keys(P).map(id => [L.by[id] ? L.by[id].nm : P[id].nm, Math.round(P[id].rate), P[id].games, pct_(P[id]), P[id].best ? '★' + P[id].best[0] + ' で ★' + P[id].best[1] + ' に勝った' : '', id]);
  list.sort((x, y) => y[1] - x[1]);
  if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 6).clearContent();
  if (list.length) s.getRange(2, 1, list.length, 6).setValues(list);
}
// 手で「腕前」の表を作り直したいとき（エディタで選んで実行）
function rebuild() { summary_(calc_(rows_()).P); }

// ---------- 名前の台帳：番号（スマホ）ごとに、重ならない名前を1つ。腕前の計算（calc_）には関わらない ----------
// 「名前」の表：番号・名前・合い言葉（そのスマホだけが知っている字を、元に戻せない形にしたもの）・変えた日時・登録日時
// 変な名前を付けた人がいたら、この表の「名前」の欄を手で書きかえれば直る。
const NMS = '名前', NHEAD = ['番号', '名前', '合い言葉', '変えた日時', '登録日時'], DAY = 24 * 3600 * 1000;
const ANIMALS = ["ネコ","イヌ","ウサギ","キツネ","タヌキ","クマ","パンダ","ペンギン","コアラ","ラッコ","カワウソ","ハリネズミ","リス","フクロウ","ヒヨコ","アヒル","カメ","カエル","ゾウ","キリン","ライオン","トラ","オオカミ","シカ","ウマ","ヒツジ","ヤギ","ブタ","ウシ","サル","ゴリラ","カバ","サイ","ワニ","イルカ","クジラ","アザラシ","シロクマ","モモンガ","アルパカ","カピバラ","フラミンゴ","インコ","ハムスター","モグラ","アライグマ","ヤマネコ","オコジョ"];
// 使える字：ひらがな・カタカナ・漢字・英数字で、1〜5文字（絵文字・記号・空白はなし）。まぎらわしい名前は使えない
const okDn = x => typeof x === 'string' && /^[ぁ-んァ-ヶー一-龠々a-zA-Z0-9]{1,5}$/.test(x) && ['cpu', '相手', 'あなた'].indexOf(x.toLowerCase()) < 0;
const okKey = x => typeof x === 'string' && /^[a-z0-9]{16}$/.test(x);
const norm_ = x => String(x).normalize('NFKC').toLowerCase();   // 重なりを見るときの形（全角と半角、大文字と小文字は、同じ名前とみなす）
function hash_(k) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, k).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function ledger_() {
  const s = sheet_(NMS, NHEAD), n = s.getLastRow(), rows = n < 2 ? [] : s.getRange(2, 1, n - 1, 5).getValues(), by = {}, used = {};
  rows.forEach((r, i) => { const id = String(r[0]); if (!okId(id)) return; by[id] = { row: i + 2, nm: String(r[1]), key: String(r[2] || ''), at: r[3] ? +new Date(r[3]) : 0 }; used[norm_(r[1])] = id; });
  return { s: s, by: by, used: used };
}
// まだ使われていない名前：望みの動物 → ほかの動物 → 動物＋数字（5文字まで）
function fresh_(L, hint) {
  if (ANIMALS.indexOf(hint) >= 0 && !L.used[norm_(hint)]) return hint;
  const free = ANIMALS.filter(a => !L.used[norm_(a)]);
  if (free.length) return free[Math.floor(Math.random() * free.length)];
  for (let n = 2; n < 10000; n++) { const c = ANIMALS.filter(a => (a + n).length <= 5 && !L.used[norm_(a + n)]); if (c.length) return c[Math.floor(Math.random() * c.length)] + n; }
  return null;
}
// その番号の名前（なければ決めて台帳に書く）。合い言葉は、最初に名乗ったスマホの物になる
function claim_(L, id, hint, key) {
  let e = L.by[id];
  if (!e) {
    const nm = fresh_(L, hint); if (!nm) return null;
    L.s.appendRow([id, nm, key ? hash_(key) : '', '', new Date()]);
    e = L.by[id] = { row: L.s.getLastRow(), nm: nm, key: key ? hash_(key) : '', at: 0 }; L.used[norm_(nm)] = id;
  } else if (!e.key && key) { e.key = hash_(key); L.s.getRange(e.row, 3).setValue(e.key); }
  return e;
}
// 勝負の記録にいる人が、台帳にまだいなければ足す（はじめに勝負した人から順に。先に始めた人が、その名前を取る）
function sync_(L, P) { Object.keys(P).forEach(id => { if (!L.by[id]) claim_(L, id, P[id].nm, null); }); }
function me_(id, key, hint) {
  if (!okId(id)) return { ok: 0 };
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const L = ledger_(); sync_(L, calc_(rows_()).P);
    const k = okKey(key) ? key : null, e = claim_(L, id, hint, k); if (!e) return { ok: 0 };
    return { ok: 1, nm: e.nm, mine: !e.key || (k ? e.key === hash_(k) : false), wait: e.at ? Math.max(0, e.at + DAY - Date.now()) : 0 };
  } finally { lock.releaseLock(); }
}
// 名前を変える：{op:'name', id, k, nm}。重なっていない・使える字・24時間に1回・そのスマホ本人、のときだけ変わる
function rename_(m) {
  const id = m.id, k = m.k, nm = typeof m.nm === 'string' ? m.nm.normalize('NFKC') : '';
  if (!okId(id) || !okKey(k)) return { ok: 0, why: 'bad' };
  if (!okDn(nm)) return { ok: 0, why: 'name' };
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const rows = rows_(), P = calc_(rows).P, L = ledger_(); sync_(L, P);
    const e = claim_(L, id, '', k); if (!e) return { ok: 0, why: 'bad' };
    if (e.key !== hash_(k)) return { ok: 0, why: 'key' };
    if (e.nm === nm) return { ok: 1, nm: e.nm, wait: e.at ? Math.max(0, e.at + DAY - Date.now()) : 0 };
    const o = L.used[norm_(nm)]; if (o && o !== id) return { ok: 0, why: 'used' };
    const now = Date.now(); if (e.at && now - e.at < DAY) return { ok: 0, why: 'wait', wait: e.at + DAY - now };
    delete L.used[norm_(e.nm)]; L.used[norm_(nm)] = id; e.nm = nm; e.at = now;
    L.s.getRange(e.row, 2).setValue(nm); L.s.getRange(e.row, 4).setValue(new Date(now));
    summary_(P, L);
    return { ok: 1, nm: nm, wait: DAY };
  } finally { lock.releaseLock(); }
}
// ランキング：オンラインで1回でも勝負した人を、腕前の高い順に（同じ腕前なら、対戦の多い順）。番号は返さない
function rank_(me) {
  const P = calc_(rows_()).P; let L = ledger_();
  if (Object.keys(P).some(id => !L.by[id])) { const lock = LockService.getScriptLock(); lock.waitLock(15000); try { L = ledger_(); sync_(L, P); } finally { lock.releaseLock(); } }
  const list = Object.keys(P).map(id => { const v = view_(P[id]); v.nm = L.by[id] ? L.by[id].nm : P[id].nm; if (id === me) v.me = 1; return v; });
  list.sort((x, y) => y.rate - x.rate || y.games - x.games);
  list.forEach((v, i) => { v.no = i + 1; });
  const top = list.slice(0, 100), mine = list.filter(v => v.me)[0];
  if (mine && mine.no > 100) top.push(mine);
  return { ok: 1, rank: top, n: list.length };
}
