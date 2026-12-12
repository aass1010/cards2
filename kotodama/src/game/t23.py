# v0.58：引き直しで手放した文字は、その引き直しでは来ない（2026-12-12 まさちゃんの決まり）
#   「のこす」に選ばなかった文字は来ない。のこした文字は今までどおり来る（同じ文字は2個まで、「ー」は1個まで）。
#   同じ文字を2個持っていて1個だけのこした時は、その文字は来ない。CPUも同じ決まり。
# 先に: python3 build.py
import random
from playwright.sync_api import sync_playwright
PAGE = "file:///home/claude/game/test/index.html"
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:500]))
random.seed(58)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    pg = b.new_page(viewport={"width": 390, "height": 760}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(PAGE); pg.wait_for_timeout(700); pg.evaluate("() => window.__t.times(99000, 99000, 99000)")
    S = lambda expr: pg.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")

    print("1. 文字をくばる所（数だけで確かめる）")
    r = pg.evaluate("""() => { var K = window.__kotodama, kept = ["き","き","ひ","ひ","う"], ban = ["い","く","し","つ","み"], bad = 0, u = 0, kh = 0, len = 0, nA = 0, nB = 0, N = 6000;
      for (var i = 0; i < N; i++){ var f = K.deal(5, kept, ban); if (f.length !== 5) len++;
        f.forEach(function(x){ if (ban.indexOf(x) >= 0) bad++; if (x === "う") u++; if (x === "き" || x === "ひ") kh++; if (x === "ん") nB++; });
        K.deal(5, kept).forEach(function(x){ if (x === "ん") nA++; }); }
      return {bad:bad, u:u, kh:kh, len:len, ratio:nB / nA}; }""")
    ok(r["bad"] == 0 and r["len"] == 0, "写真の場面（き き ひ ひ う をのこす）を6000回：手放した い・く・し・つ・み は1回も来ない", r)
    ok(r["u"] > 100, "のこした文字は今までどおり来る（「う」は1個持ちなので、もう1個来ることがある）", r)
    ok(r["kh"] == 0, "もう2個ある「き」「ひ」は来ない（同じ文字は2個まで、は今までどおり）", r)
    ok(1.1 < r["ratio"] < 1.35, "ほかの文字はそのぶん来やすくなる（「ん」が約1.2倍）", r)
    r = pg.evaluate("""() => { var K = window.__kotodama, bad = 0, cap = 0, bar = 0, seen = {}, N = 3000;
      for (var i = 0; i < N; i++){ var f = K.deal(10), c = {}; if (f.length !== 10) bad++;
        f.forEach(function(x){ c[x] = (c[x] || 0) + 1; seen[x] = 1; }); Object.keys(c).forEach(function(k){ if (c[k] > 2) cap++; if (k === "ー" && c[k] > 1) bar++; }); }
      return {bad:bad, cap:cap, bar:bar, kinds:Object.keys(seen).length}; }""")
    ok(r["bad"] == 0 and r["cap"] == 0 and r["bar"] == 0 and r["kinds"] >= 44, "はじめにくばる10個は今までどおり（10個・同じ文字2個まで・「ー」1個まで・全部の文字が出る）", r)
    r = pg.evaluate("""() => { var K = window.__kotodama, bad = 0, len = 0, N = 3000;
      for (var i = 0; i < N; i++){ var old = K.deal(10), f = K.deal(10, null, old); if (f.length !== 10) len++; f.forEach(function(x){ if (old.indexOf(x) >= 0) bad++; }); }
      return {bad:bad, len:len}; }""")
    ok(r["bad"] == 0 and r["len"] == 0, "全部引き直す時：前の10個と同じ文字は1個も来ない（3000回）", r)
    r = pg.evaluate("""() => { var K = window.__kotodama, bad = 0;
      for (var i = 0; i < 3000; i++) K.deal(9, ["し"], ["し","あ","い","う","え","お","か","き","く"]).forEach(function(x){ if (x === "し") bad++; });
      return bad; }""")
    ok(r == 0, "同じ文字を2個持っていて1個だけのこした時：その文字は来ない（「し」を3000回）", r)

    print("2. 画面で引き直す")
    pg.click("#bStart"); pg.wait_for_timeout(300)
    def scene(tiles, keep_idx, word_idx=()):
        pg.evaluate("a => { var S = window.__t.S(); S.redraw = true; S.phase = 'edit'; window.__t.hand(a); }", list(tiles)); pg.wait_for_timeout(60)
        ids = S("S.hand.map(function(t){return t.id;})")
        for i in word_idx: pg.locator(f'#hand .tile[data-id="{ids[i]}"]').click(force=True)   # 言葉の欄にならべる（＝のこす）
        pg.click("#bRedraw"); pg.wait_for_timeout(80)
        for i in keep_idx: pg.locator(f'#hand .tile[data-id="{ids[i]}"]').click(force=True)
        pg.wait_for_timeout(50); pg.click("#bRedraw"); pg.wait_for_timeout(120)
        after = S("S.hand.map(function(t){return {b:t.b, id:t.id};})"); stay = set(keep_idx) | set(word_idx)
        gone = {tiles[i] for i in range(10) if i not in stay}
        fresh = [after[i]["b"] for i in range(10) if i not in stay]
        moved = [i for i in stay if after[i]["id"] != ids[i] or after[i]["b"] != tiles[i]]
        return after, gone, fresh, moved
    after, gone, fresh, moved = scene("ききひひういくしつみ", [0, 1, 2, 3, 4])
    ok(not moved and len(fresh) == 5 and not (set(fresh) & gone), "写真の場面を画面で：のこした5個は場所もそのまま、新しい5個に い・く・し・つ・み がない", (fresh, moved))
    ok(pg.inner_text("#msg").strip() == "5個のこして引き直した" and S("S.redraw") is False and S("S.phase") == "edit", "ひとことは今までどおり（5個のこして引き直した）。引き直しは1回だけ", pg.inner_text("#msg"))
    after, gone, fresh, moved = scene("あいうえおかきくけこ", [5], word_idx=[0])
    ok(not moved and len(fresh) == 8 and not (set(fresh) & gone) and S("S.word.length") == 1, "言葉の欄にならべた文字（あ）と、のこした文字（か）は残る。ほかの8個の文字は来ない", (fresh, moved))
    after, gone, fresh, moved = scene("あいうえおかきくけこ", [])
    ok(len(fresh) == 10 and not (set(fresh) & set("あいうえおかきくけこ")) and pg.inner_text("#msg").strip() == "全部引き直した", "何ものこさない時：10個とも入れかわって、前の文字は1個もない", fresh)
    after, gone, fresh, moved = scene("ししあいうえおかきく", [0])
    ok([x["b"] for x in after].count("し") == 1 and not (set(fresh) & gone), "「し」が2個で1個だけのこす：手札の「し」は1個のまま", [x["b"] for x in after])
    bad = []; came = 0
    for k in range(30):
        tiles = pg.evaluate("() => window.__kotodama.deal(10)"); keep = sorted(random.sample(range(10), random.randint(0, 9)))
        after, gone, fresh, moved = scene(tiles, keep)
        kept = [tiles[i] for i in keep]; came += sum(1 for x in fresh if x in kept)
        cnt = {}
        for x in after: cnt[x["b"]] = cnt.get(x["b"], 0) + 1
        if moved or (set(fresh) & gone) or len(fresh) != 10 - len(keep) or any(v > 2 for v in cnt.values()) or cnt.get("ー", 0) > 1: bad.append(("".join(tiles), keep, fresh))
    ok(not bad, "でたらめな手札と、でたらめな「のこす」で30回：手放した文字は1回も来ない。同じ文字は2個まで", bad[:3])
    ok(came > 0, "その30回のうち、のこした文字と同じ文字が新しく来ることはある（止めていない）", came)

    print("3. CPUも同じ決まり")
    r = pg.evaluate("""() => { var K = window.__kotodama, pool = K.cpuPool(), bad = 0, lost = 0, len = 0, none = 0, some = 0, N = 2000;
      for (var i = 0; i < N; i++){ var t = K.deal(10), first = K.cpuPick(t, {}, pool, true), r = K.cpuRedraw(t, first); if (r.length !== 10) len++;
        if (!first){ none++; r.forEach(function(x){ if (t.indexOf(x) >= 0) bad++; }); continue; }
        some++; var L = Array.from(first.r).length, keep = r.slice(0, L), gone = t.slice();   /* 引き直したあとの先頭 L個が、のこした文字（言葉に要る文字） */
        keep.forEach(function(x){ var i = gone.indexOf(x); if (i >= 0) gone.splice(i, 1); });
        r.slice(L).forEach(function(x){ if (gone.indexOf(x) >= 0) bad++; });
        if (!K.cpuPick(r, {}, pool, true)) lost++; }
      return {bad:bad, lost:lost, len:len, none:none, some:some}; }""")
    ok(r["bad"] == 0 and r["len"] == 0 and r["lost"] == 0 and r["some"] > 1000, "CPUの引き直しを2000回：手放した文字は来ない。のこした言葉は引き直したあとも作れる", r)
    r = pg.evaluate("""() => { var a = 0, n3 = 0; for (var i = 0; i < 1000; i++){ var t = window.__kotodama.cpuTeam(); if (t.length === 3) n3++; a += t.reduce(function(s, f){ return s + f.total; }, 0); } return {n3:n3, mean:Math.round(a / 1000)}; }""")
    ok(r["n3"] == 1000 and 1500 < r["mean"] < 4500, "CPUは今までどおり3体を作る（1000回。3体の合計の平均 %d）" % r["mean"], r)
    ok(not errs, "ページのエラーはない", errs)
    b.close()
print("合計: ○ %d ／ × %d" % (n[0], n[1]))
