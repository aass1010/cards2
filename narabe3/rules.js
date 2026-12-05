/* 3枚ならべ：ルールの正解。試作（3mai-narabe_prototype.html）の 188〜273 行目を写したもの。
   v1.9（ユーザー了承）：素質を「いつ・だれに・どうする」の部品の組み合わせにした（問題ごとに変わる）。ほかの決まり（働く順番・式・点・問題のえらび方・CPU）は写したまま */
window.R3 = (() => {
// ---- 素質：いつ（1〜3番なら／どこでも）＋だれに（この札・〇番の札・右の札・左の札）＋どうする（×2・×3・＋2〜＋10） ----
// 素質の印（札の a）：「いつ.だれに.どうする」。例 "1.me.x3"＝1番ならこの札×3、"1.3.+10"＝1番なら3番の札+10、"*.R.+3"＝どこでも右の札+3
// 前の7種は、この形で書ける（1.me.x3・2.me.x2・3.me.x2・1.3.+10・3.1.x2・*.R.+3・*.L.x2）
const AB = {
  none: {pic: null, long: "素質なし（そのかわり数が大きい）", k: "plain", f: () => {}, say: null},
};
const KEY = /^([123*])\.(me|[123]|R|L)\.([x+])(\d{1,2})$/;
// 印から素質を作る（作ったものは AB に覚える）。決まった形でなければ null
function abil(key) {
  if (typeof key !== "string") return null;
  if (Object.prototype.hasOwnProperty.call(AB, key)) return AB[key];
  const m = KEY.exec(key); if (!m) return null;
  const w = m[1], who = m[2], op = m[3], val = +m[4];
  if (w === "*" ? !(who === "R" || who === "L") : (who === "R" || who === "L" || who === w)) return null;   // 「どこでも」はとなりだけ。「〇番なら」は、この札か、ほかの番の札
  if (op === "x" ? !(val === 2 || val === 3) : !(val >= 2 && val <= 10)) return null;
  const pos = w === "*" ? -1 : +w - 1, lab = (op === "x" ? "×" : "+") + val;
  const tName = who === "me" ? "この札" : who === "R" ? "右の札" : who === "L" ? "左の札" : who + "番の札";
  const verb = op === "x" ? (who === "me" ? `が${val}倍` : `を${val}倍`) : `に${val}を足す`;
  const long = (w === "*" ? `どこでも、${who === "R" ? "右" : "左"}どなりの札` : `${w}番に置くと、${tName}`) + verb;
  const f = (v, me) => { if (pos >= 0 && me !== pos) return;
    const j = who === "me" ? me : who === "R" ? me + 1 : who === "L" ? me - 1 : +who - 1; if (j < 0 || j > 2) return;
    v[j] = op === "x" ? v[j] * val : v[j] + val; };
  return AB[key] = {pic: {lab: [[0, lab]]}, long, k: w === "*" ? "near" : "seat", f, say: [w === "*" ? null : w + "番なら", tName + lab]};
}
// でたらめに1つ作る。となり（どこでも）は 2/7、「〇番なら」は 5/7（そのうち この札 3/5）。×（2か3）は55%、＋（2〜10）は45%
function randAb() {
  const near = Math.random() < 2 / 7, w = near ? "*" : String(1 + Math.floor(Math.random() * 3));
  const who = near ? pick(["R", "L"]) : Math.random() < 0.6 ? "me" : pick(["1", "2", "3"].filter(x => x !== w));
  const x = Math.random() < 0.55, val = x ? pick([2, 3]) : 2 + Math.floor(Math.random() * 9);
  const key = `${w}.${who}.${x ? "x" : "+"}${val}`; abil(key); return key;
}
const K = 0.005, FLOOR = 0.75, LIMIT = 50, ROUNDS = 5, FLIP_GAP = 3000, BEEPS = 3;
const mult = t => Math.max(FLOOR, 1 - K * t);
const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
const rnd = (a, b) => a + Math.random() * (b - a);
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- rule: abilities fire from place 1 to 3 (each sees earlier changes), then the formula ----
function fire(order, log) {
  const v = order.map(c => c.n);
  order.forEach((c, me) => {
    const before = v.slice(); abil(c.a).f(v, me);
    if (log) { const ch = v.map((x, k) => x !== before[k] ? `${k + 1}番 ${before[k]}→${x}` : "").filter(Boolean);
      if (ch.length) log.push(`${me + 1}番の ${c.n}（${abil(c.a).long}）：${ch.join("、")}`); }
  });
  return v;
}
function flat(vals, signs) {
  const terms = [vals[0]], ops = [];
  signs.forEach((s, k) => { const x = vals[k + 1]; if (s === "×") terms[terms.length - 1] *= x; else { ops.push(s); terms.push(x); } });
  return ops.reduce((t, s, k) => s === "+" ? t + terms[k + 1] : t - terms[k + 1], terms[0]);
}
function formula(vals, signs, br) {
  if (!br) return flat(vals, signs);
  const [a, b] = br, inner = flat(vals.slice(a, b + 1), signs.slice(a, b));
  return flat(vals.slice(0, a).concat([inner], vals.slice(b + 1)), signs.slice(0, a).concat(signs.slice(b)));
}
const formulaText = (vals, signs, br) => vals.map((x, k) => (br && k === br[0] ? "(" : "") + x + (br && k === br[1] ? ")" : "") + (k < vals.length - 1 ? ` ${signs[k]} ` : "")).join("");

// ---- the 6 orders ----
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const PIDX = new Map(PERMS.map((p, i) => [p.join(""), i]));
const SW = PERMS.map(p => [[0, 1], [0, 2], [1, 2]].map(([a, b]) => { const q = p.slice(); [q[a], q[b]] = [q[b], q[a]]; return PIDX.get(q.join("")); }));
const table = P => PERMS.map(p => formula(fire(p.map(i => P.cards[i])), P.signs, P.br));

// ---- problems (same filter as three.py) ----
function makeTry() {
  const ab = [randAb()]; let b = randAb(); while (b === ab[0]) b = randAb(); ab.push(b);   // 素質のある札2枚（同じ素質は出さない）
  let third = Math.random() < 4 / 9 ? "none" : randAb();   // 3枚目：素質なしは 4/9（前と同じ割合）
  if (ab.includes(third)) third = "none"; ab.push(third);
  const cards = shuffle(ab).map(a => ({a, n: a === "none" ? 10 + Math.floor(Math.random() * 11) : 1 + Math.floor(Math.random() * 9)}));
  const signs = [pick("+−×"), pick("+−×")]; if (!signs.includes("×")) signs[Math.floor(Math.random() * 2)] = "×";
  let br = null;
  if (Math.random() < 0.3) { if (signs[0] !== "×" && signs[1] === "×") br = [0, 1]; else if (signs[1] !== "×" && signs[0] === "×") br = [1, 2]; }
  return {cards, signs, br};
}
function study(P) {
  const sc = table(P), B = Math.max(...sc);
  if (B <= 0) return null;
  const vals = [...new Set(sc)].sort((x, y) => y - x); if (vals.length < 2) return null;
  const S = vals[1], gap = (B - S) / B;
  if (gap < 0.03 || gap > 0.06 || B - S < 2) return null;
  if (sc.filter(x => x >= 0.9 * B).length > 3) return null;
  if (!sc.some((x, i) => x < B && x >= 0.85 * B && x <= 0.97 * B && SW[i].every(j => sc[j] <= x))) return null;
  // the table starts in a weak order (never the best)
  const low = sc.map((x, i) => x <= 0.75 * B ? i : -1).filter(i => i >= 0);
  const start = low.length ? pick(low) : sc.indexOf(Math.min(...sc));
  return Object.assign(P, {sc, B, S, best: sc.indexOf(B), start});
}
function genMatch() { const out = []; while (out.length < ROUNDS) { const P = study(makeTry()); if (P) out.push(P); } return out; }

// ---- CPU ----
const LEVELS = [
  {read: [6, 9], step: [5, 7], stop: 0.3, see: 0.2, seeT: [8, 12], conf: [2, 3]},
  {read: [4, 6], step: [3, 5], stop: 0.1, see: 0.5, seeT: [5, 8], conf: [1, 2]},
  {read: [3, 4], step: [2, 3], stop: 0, see: 0.85, seeT: [3, 5], conf: [0.5, 1]},
];
function planCpu(P, lv) {
  const L = LEVELS[lv], sc = P.sc; let t = rnd(...L.read), cur = P.start; const hist = [[0, cur]];
  for (;;) { let j = cur; for (const k of SW[cur]) if (sc[k] > sc[j]) j = k; if (j === cur) break;
    t += rnd(...L.step); cur = j; hist.push([t, cur]); if (Math.random() < L.stop) break; }
  if (sc[cur] !== P.B && Math.random() < L.see) { t += rnd(...L.seeT); cur = P.best; hist.push([t, cur]); }
  t = Math.min(LIMIT, t + rnd(...L.conf));
  return {t, i: hist.filter(h => h[0] <= t).pop()[1]};
}
return {AB, abil, randAb, K, FLOOR, LIMIT, ROUNDS, FLIP_GAP, BEEPS, mult, f1, rnd, pick, shuffle, fire, flat, formula, formulaText, PERMS, PIDX, SW, table, makeTry, study, genMatch, LEVELS, planCpu};
})();
