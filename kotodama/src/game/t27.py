# v0.68：ボタンの場所（2026-12-13 まさちゃん「ボタンの場所バランスについて検討を」「間違えて提出を押してしまうと意図せず進めてしまう気がする」）
#   「提出」はポケットの段の右（手札からはなす）。下の段は「もどす」「引き直す」だけ。引き直しを使ったあとは、灰色で同じ場所に残す。
#   「引き直す」を2回すばやく押しても、のこす文字を選ぶ前に引き直さない。札ができたあとの「◯体目を作る」は、今までどおり下の段。
#   いちばん細い画面で、上の「◯体目 を作る」の札の文字が折れない。
# 先に: python3 build.py
from playwright.sync_api import sync_playwright
PAGE = "file:///home/claude/game/test/index.html"
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:300]))
BOX = """() => { var q = function(s){ var e = document.querySelector(s); if (!e || e.hidden || !e.getClientRects().length) return null; var r = e.getBoundingClientRect(); return {l:Math.round(r.left), t:Math.round(r.top), r:Math.round(r.right), b:Math.round(r.bottom), off:e.classList.contains('off'), txt:e.textContent, par:e.parentNode.id}; };
  var S = window.__t.S(); return {submit:q('#bSubmit'), redraw:q('#bRedraw'), clear:q('#bClear'), hand:q('#hand'), pk:q('#pk'), row:q('#pkrow'), acts:q('#acts'), phase:S.phase, canRedraw:S.redraw, round:S.round, made:S.fighters.length, word:S.word.length}; }"""
OVER = "() => { var bad = []; document.querySelectorAll('.scr.on *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width && (r.right > window.innerWidth + 1 || r.left < -1 || r.bottom > window.innerHeight + 1)) bad.push(el.id || el.className); }); return bad.slice(0, 4); }"
def setup(pg, tiles, word, pocket=True):
    pg.goto(PAGE); pg.wait_for_timeout(500); pg.evaluate("p => { try { localStorage.setItem('kotodama.pocket.v1', p ? '1' : '0'); } catch (e) {} }", pocket); pg.goto(PAGE); pg.wait_for_timeout(600)
    pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.pickwait(350); }"); pg.click("#bStart"); pg.wait_for_timeout(300)   # 2回押しの止めを、本番と同じ0.35秒にして確かめる
    pg.evaluate("a => { var S = window.__t.S(); S.redraw = true; S.phase = 'edit'; window.__t.hand(a); }", list(tiles)); pg.wait_for_timeout(100)
    for ch in word: pg.locator("#hand .tile:not(.used)", has_text=ch).first.click(force=True); pg.wait_for_timeout(50)
def mid(b): return (b["l"] + b["r"]) / 2, (b["t"] + b["b"]) / 2
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    for w, h in ((393, 852), (320, 568), (430, 932), (360, 640)):
        pg = b.new_page(viewport={"width": w, "height": h}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        print(f"{w}×{h}")
        setup(pg, "いうかきけすちへゆわ", ""); s = pg.evaluate(BOX)
        ok(s["submit"] and s["submit"]["par"] == "pkrow" and s["submit"]["off"] and s["submit"]["txt"] == "提出", "「提出」はポケットの段にある。文字を置くまでは灰色", s["submit"])
        ok(s["hand"]["t"] - s["submit"]["b"] >= 36 and abs(s["submit"]["r"] - s["hand"]["r"]) <= 2 and abs(s["pk"]["l"] - s["hand"]["l"]) <= 2, "「提出」は手札から36ピクセル以上はなれ、右はしは手札の右はしにそろう（ポケットの左はしも、手札の左はし）", [s["submit"], s["hand"], s["pk"]])
        ok(s["submit"]["l"] - s["pk"]["r"] >= 24, "ポケットと「提出」の間は24ピクセル以上あいている", [s["pk"], s["submit"]])
        ok(s["clear"] and s["redraw"] and s["redraw"]["par"] == "acts" and s["clear"]["r"] < s["redraw"]["l"] and (s["redraw"]["r"] - s["redraw"]["l"]) > (s["clear"]["r"] - s["clear"]["l"]) and s["redraw"]["txt"] == "引き直す" and not s["redraw"]["off"], "下の段は「もどす」（左）と「引き直す」（右。大きい）", [s["clear"], s["redraw"]])
        ok(not pg.evaluate(OVER), "はみ出しなし（作りはじめ）", pg.evaluate(OVER))
        pip = pg.evaluate("() => { var p = document.querySelector('.pip.now'), s = p.querySelector('.solo'), t = p.querySelector('.tm'), pr = p.getBoundingClientRect(), tr = t.getBoundingClientRect(); return {lines:Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight || 16)), inside:tr.bottom <= pr.bottom + 0.5 && tr.top >= pr.top - 0.5, sw:s.scrollWidth, cw:s.clientWidth}; }")
        ok(pip["inside"] and pip["sw"] <= pip["cw"] + 1, "上の「◯体目 を作る」の札は、文字が折れず、のこり秒が札の中におさまる", pip)
        # 言葉を置く → 提出が黄色
        setup(pg, "かつこうきけすちへわ", "かつこう"); s2 = pg.evaluate(BOX)
        ok(s2["submit"] and not s2["submit"]["off"] and not pg.evaluate(OVER), "2文字以上ならべると「提出」が押せる色になる。はみ出しなし", s2["submit"])
        # 「引き直す」を2回すばやく
        x, y = mid(s2["redraw"]); pg.mouse.click(x, y); pg.wait_for_timeout(120); pg.mouse.click(x, y); pg.wait_for_timeout(300); s3 = pg.evaluate(BOX)
        ok(s3["phase"] == "pick" and s3["canRedraw"] and s3["submit"] is None, "「引き直す」を2回すばやく押しても、のこす文字を選ぶ画面で止まる（引き直しは使われない）。この画面に「提出」は出ない", [s3["phase"], s3["canRedraw"]])
        ok(s3["redraw"]["txt"].endswith("を引き直す") and s3["clear"]["txt"] == "やめる" and abs(s3["redraw"]["l"] - s2["redraw"]["l"]) <= 2, "選ぶ画面の「◯個を引き直す」「やめる」は、同じ場所に出る", [s3["redraw"], s3["clear"]])
        # 0.4秒おいて「◯個を引き直す」を2回すばやく → 提出されない
        pg.wait_for_timeout(250); pg.mouse.click(x, y); pg.wait_for_timeout(120); pg.mouse.click(x, y); pg.wait_for_timeout(500); s4 = pg.evaluate(BOX)
        ok(s4["phase"] == "edit" and not s4["canRedraw"] and s4["made"] == 0 and s4["word"] == 4, "「◯個を引き直す」を2回すばやく押しても、提出されない（引き直しが1回されるだけ）", s4)
        ok(s4["redraw"] and s4["redraw"]["off"] and s4["redraw"]["txt"] == "引き直す" and abs(s4["redraw"]["l"] - s2["redraw"]["l"]) <= 2 and abs(s4["clear"]["r"] - s2["clear"]["r"]) <= 2 and abs(s4["submit"]["l"] - s2["submit"]["l"]) <= 2, "引き直したあと、「引き直す」は灰色で同じ場所に残る。「もどす」「提出」の場所も変わらない", [s4["redraw"], s4["submit"]])
        hand0 = pg.evaluate("() => window.__t.S().hand.map(function(t){ return t.id; }).join(',')"); pg.mouse.click(x, y); pg.wait_for_timeout(500); s5 = pg.evaluate(BOX)
        ok(s5["phase"] == "edit" and hand0 == pg.evaluate("() => window.__t.S().hand.map(function(t){ return t.id; }).join(',')"), "灰色の「引き直す」を押しても、何も起きない")
        ok(not pg.evaluate(OVER), "はみ出しなし（引き直したあと）", pg.evaluate(OVER))
        # 「提出」を2回すばやく（候補が1つの言葉）→ 札ができるだけで、つぎの1体へ進まない
        setup(pg, "すいかきけちへゆわと", "すいか"); s6 = pg.evaluate(BOX); x2, y2 = mid(s6["submit"])
        pg.mouse.click(x2, y2); pg.wait_for_timeout(120); pg.mouse.click(x2, y2); pg.wait_for_timeout(1300); s7 = pg.evaluate(BOX)
        if s7["phase"] == "choose": pg.locator("#opts .opt:not(.used)").first.click(); pg.wait_for_timeout(900); s7 = pg.evaluate(BOX)
        ok(s7["phase"] == "made" and s7["made"] == 1 and s7["round"] == 1, "「提出」を2回すばやく押しても、札が1体できるだけ（つぎへ進まない）", s7)
        ok(s7["submit"] and s7["submit"]["par"] == "acts" and s7["submit"]["txt"].startswith("2体目を作る") and s7["submit"]["t"] > s6["hand"]["t"], "札ができたあとの「2体目を作る」は、今までどおり下の段", s7["submit"])
        ok(not pg.evaluate(OVER), "はみ出しなし（札ができた画面）", pg.evaluate(OVER))
        pg.click("#bSubmit"); pg.wait_for_timeout(1200); s8 = pg.evaluate(BOX)
        ok(s8["phase"] == "edit" and s8["round"] == 2 and s8["submit"]["par"] == "pkrow" and s8["submit"]["txt"] == "提出" and s8["redraw"] and not s8["redraw"]["off"], "2体目では、「提出」がポケットの段にもどり、「引き直す」がまた使える", s8)
        # ポケットなし
        setup(pg, "かつこうきけすちへわ", "かつ", pocket=False); s9 = pg.evaluate(BOX)
        ok(s9["pk"] is None and s9["submit"] and s9["submit"]["par"] == "pkrow" and abs(s9["submit"]["r"] - s9["hand"]["r"]) <= 2 and s9["hand"]["t"] - s9["submit"]["b"] >= 36 and not pg.evaluate(OVER), "ポケットなしでも、「提出」は同じ段の右に出る。はみ出しなし", [s9["pk"], s9["submit"]])
        ok(not errs, "ページのエラーなし", errs[:2])
        pg.evaluate("() => { try { localStorage.removeItem('kotodama.pocket.v1'); } catch (e) {} }"); pg.close()
    b.close()
print(f"合計: ○ {n[0]} ／ × {n[1]}")
