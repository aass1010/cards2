/* 3枚ならべ：ルールの正解。試作（3mai-narabe_prototype.html）の 188〜273 行目を、1文字も変えずに写したもの。ここは直さない */
window.R3 = (() => {
// ---- abilities: picture (3 boxes = places 1-3, 2 boxes = neighbour) + one plain sentence ----
const AB = {
  p1x3: {pic: {n: 3, me: 0, lab: [[0, "×3"]]}, long: "1番に置くと、この札が3倍", k: "seat", f: (v, me) => { if (me === 0) v[0] *= 3; }},
  p2x2: {pic: {n: 3, me: 1, lab: [[1, "×2"]]}, long: "2番（真ん中）に置くと、この札が2倍", k: "seat", f: (v, me) => { if (me === 1) v[1] *= 2; }},
  p3x2: {pic: {n: 3, me: 2, lab: [[2, "×2"]]}, long: "3番に置くと、この札が2倍", k: "seat", f: (v, me) => { if (me === 2) v[2] *= 2; }},
  c13: {pic: {n: 3, me: 0, lab: [[2, "+10"]]}, long: "1番に置くと、3番の札に10を足す", k: "seat", f: (v, me) => { if (me === 0) v[2] += 10; }},
  c31: {pic: {n: 3, me: 2, lab: [[0, "×2"]]}, long: "3番に置くと、1番の札を2倍", k: "seat", f: (v, me) => { if (me === 2) v[0] *= 2; }},
  r3: {pic: {n: 2, me: 0, lab: [[1, "+3"]]}, long: "どこでも、右どなりの札に3を足す", k: "near", f: (v, me) => { if (me < 2) v[me + 1] += 3; }},
  lx2: {pic: {n: 2, me: 1, lab: [[0, "×2"]]}, long: "どこでも、左どなりの札を2倍", k: "near", f: (v, me) => { if (me > 0) v[me - 1] *= 2; }},
  none: {pic: null, long: "素質なし（そのかわり数が大きい）", k: "plain", f: () => {}},
};
const AB_IDS = Object.keys(AB).filter(k => k !== "none");
const K = 0.005, FLOOR = 0.75, LIMIT = 50, ROUNDS = 5, FLIP_GAP = 3000, BEEPS = 3;
const mult = t => Math.max(FLOOR, 1 - K * t);
const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- rule: abilities fire from place 1 to 3 (each sees earlier changes), then the formula ----
function fire(order, log) {
  const v = order.map(c => c.n);
  order.forEach((c, me) => {
    const before = v.slice(); AB[c.a].f(v, me);
    if (log) { const ch = v.map((x, k) => x !== before[k] ? `${k + 1}番 ${before[k]}→${x}` : "").filter(Boolean);
      if (ch.length) log.push(`${me + 1}番の ${c.n}（${AB[c.a].long}）：${ch.join("、")}`); }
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
  const ab = shuffle(AB_IDS).slice(0, 2); let third = pick(AB_IDS.concat(["none", "none"]));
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
return {AB, AB_IDS, K, FLOOR, LIMIT, ROUNDS, FLIP_GAP, BEEPS, mult, f1, rnd, pick, shuffle, fire, flat, formula, formulaText, PERMS, PIDX, SW, table, makeTry, study, genMatch, LEVELS, planCpu};
})();
