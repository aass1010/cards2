# v0.74：おまけの引き直し（2026-12-13 まさちゃんの案）
#   「3局に1局だけ、引き直しが2回選べる」「引き直し2回目でポップアップではい／いいえ」「引き直しチャンスがない時は今までと同様にボタンが消えてる感じ」
#   「これも言葉残しボックスのようにオンオフ選択できる形に」
#   決まり：1試合に1回だけ、3体のうちどれか1体で、引き直しをもう1回できる。あり／なし はタイトルでえらぶ（ポケットのとなり）。
#   CPUも同じ。友だち対戦は、部屋を作った人がえらんでいた方で2人とも遊ぶ。
#   検査用のページは、はじめが「なし」（前からの検査のため）。この検査は「あり」を押してから見る。本番のはじめは「あり」。
# 先に: node ../sim/daiyaku.js 8787 ／ node ../sim/toorimichi.js 8788 ／ python3 build.py
import json, time, urllib.request
from playwright.sync_api import sync_playwright
UK, NT = "http://127.0.0.1:8787", "http://127.0.0.1:8788"
PAGE = "file:///home/claude/game/test/index.html"
CHECK = open("t3.py", encoding="utf-8").read().split('CHECK = """')[1].split('"""')[0].replace("if (e.classList.contains('pn')) return;", "if (e.classList.contains('pn') || e.classList.contains('dmgf') || e.classList.contains('fly')) return;")
def post(base, p, o=None): return urllib.request.urlopen(urllib.request.Request(base + p, data=json.dumps(o or {}).encode(), method="POST")).read()
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:500]))
post(UK, "/ctl/reset"); post(NT, "/ctl/reset")
HAND = "くまかみいぬとりさる"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    def ctx(w=390, h=760): return b.new_context(viewport={"width": w, "height": h})
    def page(cx, url=PAGE, setup=True):
        pg = cx.new_page(); pg.errs = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
        pg.goto(url); pg.wait_for_timeout(450)
        if setup: pg.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); window.__t.big(false); }")
        return pg
    def until(pg, js, ms=8000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if pg.evaluate(js): return True
            except Exception: pass
            pg.wait_for_timeout(40)
        return False
    S = lambda pg, expr: pg.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    sw = lambda pg: pg.evaluate("() => ({on:document.getElementById('bAgOn').classList.contains('on'), off:document.getElementById('bAgOff').classList.contains('on'), dim:document.getElementById('agSw').classList.contains('off'), text:document.getElementById('agSw').innerText.replace(/\\s+/g, ''), saved:localStorage.getItem('kotodama.again.v1')})")
    btn = lambda pg: pg.evaluate("() => { var e = document.getElementById('bRedraw'), c = getComputedStyle(e, '::after').content; return {hidden:e.hidden, off:e.classList.contains('off'), ag:e.classList.contains('ag'), badge:(c === 'none' || c === 'normal') ? '' : c.replace(/\"/g, ''), text:e.textContent}; }")
    ask = lambda pg: pg.evaluate("() => !document.getElementById('agBg').hidden")
    hands = lambda pg: S(pg, "S.hand.map(function(t){ return t.b; })")
    def hand(pg, tiles=HAND):
        pg.evaluate("a => { var S = window.__t.S(); S.phase = 'edit'; window.__t.hand(a); }", list(tiles)); pg.wait_for_timeout(60)
    def redraw(pg, keep=""):   # 「引き直す」→（のこす文字をえらぶ）→「◯個を引き直す」
        pg.click("#bRedraw"); pg.wait_for_timeout(70)
        for ch in keep: pg.locator("#hand .tile", has_text=ch).first.click(force=True); pg.wait_for_timeout(40)
        pg.click("#bRedraw"); pg.wait_for_timeout(120)
    def make(pg, w):
        for ch in w: pg.locator("#hand .tile", has_text=ch).first.click(force=True); pg.wait_for_timeout(30)
        pg.click("#bSubmit"); until(pg, "() => ['made', 'choose'].includes(window.__t.S().phase)")
        if S(pg, "S.phase") == "choose": pg.locator("#opts .opt:not(.used)").first.click(); until(pg, "() => window.__t.S().phase === 'made'")
    def nxt(pg): pg.click("#bSubmit"); until(pg, "() => window.__t.S().phase === 'edit'")

    print("1. タイトルの切りかえ")
    for (w, h) in ((402, 780), (390, 760), (375, 667), (360, 640), (375, 600), (320, 568)):
        cx = ctx(w, h); A = page(cx); bad = A.evaluate(CHECK)
        g = A.evaluate("() => { function R(q){ var r = document.querySelector(q).getBoundingClientRect(); return {t:r.top, b:r.bottom, l:r.left, r:r.right}; } return {pk:R('#pkSw'), ag:R('#agSw'), st:R('#bStart'), how:R('#tHow'), vw:innerWidth, vh:innerHeight, ver:R('.ver'), on:R('#bAgOn'), no:R('#bAgOff')}; }")
        ok(not bad and g["ag"]["b"] <= g["st"]["t"] and g["ag"]["t"] >= g["how"]["b"] - 1 and g["pk"]["l"] >= 0 and g["pk"]["r"] <= g["ag"]["l"] and g["ag"]["r"] <= g["vw"] and abs(g["pk"]["t"] - g["ag"]["t"]) < 1 and g["ver"]["b"] <= g["vh"] + 1 and g["on"]["r"] - g["on"]["l"] >= 36 and g["on"]["b"] - g["on"]["t"] >= 28,
           "%d×%d：2つの切りかえが横にならぶ。対戦ボタンのすぐ上。重なりなし・はみ出しなし・押せる大きさ" % (w, h), [bad, g])
        cx.close()
    cx = ctx(); A = page(cx); s0 = sw(A)
    ok(s0["off"] and not s0["on"] and s0["text"] == "+1ありなし", "検査用のページは、はじめ「なし」。出ている文字は「+1」「あり」「なし」だけ", s0)
    A.click("#bAgOn"); A.wait_for_timeout(80); s1 = sw(A)
    ok(s1["on"] and not s1["off"] and not s1["dim"] and s1["saved"] == "1", "「あり」を押すと切りかわる", s1)
    A.reload(); A.wait_for_timeout(600); s2 = sw(A)
    ok(s2["on"] and s2["saved"] == "1", "開き直しても「あり」のまま（端末が覚える）", s2)
    # ★ 本番のページ：おまけの引き直しは、いったん外してある（v0.76。2026-12-13 まさちゃん「一旦なしにして。ぼくが戻そうと言ったら戻せるように」）
    #    戻す時は、ここを「はじめは『あり』で、切りかえが出ている」ことを見る形にもどす（前の形は、指示書の記録と work_c/t32_modoshi_mae.py）
    for (w, h) in ((390, 760), (320, 568)):
        cxp = ctx(w, h); Pp = page(cxp, "file:///home/claude/game/dist/index.html", setup=False)
        g = Pp.evaluate("() => { var a = document.getElementById('agSw'), p = document.getElementById('pkSw'), r = p.getBoundingClientRect(), cs = getComputedStyle(p), bs = getComputedStyle(document.getElementById('bPkOn')); return {agShown: a.offsetParent !== null, two: a.parentNode.classList.contains('two'), mid: Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 1.5, pad: cs.paddingLeft + ' ' + cs.paddingRight, bpad: bs.paddingLeft, sw: document.documentElement.scrollWidth <= innerWidth}; }")
        ok(g == {"agShown": False, "two": False, "mid": True, "pad": "10px 6px", "bpad": "14px", "sw": True}, "%d×%d ★ 本番のページ：タイトルの切りかえは、ポケットの1つだけ（前と同じ大きさで、まん中）" % (w, h), g)
        Pp.evaluate("() => localStorage.setItem('kotodama.again.v1', '1')"); Pp.reload(); Pp.wait_for_timeout(600)   # 前の版で「あり」を覚えた端末でも、出ない
        Pp.click("#bStart"); Pp.wait_for_timeout(700)
        B = lambda: Pp.evaluate("() => { var e = document.getElementById('bRedraw'), c = getComputedStyle(e, '::after').content; return {off:e.classList.contains('off'), badge:(c === 'none' || c === 'normal') ? '' : c, hidden:e.hidden}; }")
        b0 = B(); Pp.click("#bRedraw"); Pp.wait_for_timeout(500); Pp.click("#bRedraw"); Pp.wait_for_timeout(600); b1 = B()
        Pp.click("#bRedraw", force=True); Pp.wait_for_timeout(500)
        ok(b0 == {"off": False, "badge": "", "hidden": False} and b1 == {"off": True, "badge": "", "hidden": False} and Pp.evaluate("() => document.getElementById('agBg').hidden") and not Pp.errs,
           "%d×%d ★ 本番のページ：「+1」は出ない。1回引き直すと灰色。押しても聞かれない（「あり」を覚えた端末でも）" % (w, h), [b0, b1, Pp.errs])
        cxp.close()
    src = open("dist/index.html", encoding="utf-8").read()
    ok("var AG_READY = false;" in src and "var RULE = 9," in src and "AG_READY = true" not in src, "本番のページの中身：おまけは外してある・決まりの番号は9")

    print("2. CPU戦・おまけあり")
    A.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); window.__t.big(false); }"); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    b0 = btn(A)
    ok(S(A, "[S.agOn, S.ag, S.redraw]") == [True, True, True] and b0 == {"hidden": False, "off": False, "ag": True, "badge": "+1", "text": "引き直す"}, "始まり：「引き直す」に「+1」の印がつく", [S(A, "[S.agOn, S.ag, S.redraw]"), b0])
    A.click("#bRedraw"); A.wait_for_timeout(80)
    ok(S(A, "S.phase") == "pick" and not ask(A) and btn(A)["badge"] == "", "1回目は、今までどおり（聞かれない。すぐ「のこす文字」をえらぶ場面）", [S(A, "S.phase"), ask(A), btn(A)])
    A.locator("#hand .tile", has_text="く").first.click(force=True); A.wait_for_timeout(50)
    h0 = hands(A); lab = [A.inner_text("#hcnt"), A.inner_text("#bRedraw")]; A.click("#bRedraw"); A.wait_for_timeout(150); h1 = hands(A); b1 = btn(A)
    gone1 = [k for k in h0 if k != "く"]
    ok(lab == ["のこす 1個", "9個を引き直す"] and A.inner_text("#msg").strip() == "1個のこして引き直した" and S(A, "[S.redraw, S.ag, S.phase]") == [False, True, "edit"], "1回目の引き直し：その回の分を使う。おまけは残る", [lab, S(A, "[S.redraw, S.ag, S.phase]")])
    ok(b1 == {"hidden": False, "off": False, "ag": True, "badge": "+1", "text": "引き直す"} and not any(k in gone1 for k in h1 if k != "く"), "★ 引き直したあとも、ボタンは消えない（+1 がついたまま）", [b1, h1])
    A.click("#bRedraw"); A.wait_for_timeout(120)
    txt = A.evaluate("() => document.getElementById('agBg').innerText.split(/\\n+/).map(s => s.trim()).filter(Boolean)")
    ok(ask(A) and S(A, "S.phase") == "edit" and txt == ["もう1回、引き直す？", "この試合で1回だけ", "はい", "いいえ"], "★ 2回目を押すと、はい／いいえ を聞く", [ask(A), S(A, "S.phase"), txt])
    g = A.evaluate("() => { function R(q){ var r = document.querySelector(q).getBoundingClientRect(); return {t:r.top, b:r.bottom, l:r.left, r:r.right}; } return {p:R('#agBg .agp'), y:R('#bAgYes'), n:R('#bAgNo'), vw:innerWidth, vh:innerHeight, sw:document.documentElement.scrollWidth}; }")
    ok(g["p"]["l"] >= 8 and g["p"]["r"] <= g["vw"] - 8 and g["p"]["t"] >= 0 and g["p"]["b"] <= g["vh"] and g["y"]["r"] <= g["n"]["l"] and g["y"]["b"] - g["y"]["t"] >= 44 and g["sw"] <= g["vw"], "小窓は画面におさまる。はい が左、いいえ が右。押せる大きさ", g)
    A.click("#bAgNo"); A.wait_for_timeout(100)
    ok(not ask(A) and hands(A) == h1 and S(A, "[S.redraw, S.ag, S.phase]") == [False, True, "edit"] and btn(A)["badge"] == "+1", "「いいえ」：何も起きない（手札も、おまけも、そのまま）", [hands(A), S(A, "[S.redraw, S.ag, S.phase]")])
    A.click("#bRedraw"); A.wait_for_timeout(100); A.mouse.click(8, 8); A.wait_for_timeout(100)
    ok(not ask(A) and S(A, "S.ag") is True and S(A, "S.phase") == "edit", "小窓の外を押しても、とじるだけ", [ask(A), S(A, "S.ag")])
    A.click("#bRedraw"); A.wait_for_timeout(100); A.click("#bAgYes"); A.wait_for_timeout(100)
    ok(not ask(A) and S(A, "S.phase") == "pick" and S(A, "S.ag") is True and A.inner_text("#bRedraw") == "全部引き直す", "「はい」：のこす文字をえらぶ場面になる（まだ使っていない）", [S(A, "S.phase"), S(A, "S.ag"), A.inner_text("#bRedraw")])
    A.click("#bClear"); A.wait_for_timeout(100)
    ok(S(A, "[S.redraw, S.ag, S.phase]") == [False, True, "edit"] and hands(A) == h1 and btn(A)["badge"] == "+1", "そこで「やめる」：おまけは減らない", S(A, "[S.redraw, S.ag, S.phase]"))
    A.click("#bRedraw"); A.wait_for_timeout(100); A.click("#bAgYes"); A.wait_for_timeout(100)
    keepch = h1[1] if h1[1] != h1[0] else h1[2]
    A.locator("#hand .tile", has_text=keepch).first.click(force=True); A.wait_for_timeout(50); kn = A.inner_text("#hcnt")
    A.click("#bRedraw"); A.wait_for_timeout(150); h2 = hands(A); b2 = btn(A)
    ok(kn == "のこす 1個" and S(A, "[S.redraw, S.ag, S.phase]") == [False, False, "edit"] and A.inner_text("#msg").strip() == "1個のこして引き直した" and h2 != h1, "★ おまけで引き直した：もう残っていない", [kn, S(A, "[S.redraw, S.ag, S.phase]"), A.inner_text("#msg")])
    ok(b2 == {"hidden": False, "off": True, "ag": False, "badge": "", "text": "引き直す"}, "★ 使い切ると、今までと同じ灰色のボタン（+1 も消える）", b2)
    A.click("#bRedraw", force=True); A.wait_for_timeout(120)
    ok(not ask(A) and S(A, "S.phase") == "edit" and hands(A) == h2, "灰色のボタンを押しても、何も起きない", [ask(A), S(A, "S.phase")])
    bad = A.evaluate(CHECK); ok(not bad, "重なり・はみ出しなし（作る画面）", bad)
    # 2体目・3体目：その回の引き直しは1回ずつある。おまけは、もうない
    hand(A); make(A, "くま"); A.wait_for_timeout(300); nxt(A); hand(A)
    bb = btn(A)
    ok(S(A, "[S.round, S.redraw, S.ag]") == [2, True, False] and bb["off"] is False and bb["badge"] == "", "2体目：引き直しは1回できる。+1 の印は出ない", [S(A, "[S.round, S.redraw, S.ag]"), bb])
    redraw(A); bb = btn(A); A.click("#bRedraw", force=True); A.wait_for_timeout(100)
    ok(S(A, "[S.redraw, S.ag]") == [False, False] and bb["off"] and not ask(A), "2体目：1回引き直すと灰色。聞かれない", [S(A, "[S.redraw, S.ag]"), bb, ask(A)])
    hand(A); make(A, "いぬ"); A.wait_for_timeout(300); nxt(A); hand(A)
    ok(S(A, "[S.round, S.redraw, S.ag]") == [3, True, False] and btn(A)["badge"] == "", "3体目も同じ", S(A, "[S.round, S.redraw, S.ag]"))
    ok(not A.errs, "エラーなし（2）", A.errs)

    print("3. どの1体で使ってもいい・試合ごとに1回")
    A.evaluate("() => location.assign(location.href.split('?')[0])"); A.wait_for_timeout(700)
    A.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); window.__t.big(false); }"); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    ok(S(A, "[S.round, S.agOn, S.ag]") == [1, True, True], "新しい試合では、おまけがまたある", S(A, "[S.round, S.agOn, S.ag]"))
    make(A, "くま"); A.wait_for_timeout(300); nxt(A); hand(A)
    ok(S(A, "[S.round, S.redraw, S.ag]") == [2, True, True] and btn(A)["badge"] == "+1", "1体目で使わなければ、2体目にも +1 が残る", [S(A, "[S.round, S.redraw, S.ag]"), btn(A)])
    make(A, "いぬ"); A.wait_for_timeout(300); nxt(A); hand(A)
    redraw(A); A.click("#bRedraw"); A.wait_for_timeout(100); a3 = ask(A); A.click("#bAgYes"); A.wait_for_timeout(100); A.click("#bRedraw"); A.wait_for_timeout(150)
    ok(a3 and S(A, "[S.round, S.redraw, S.ag]") == [3, False, False] and btn(A)["off"], "3体目で使うこともできる", [a3, S(A, "[S.round, S.redraw, S.ag]")])
    # 手放した文字は、2回目でも来ない（1回目に手放した分も）
    res = A.evaluate("""() => { var S = window.__t.S(), bad = 0, R = document.getElementById('bRedraw'), Y = document.getElementById('bAgYes');
      for (var i = 0; i < 60; i++){
        S.redraw = true; S.ag = true; S.gone = []; S.phase = 'edit'; window.__t.hand('くまかみいぬとりさる'.split(''));
        var h0 = S.hand.map(function(t){ return t.b; }); R.click(); R.click();
        var h1 = S.hand.map(function(t){ return t.b; }); R.click(); Y.click(); R.click();
        var h2 = S.hand.map(function(t){ return t.b; });
        if (S.redraw || S.ag || S.phase !== 'edit') bad += 100;
        h1.forEach(function(k){ if (h0.indexOf(k) >= 0) bad++; });
        h2.forEach(function(k){ if (h0.indexOf(k) >= 0 || h1.indexOf(k) >= 0) bad++; });
      }
      return bad; }""")
    ok(res == 0, "★ 60回：2回目の引き直しでも、その1体のあいだに手放した文字（1回目の分もふくむ）は来ない", res)
    ok(not A.errs, "エラーなし（3）", A.errs)

    print("4. 聞いている間も時計は進む・2回押し")
    A.evaluate("() => location.assign(location.href.split('?')[0])"); A.wait_for_timeout(700)
    A.evaluate("() => { window.__t.gm(0); window.__t.times(3500, 99000, 99000); window.__t.big(false); }"); A.click("#bStart"); A.wait_for_timeout(200); hand(A)
    redraw(A); dl0 = S(A, "S.dl"); A.click("#bRedraw"); A.wait_for_timeout(600); dl1 = S(A, "S.dl"); a4 = ask(A)
    gone = until(A, "() => document.getElementById('agBg').hidden", 6000)
    ok(a4 and dl0 == dl1 and gone and S(A, "S.phase") != "pick" and not A.errs, "聞いている間も、しめきりは動かない。時間が来たら、小窓はひとりでに閉じる", [a4, dl0 == dl1, gone, S(A, "S.phase"), A.errs])
    A.evaluate("() => location.assign(location.href.split('?')[0])"); A.wait_for_timeout(700)
    A.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); window.__t.big(false); window.__t.pickwait(350); }"); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    A.click("#bRedraw"); A.wait_for_timeout(450); A.dblclick("#bRedraw"); A.wait_for_timeout(120)
    ok(S(A, "[S.redraw, S.ag, S.phase]") == [False, True, "edit"] and not ask(A), "「全部引き直す」を2回すばやく押しても、すぐには聞かれない（0.35秒の止め）", [S(A, "[S.redraw, S.ag, S.phase]"), ask(A)])
    A.wait_for_timeout(400); A.click("#bRedraw"); A.wait_for_timeout(60); A.click("#bAgYes", force=True); A.wait_for_timeout(100)
    ok(ask(A) and S(A, "S.phase") == "edit", "小窓が出た直後の「はい」は受けつけない（0.35秒の止め）", [ask(A), S(A, "S.phase")])
    A.wait_for_timeout(400); A.click("#bAgYes"); A.wait_for_timeout(100)
    ok(not ask(A) and S(A, "S.phase") == "pick", "0.35秒たてば「はい」が効く", [ask(A), S(A, "S.phase")])
    ok(not A.errs, "エラーなし（4）", A.errs)

    print("5. おまけなし・前のボタンの形・小さい画面")
    A.evaluate("() => location.assign(location.href.split('?')[0])"); A.wait_for_timeout(700)
    A.click("#bAgOff"); A.wait_for_timeout(80)
    A.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); window.__t.big(false); }"); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    bn = btn(A); redraw(A); bn2 = btn(A); A.click("#bRedraw", force=True); A.wait_for_timeout(100)
    ok(S(A, "[S.agOn, S.ag, S.redraw]") == [False, False, False] and bn["badge"] == "" and not bn["off"] and bn2["off"] and not ask(A), "「なし」で始めた試合：今までどおり（+1 なし。1回引き直すと灰色。聞かれない）", [S(A, "[S.agOn, S.ag, S.redraw]"), bn, bn2])
    A.evaluate("() => { localStorage.setItem('kotodama.btn.v1', 'a'); localStorage.setItem('kotodama.again.v1', '1'); location.assign(location.href.split('?')[0]); }"); A.wait_for_timeout(700)
    A.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); window.__t.big(false); }"); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    redraw(A); ba = btn(A); A.click("#bRedraw"); A.wait_for_timeout(100); aa = ask(A); A.click("#bAgYes"); A.wait_for_timeout(100); A.click("#bRedraw"); A.wait_for_timeout(150); bz = btn(A)
    ok(ba["hidden"] is False and ba["badge"] == "+1" and aa and S(A, "[S.redraw, S.ag]") == [False, False] and bz["hidden"] is True, "前のボタンの形（設定で選べる）：おまけが残る間はボタンが出る。使い切ると今までどおり消える", [ba, aa, S(A, "[S.redraw, S.ag]"), bz])
    A.evaluate("() => localStorage.removeItem('kotodama.btn.v1')"); ok(not A.errs, "エラーなし（5）", A.errs); cx.close()
    for (w, h) in ((320, 568), (375, 600), (402, 780)):
        cx = ctx(w, h); Q = page(cx); Q.click("#bAgOn"); Q.click("#bStart"); Q.wait_for_timeout(250); hand(Q)
        g1 = Q.evaluate("() => { var r = document.getElementById('bRedraw').getBoundingClientRect(), hb = document.getElementById('hand').getBoundingClientRect(); return {r:r.right, t:r.top, vw:innerWidth, hb:hb.bottom}; }"); bad1 = Q.evaluate(CHECK)
        redraw(Q); Q.click("#bRedraw"); Q.wait_for_timeout(120)
        g = Q.evaluate("() => { function R(q){ var r = document.querySelector(q).getBoundingClientRect(); return {t:r.top, b:r.bottom, l:r.left, r:r.right}; } return {p:R('#agBg .agp'), y:R('#bAgYes'), n:R('#bAgNo'), q:R('#agQ'), vw:innerWidth, vh:innerHeight, sw:document.documentElement.scrollWidth, qh:document.getElementById('agQ').getBoundingClientRect().height}; }")
        ok(not bad1 and g1["r"] <= g1["vw"] and g1["t"] - 8 >= g1["hb"] and ask(Q) and g["p"]["l"] >= 8 and g["p"]["r"] <= g["vw"] - 8 and g["p"]["b"] <= g["vh"] and g["y"]["r"] <= g["n"]["l"] and g["sw"] <= g["vw"] and g["qh"] < 30 and not Q.errs,
           "%d×%d：+1 の印は画面の中・手札に重ならない。小窓もおさまる（問いは1行）" % (w, h), [bad1, g1, g, Q.errs])
        cx.close()

    print("6. CPUも同じ決まり")
    cx = ctx(); A = page(cx)
    r = A.evaluate("""() => { var K = window.__kotodama, a = 0, b = 0, N = 6000; for (var i = 0; i < N; i++){ a += K.cpuTeam(true, false).reduce(function(s, f){ return s + f.total; }, 0); b += K.cpuTeam(true, true).reduce(function(s, f){ return s + f.total; }, 0); } return {off:Math.round(a / N), on:Math.round(b / N)}; }""")
    ok(r["on"] > r["off"] + 15, "CPUも、おまけありの試合では1回多く引き直す（3体の合計の平均が上がる）")
    cnt = A.evaluate("""() => { var K = window.__kotodama, calls = 0, max = 0, min = 99, real = Math.random; var N = 300, tot = 0;
      for (var i = 0; i < N; i++){ var t = K.cpuTeam(true, true); if (t.length !== 3 || new Set(t.map(function(f){ return f.r; })).size !== 3) return -1; tot++; }
      return tot; }""")
    ok(cnt == 300, "CPUの3体は、おまけありでも3体とも別の言葉", cnt)
    ok(not A.errs, "エラーなし（6）", A.errs); cx.close()

    print("7. 友だち対戦：部屋を作った人がえらんでいた方で、2人とも遊ぶ")
    def room(host_on, guest_on):
        c1 = ctx(390, 760); P1 = page(c1)
        P1.click("#bAgOn" if host_on else "#bAgOff")
        P1.click("#bFriend"); until(P1, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
        info1 = P1.evaluate("() => ({hidden:document.getElementById('rPk').hidden, t:document.getElementById('rAgT').textContent, dim:document.getElementById('rAgI').classList.contains('off')})"); bad1 = P1.evaluate(CHECK)
        code = P1.inner_text("#rUrl").strip().split("?r=")[-1]
        c2 = ctx(390, 760); T = page(c2)   # 入る人は、先にタイトルで自分の方をえらんでおく
        T.click("#bAgOn" if guest_on else "#bAgOff")
        T.wait_for_timeout(80); T.close()
        P2 = page(c2, PAGE + "?r=" + code)
        until(P2, "() => document.getElementById('bJoin') && document.getElementById('bJoin').offsetParent !== null", 6000)
        until(P2, "() => !document.getElementById('rPk').hidden", 4000)
        info2 = P2.evaluate("() => ({hidden:document.getElementById('rPk').hidden, t:document.getElementById('rAgT').textContent, dim:document.getElementById('rAgI').classList.contains('off')})"); bad2 = P2.evaluate(CHECK)
        P2.click("#bJoin")
        okb = until(P1, "() => document.querySelector('.scr.on').id === 'sBuild'", 15000) and until(P2, "() => document.querySelector('.scr.on').id === 'sBuild'", 15000)
        return P1, P2, info1, info2, bad1, bad2, okb, c1, c2
    P1, P2, i1, i2, b1, b2, okb, c1, c2 = room(False, True)
    ok(okb and i1 == {"hidden": False, "t": "なし", "dim": True} and i2 == i1 and not b1 and not b2, "作った人が「なし」・入る人が「あり」：部屋の画面に2人とも「なし」と出る（重なりなし）", [okb, i1, i2, b1, b2])
    if okb:
        hand(P2); redraw(P2); P2.click("#bRedraw", force=True); P2.wait_for_timeout(100)
        ok(S(P1, "S.agOn") is False and S(P2, "[S.agOn, S.ag, S.redraw]") == [False, False, False] and not ask(P2) and btn(P2)["off"], "2人ともおまけなしで始まる（入る人も、1回引き直すと灰色）", [S(P1, "S.agOn"), S(P2, "[S.agOn, S.ag, S.redraw]")])
        ok(P2.evaluate("() => localStorage.getItem('kotodama.again.v1')") == "1", "入る人の端末のえらんだ方は、変わらない")
    ok(not P1.errs and not P2.errs, "エラーなし（7a）", [P1.errs, P2.errs]); c1.close(); c2.close()
    P1, P2, i1, i2, b1, b2, okb, c1, c2 = room(True, False)
    ok(okb and i1 == {"hidden": False, "t": "あり", "dim": False} and i2 == i1 and not b1 and not b2, "作った人が「あり」・入る人が「なし」：部屋の画面に2人とも「あり」と出る", [okb, i1, i2, b1, b2])
    def back(pg, want):
        pg.reload(); pg.wait_for_timeout(900); pg.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); window.__t.big(false); }")
        if pg.locator("#bJoin").is_visible(): pg.click("#bJoin")
        return until(pg, "() => { var S = window.__t.S(); return S && S.net && S.phase === 'edit' && S.round === %d; }" % want, 8000)
    if okb:
        ok(S(P1, "[S.agOn, S.ag]") == [True, True] and S(P2, "[S.agOn, S.ag]") == [True, True] and btn(P1)["badge"] == "+1" and btn(P2)["badge"] == "+1", "2人ともおまけありで始まる（入る人にも +1）", [S(P1, "[S.agOn, S.ag]"), S(P2, "[S.agOn, S.ag]")])
        hand(P2); h0 = hands(P2); redraw(P2); h1 = hands(P2)
        bk = back(P2, 1)
        ok(bk and S(P2, "[S.redraw, S.ag]") == [False, True] and hands(P2) == h1 and btn(P2)["badge"] == "+1", "1回引き直して開き直す：その回の分は使ったまま、おまけは残っている（手札も同じ）", [bk, S(P2, "[S.redraw, S.ag]") if bk else None])
        P2.click("#bRedraw"); P2.wait_for_timeout(120); a7 = ask(P2); P2.click("#bAgYes"); P2.wait_for_timeout(100); P2.click("#bRedraw"); P2.wait_for_timeout(150); h2 = hands(P2)
        ok(a7 and S(P2, "[S.redraw, S.ag]") == [False, False] and not any(k in h0 or k in h1 for k in h2), "開き直したあとでも、聞かれて、おまけで引き直せる。手放した文字（開き直す前の分もふくむ）は来ない", [a7, S(P2, "[S.redraw, S.ag]"), h0, h1, h2])
        bk = back(P2, 1)
        ok(bk and S(P2, "[S.redraw, S.ag]") == [False, False] and hands(P2) == h2 and btn(P2)["off"], "★ おまけを使って開き直しても、おまけはもどらない（灰色のまま）", [bk, S(P2, "[S.redraw, S.ag]") if bk else None])
        ok(S(P1, "[S.redraw, S.ag]") == [True, True], "相手のおまけは、相手のもの（こちらが使っても減らない）", S(P1, "[S.redraw, S.ag]"))
        hand(P2); make(P2, "くま"); P2.wait_for_timeout(400); nxt(P2)
        ok(S(P2, "[S.round, S.redraw, S.ag]") == [2, True, False] and btn(P2)["badge"] == "", "2体目：その回の引き直しはある。おまけは、もうない", S(P2, "[S.round, S.redraw, S.ag]"))
    ok(not P1.errs and not P2.errs, "エラーなし（7b）", [P1.errs, P2.errs]); c1.close(); c2.close()
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
