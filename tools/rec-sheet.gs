// 札の卓：友だち戦の結果をシートに残し、腕前（レート）・大金星・対戦の回数・勝率を計算する（Google Apps Script）
// 使い方は「戦績シートの準備」の手順を見てください。このコードを、シートの「拡張機能 → Apps Script」に貼って、ウェブアプリとして公開します。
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
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
const okId = x => typeof x === 'string' && /^u[a-z0-9]{6,16}$/.test(x);
const okNm = x => typeof x === 'string' && x.length > 0 && x.length <= 12 && !/[<>&"']/.test(x);
const okSt = x => Number.isInteger(x) && x >= 5 && x <= 30;
const okSc = x => Number.isInteger(x) && x >= 0 && x <= 10;

// 読む：?ids=番号,番号 → その人たちの腕前・戦数・いちばんの金星
function doGet(e) {
  const ids = String((e && e.parameter && e.parameter.ids) || '').split(',').filter(okId).slice(0, 20);
  const P = calc_(rows_()).P, o = {};
  ids.forEach(id => { o[id] = view_(P[id]); });
  return json_({ ok: 1, p: o });
}
// 書く：1勝負の結果（2人のスマホが両方送ってくるが、同じ勝負は1行だけ）→ その勝負で動いた点と、2人の今の腕前を返す
function doPost(e) {
  let m;
  try { m = JSON.parse(e.postData.contents); } catch (_) { return json_({ ok: 0 }); }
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
    summary_(c.P);
    // 先に書いた人と、A・Bの向きが逆でも合うように、番号で返す
    const mv = {}; mv[g.ia] = { d: Math.round(g.d), kin: g.ka }; mv[g.ib] = { d: -Math.round(g.d), kin: g.kb };
    const p = {}; p[a.id] = view_(c.P[a.id]); p[b.id] = view_(c.P[b.id]);
    return json_({ ok: 1, mv: mv, p: p });
  } finally { lock.releaseLock(); }
}
// 「腕前」の表：見る用（腕前の高い順）。結果の表から毎回作り直す
function summary_(P) {
  const s = sheet_(SUM, ['名前', '腕前', '対戦', '勝率', '大金星', '番号']);
  const list = Object.keys(P).map(id => [P[id].nm, Math.round(P[id].rate), P[id].games, pct_(P[id]), P[id].best ? '★' + P[id].best[0] + ' で ★' + P[id].best[1] + ' に勝った' : '', id]);
  list.sort((x, y) => y[1] - x[1]);
  if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 6).clearContent();
  if (list.length) s.getRange(2, 1, list.length, 6).setValues(list);
}
// 手で「腕前」の表を作り直したいとき（エディタで選んで実行）
function rebuild() { summary_(calc_(rows_()).P); }
