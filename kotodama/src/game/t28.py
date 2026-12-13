# v0.69：設定（2026-12-13 まさちゃん「目立たない、自然な場所に設定ボタンを配置し、ボタン配置そこで変えれることにしよう 今の位置と修正後の２パターン 音周りオンオフも設定から」）
#   入口は、前に「♪ 音あり」があった2か所（タイトルの下の行、作る画面の左下）。中で、音（あり・効果音だけ・なし）と、ボタンの場所（新しい形 b／前の形 a）をえらぶ。
#   ボタンの場所は、はじめは新しい形（「提出」はポケットの段の右）。えらんだものは、つぎに開いた時も同じ。作っている途中でえらんでも、その場で切りかわる。
# 先に: python3 build.py
from playwright.sync_api import sync_playwright
PAGE = "file:///home/claude/game/test/index.html"
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:300]))
BOX = """() => { var q = function(s){ var e = document.querySelector(s); if (!e || e.hidden || !e.getClientRects().length) return null; var r = e.getBoundingClientRect(); return {l:Math.round(r.left), t:Math.round(r.top), r:Math.round(r.right), b:Math.round(r.bottom), off:e.classList.contains('off'), txt:e.textContent, par:e.parentNode.id}; };
  var S = window.__t.S(); return {submit:q('#bSubmit'), redraw:q('#bRedraw'), clear:q('#bClear'), hand:q('#hand'), pk:q('#pk'), row:q('#pkrow'), set:q('#setP'), phase:S && S.phase, canRedraw:S && S.redraw, made:S ? S.fighters.length : 0, word:S ? S.word.length : 0}; }"""
OVER = "() => { var bad = []; document.querySelectorAll('.scr.on *, #setBg:not([hidden]) *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width && (r.right > window.innerWidth + 1 || r.left < -1 || r.bottom > window.innerHeight + 1)) bad.push(el.id || el.className); }); return bad.slice(0, 4); }"
SEG = "() => ({snd:Array.from(document.querySelectorAll('#segSnd button')).map(function(b){ return b.classList.contains('on'); }), btn:Array.from(document.querySelectorAll('#segBtn button')).map(function(b){ return b.dataset.b + ':' + b.classList.contains('on'); }), mode:window.__t.snd().mode, ls:[localStorage.getItem('kotodama.btn.v1')]})"
def hand(pg, tiles, word):
    pg.evaluate("a => { var S = window.__t.S(); S.redraw = true; S.phase = 'edit'; window.__t.hand(a); }", list(tiles)); pg.wait_for_timeout(100)
    for ch in word: pg.locator("#hand .tile:not(.used)", has_text=ch).first.click(force=True); pg.wait_for_timeout(50)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    for w, h in ((393, 852), (320, 568)):
        ctx = b.new_context(viewport={"width": w, "height": h}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        print(f"{w}×{h}")
        pg.goto(PAGE); pg.wait_for_timeout(700)
        t0 = pg.evaluate("() => ({set:!!document.getElementById('bSet') && document.getElementById('bSet').textContent, old:!!document.getElementById('bSnd') || !!document.getElementById('bSnd2'), ver:document.querySelector('.ver').textContent, open:!document.getElementById('setBg').hidden})")
        ok(t0["set"] == "設定" and not t0["old"] and "設定" in t0["ver"] and "♪" not in t0["ver"] and not t0["open"], "タイトルの下の行に「設定」がある（前の「♪ 音あり」の場所）。はじめは閉じている", t0)
        pg.click("#bSet"); pg.wait_for_timeout(250); s = pg.evaluate(SEG); bx = pg.evaluate(BOX)
        ok(bx["set"] and s["snd"] == [True, False, False] and s["btn"] == ["b:true", "a:false"] and not pg.evaluate(OVER), "押すと設定が開く。音は「あり」、ボタンの場所は新しい形がえらばれている。はみ出しなし", [s, pg.evaluate(OVER)])
        one = pg.evaluate("() => Array.from(document.querySelectorAll('#segSnd button')).map(function(b){ return [Math.round(b.getBoundingClientRect().height), b.scrollWidth <= b.clientWidth + 1]; })")
        ok(len(set(x[0] for x in one)) == 1 and one[0][0] <= 46 and all(x[1] for x in one), "音の3つのボタンは、文字が折れずに1行でならぶ", one)
        pg.locator("#segSnd button").nth(2).click(); pg.wait_for_timeout(150); s2 = pg.evaluate(SEG)
        pg.locator("#segSnd button").nth(1).click(); pg.wait_for_timeout(150); s3 = pg.evaluate(SEG)
        ok(s2["snd"] == [False, False, True] and s2["mode"] == 2 and s3["snd"] == [False, True, False] and s3["mode"] == 1, "音を「なし」「効果音だけ」にえらべる", [s2, s3])
        pg.locator("#segSnd button").nth(0).click(); pg.wait_for_timeout(150)
        pg.mouse.click(4, 4); pg.wait_for_timeout(200); c1 = pg.evaluate("() => document.getElementById('setBg').hidden")
        pg.click("#bSet"); pg.wait_for_timeout(200); pg.click("#bSetClose"); pg.wait_for_timeout(200); c2 = pg.evaluate("() => document.getElementById('setBg').hidden")
        ok(c1 and c2 and pg.evaluate(SEG)["mode"] == 0, "外がわを押しても、「とじる」を押しても閉じる", [c1, c2])
        # はじめは新しい形
        pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.pickwait(350); }"); pg.click("#bStart"); pg.wait_for_timeout(300); hand(pg, "かつこうきけすちへわ", "かつ"); a = pg.evaluate(BOX)
        ok(a["submit"]["par"] == "pkrow" and a["redraw"]["par"] == "acts", "はじめは新しい形（「提出」はポケットの段の右）", a["submit"])
        # 作っている途中で、前の形にする
        pg.click("#bSet2"); pg.wait_for_timeout(250); o1 = pg.evaluate(OVER); pg.locator("#segBtn button").nth(1).click(); pg.wait_for_timeout(250); s4 = pg.evaluate(SEG); pg.click("#bSetClose"); pg.wait_for_timeout(250); o = pg.evaluate(BOX)
        ok(not o1 and s4["btn"] == ["b:false", "a:true"] and s4["ls"] == ["a"], "作る画面の左下の「設定」から、前の形をえらべる（えらんだものは保存される）。はみ出しなし", [o1, s4])
        ok(o["submit"]["par"] == "acts" and o["clear"]["r"] < o["redraw"]["l"] and o["redraw"]["r"] < o["submit"]["l"] and o["submit"]["t"] > o["hand"]["b"] and o["word"] == 2 and not pg.evaluate(OVER), "その場で切りかわる：下の段に「もどす」「引き直す」「提出」の3つ。ならべた文字はそのまま。はみ出しなし", [o["clear"], o["redraw"], o["submit"]])
        ok(o["pk"] is not None and (o["row"]["r"] - o["row"]["l"]) > 0, "前の形でも、ポケットは今までどおり出る", o["pk"])
        # 前の形：「◯個を引き直す」を2回すばやく → 提出されない。引き直したあとは「引き直す」が消える
        x, y = (o["redraw"]["l"] + o["redraw"]["r"]) / 2, (o["redraw"]["t"] + o["redraw"]["b"]) / 2
        pg.mouse.click(x, y); pg.wait_for_timeout(120); pg.mouse.click(x, y); pg.wait_for_timeout(300); k = pg.evaluate(BOX)
        ok(k["phase"] == "pick" and k["canRedraw"], "前の形でも、「引き直す」を2回すばやく押して、選ぶ前に引き直すことはない", [k["phase"], k["canRedraw"]])
        pg.wait_for_timeout(250); x2, y2 = (k["redraw"]["l"] + k["redraw"]["r"]) / 2, (k["redraw"]["t"] + k["redraw"]["b"]) / 2
        pg.mouse.click(x2, y2); pg.wait_for_timeout(120); pg.mouse.click(x2, y2); pg.wait_for_timeout(500); k2 = pg.evaluate(BOX)
        ok(k2["phase"] == "edit" and not k2["canRedraw"] and k2["made"] == 0 and k2["word"] == 2, "前の形でも、「◯個を引き直す」を2回すばやく押して、提出されることはない", k2)
        ok(k2["redraw"] is None and k2["submit"]["par"] == "acts" and (k2["submit"]["r"] - k2["submit"]["l"]) > (k2["clear"]["r"] - k2["clear"]["l"]), "前の形：引き直したあとは「引き直す」が消えて、「もどす」「提出」の2つ（v0.67 までと同じ）", [k2["redraw"], k2["submit"]])
        pg.wait_for_timeout(400); pg.click("#bSubmit"); pg.wait_for_timeout(1200)
        if pg.evaluate("() => window.__t.S().phase") == "choose": pg.locator("#opts .opt:not(.used)").first.click(); pg.wait_for_timeout(900)
        m = pg.evaluate(BOX)
        ok(m["phase"] == "made" and m["made"] == 1 and m["submit"]["par"] == "acts" and m["submit"]["txt"].startswith("2体目を作る") and not pg.evaluate(OVER), "前の形でも、提出して札になり、つぎへ進むボタンが下に出る", m["submit"])
        # 開き直しても、えらんだ形のまま。新しい形にもどせる
        pg.goto(PAGE); pg.wait_for_timeout(600); pg.evaluate("() => window.__t.times(99000, 99000, 99000)"); pg.click("#bStart"); pg.wait_for_timeout(300); hand(pg, "かつこうきけすちへわ", ""); r1 = pg.evaluate(BOX)
        ok(r1["submit"]["par"] == "acts", "開き直しても、前の形のまま", r1["submit"])
        pg.click("#bSet2"); pg.wait_for_timeout(200); pg.locator("#segBtn button").nth(0).click(); pg.wait_for_timeout(200); pg.click("#bSetClose"); pg.wait_for_timeout(200); r2 = pg.evaluate(BOX)
        ok(r2["submit"]["par"] == "pkrow" and pg.evaluate("() => localStorage.getItem('kotodama.btn.v1')") == "b" and r2["redraw"] and not pg.evaluate(OVER), "新しい形にもどせる", r2["submit"])
        # ポケットなしで、前の形：ポケットの段は出ない
        pg.evaluate("() => { localStorage.setItem('kotodama.pocket.v1', '0'); localStorage.setItem('kotodama.btn.v1', 'a'); }"); pg.goto(PAGE); pg.wait_for_timeout(600); pg.evaluate("() => window.__t.times(99000, 99000, 99000)"); pg.click("#bStart"); pg.wait_for_timeout(300); hand(pg, "かつこうきけすちへわ", "かつ"); r3 = pg.evaluate(BOX)
        ok(r3["row"] is None and r3["submit"]["par"] == "acts" and not pg.evaluate(OVER), "ポケットなし＋前の形：ポケットの段は出ない（v0.67 までと同じ）", r3["row"])
        ok(not errs, "ページのエラーなし", errs[:2])
        ctx.close()
    b.close()
print(f"合計: ○ {n[0]} ／ × {n[1]}")
