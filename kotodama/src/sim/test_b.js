// 合格テストB：貼る本物の受付係（大きな図鑑の表記つき）を、代役で確かめる。
// 使い方: GAS_FILE=real node sim/daiyaku.js 8789 を動かしてから、node sim/test_b.js 8789
"use strict";
const BASE = "http://127.0.0.1:" + (process.argv[2] || "8789");
let pass = 0, fail = 0;
const ok = (c, label, extra) => { if (c) { pass++; console.log("  ○ " + label); } else { fail++; console.log("  × " + label + (extra !== undefined ? "  → " + JSON.stringify(extra) : "")); } };
const ctl = (p, o) => fetch(BASE + "/ctl/" + p, { method: "POST", body: JSON.stringify(o || {}) }).then(x => x.json());
const state = () => fetch(BASE + "/ctl/state").then(x => x.json());
const post = o => fetch(BASE + "/exec", { method: "POST", body: JSON.stringify(o) }).then(x => x.json());
const get = q => fetch(BASE + "/exec" + (q || "")).then(x => x.text());
(async () => {
  await ctl("reset"); const k = (await state()).key; await ctl("prop", { ANTHROPIC_API_KEY: k });
  const hello = await get("");
  ok(hello.includes("（版 3）") && !hello.includes(k), "貼る本物の受付係が動く（版 3。鍵は出ない）");
  const d1 = await post({ op: "deep", r: "かくか", c: "devbbbbb1" }); let st = await state();
  const kn = String(st.ai[st.ai.length - 1].known || "");
  ok(d1.ok === 1 && kn.includes("郭嘉"), "大きな図鑑の表記を知っている：「かくか」をくわしく調べるとき、AIに「郭嘉はもうある」と伝える：" + kn.slice(0, 24));
  const l1 = await post({ op: "look", r: "むーみん", c: "devbbbbb1" }); st = await state();
  const rows = ((st.book || { sheets: [] }).sheets.find(s => s.name === "図鑑") || { rows: [] }).rows.filter(x => x[0] === "むーみん");
  ok(l1.ok === 1 && rows.length === 0, "大きな図鑑にもうある言葉（ムーミン）は、AIが答えても共有図鑑に二重に書かない", [l1, rows]);
  const l2 = await post({ op: "look", r: "たいじん", c: "devbbbbb1" });
  ok(l2.ok === 1 && l2.list.some(e => e.name === "タイ人" && e.hp === 90 && e.atk === 60), "ふつうの判定は今までどおり（国や地域の人は 90/60）");
  const g = await post({ op: "ping" });
  ok(typeof g.gen === "string" && g.gen.length > 2 && g.v === 3, "接続だめしに、図鑑の世代の番号がつく：" + g.gen);
  const fb1 = await post({ op: "feat", r: "せいしょうなごん", name: "清少納言", c: "devsugob01" }), fb2 = await post({ op: "feat", r: "せいしょうなごん", name: "でたらめ", c: "devsugob01" }), wb = await post({ op: "wall" });
  ok(fb1.ok === 1 && fb1.n === 1 && fb2.ok === 0 && wb.ok === 1 && wb.list.length === 1 && wb.list[0].name === "清少納言" && wb.list[0].hp === undefined, "すご単語：大きな図鑑の長い言葉（清少納言）も覚える。図鑑にない表記は受けつけない。一覧に数値は入らない", [fb1, fb2, wb]);
  console.log("\n合計: ○ " + pass + " ／ × " + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log("検査そのものが止まった: " + (e && e.stack || e)); process.exit(2); });
