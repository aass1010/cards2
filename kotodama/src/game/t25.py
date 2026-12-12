# v0.60：ポケット あり／なし をえらべる（2026-12-12 まさちゃんの案）
#   えらぶ場所はタイトルの切りかえ1つだけ（小さいポケットの絵＋「あり」「なし」）。えらんだ方は端末が覚える。はじめは「あり」。
#   CPU戦：その時えらんでいる方（CPUも同じ）。友だち対戦：部屋を作った人がえらんでいた方で2人とも遊ぶ（入る人はえらばない）。
#   部屋の画面に、どっちかが出る。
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
    def ctx(w=402, h=780): return b.new_context(viewport={"width": w, "height": h})
    def page(cx, url=PAGE):
        pg = cx.new_page(); pg.errs = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
        pg.goto(url); pg.wait_for_timeout(450); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }"); return pg
    def until(pg, js, ms=8000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if pg.evaluate(js): return True
            except Exception: pass
            pg.wait_for_timeout(40)
        return False
    S = lambda pg, expr: pg.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    PK = "S.pk.map(function(t){ return t ? t.b : null; })"
    sw = lambda pg: pg.evaluate("() => ({on:document.getElementById('bPkOn').classList.contains('on'), off:document.getElementById('bPkOff').classList.contains('on'), dim:document.getElementById('pkSw').classList.contains('off'), text:document.getElementById('pkSw').innerText.replace(/\\s+/g, ''), saved:localStorage.getItem('kotodama.pocket.v1')})")
    def hand(pg, tiles=HAND):
        pg.evaluate("a => { var S = window.__t.S(); S.redraw = true; S.phase = 'edit'; window.__t.hand(a); }", list(tiles)); pg.wait_for_timeout(60)
    def make(pg, w):
        for ch in w: pg.locator("#hand .tile", has_text=ch).first.click(force=True); pg.wait_for_timeout(30)
        pg.click("#bSubmit"); until(pg, "() => ['made', 'choose'].includes(window.__t.S().phase)")
        if S(pg, "S.phase") == "choose": pg.locator("#opts .opt:not(.used)").first.click(); until(pg, "() => window.__t.S().phase === 'made'")
    def nxt(pg): pg.click("#bSubmit"); until(pg, "() => window.__t.S().phase === 'edit'")

    print("1. タイトルの切りかえ")
    for (w, h) in ((402, 780), (375, 667), (360, 640), (375, 600), (320, 568)):
        cx = ctx(w, h); A = page(cx); bad = A.evaluate(CHECK)
        g = A.evaluate("() => { function R(q){ var r = document.querySelector(q).getBoundingClientRect(); return {t:r.top, b:r.bottom, l:r.left, r:r.right}; } return {sw:R('#pkSw'), st:R('#bStart'), how:R('#tHow'), vw:innerWidth, vh:innerHeight, ver:R('.ver')}; }")
        ok(not bad and g["sw"]["b"] <= g["st"]["t"] and g["sw"]["t"] >= g["how"]["b"] - 1 and g["sw"]["l"] >= 0 and g["sw"]["r"] <= g["vw"] and g["ver"]["b"] <= g["vh"] + 1,
           "%d×%d：切りかえは対戦ボタンのすぐ上。重なりなし・はみ出しなし" % (w, h), [bad, g])
        cx.close()
    cx = ctx(); A = page(cx); s0 = sw(A)
    ok(s0["on"] and not s0["off"] and not s0["dim"] and s0["text"] == "ありなし" and s0["saved"] in (None, "1"), "はじめは「あり」。出ている文字は「あり」「なし」だけ", s0)
    A.click("#bPkOff"); A.wait_for_timeout(80); s1 = sw(A)
    ok(s1["off"] and not s1["on"] and s1["dim"] and s1["saved"] == "0", "「なし」を押すと切りかわる", s1)
    A.reload(); A.wait_for_timeout(600); s2 = sw(A)
    ok(s2["off"] and s2["saved"] == "0", "開き直しても「なし」のまま（端末が覚える）", s2)

    print("2. CPU戦・ポケットなし")
    A.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }"); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    hid = A.evaluate("() => document.getElementById('pkrow').hidden"); bad = A.evaluate(CHECK)
    ok(S(A, "S.pkOn") is False and hid is True and not bad, "「なし」で始めたCPU戦：ポケットは出ない（重なりなし）", [S(A, "S.pkOn"), hid, bad])
    make(A, "くま"); A.wait_for_timeout(500)
    ok(S(A, "S.carry") is None and A.evaluate("() => document.getElementById('pkrow').hidden") is True and A.evaluate("() => document.querySelectorAll('.tile.fly').length") == 0, "札ができても、何も持っていかない", S(A, "S.carry"))
    nxt(A)
    ok(S(A, "S.round") == 2 and S(A, PK) == [None, None] and S(A, "S.hand.length") == 10 and A.evaluate("() => document.getElementById('pkrow').hidden") is True, "2体目は新しい10個だけ（今までどおり）", [S(A, PK)])
    hand(A); A.click("#bRedraw"); A.wait_for_timeout(80); A.locator("#hand .tile", has_text="く").first.click(force=True); A.wait_for_timeout(50)
    lab = [A.inner_text("#hcnt"), A.inner_text("#bRedraw")]; A.click("#bRedraw"); A.wait_for_timeout(150)
    ok(lab == ["のこす 1個", "9個を引き直す"] and A.inner_text("#msg").strip() == "1個のこして引き直した", "引き直しは今までどおり", lab)
    A.evaluate("() => location.assign(location.href.split('?')[0])"); A.wait_for_timeout(700)
    A.click("#bPkOn"); A.wait_for_timeout(80); A.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }"); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    ok(sw(A)["on"] and S(A, "S.pkOn") is True and A.evaluate("() => document.getElementById('pkrow').hidden") is False and A.evaluate("() => document.getElementById('pk').children.length") == 2, "「あり」にもどして始めると、ポケットが出る", S(A, "S.pkOn"))
    make(A, "くま"); A.wait_for_timeout(600)
    ok(len(S(A, "S.carry") or []) == 2, "「あり」では、札ができた時に2個が次へ行く", S(A, "S.carry"))
    ok(not A.errs, "エラーなし（1・2）", A.errs)
    A.reload(); A.wait_for_timeout(700)
    r = A.evaluate("""() => { var K = window.__kotodama, a = 0, b = 0, N = 1500; for (var i = 0; i < N; i++){ a += K.cpuTeam(false).reduce(function(s, f){ return s + f.total; }, 0); b += K.cpuTeam(true).reduce(function(s, f){ return s + f.total; }, 0); } return {off:Math.round(a / N), on:Math.round(b / N)}; }""")
    ok(r["on"] - r["off"] > 60 and 1900 < r["off"] < 2500, "CPUも同じ条件：「なし」のCPUは持っていかない（3体の合計の平均 なし %d ／ あり %d）" % (r["off"], r["on"]), r)
    cx.close()

    print("3. 友だち対戦：部屋を作った人がえらんでいた方で、2人とも遊ぶ")
    def room(host_on, guest_on):
        c1 = ctx(390, 760); P1 = page(c1)
        if not host_on: P1.click("#bPkOff")
        P1.click("#bFriend"); until(P1, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
        info1 = P1.evaluate("() => ({hidden:document.getElementById('rPk').hidden, t:document.getElementById('rPkT').textContent})"); bad1 = P1.evaluate(CHECK)
        code = P1.inner_text("#rUrl").strip().split("?r=")[-1]
        c2 = ctx(390, 760); T = page(c2)   # 入る人は、先にタイトルで自分の方をえらんでおく
        if not guest_on: T.click("#bPkOff")
        T.wait_for_timeout(80); T.close()
        P2 = page(c2, PAGE + "?r=" + code)
        until(P2, "() => document.getElementById('bJoin') && document.getElementById('bJoin').offsetParent !== null", 6000)
        until(P2, "() => !document.getElementById('rPk').hidden", 4000)
        info2 = P2.evaluate("() => ({hidden:document.getElementById('rPk').hidden, t:document.getElementById('rPkT').textContent})"); bad2 = P2.evaluate(CHECK)
        P2.click("#bJoin")
        okb = until(P1, "() => document.querySelector('.scr.on').id === 'sBuild'", 15000) and until(P2, "() => document.querySelector('.scr.on').id === 'sBuild'", 15000)
        return P1, P2, info1, info2, bad1, bad2, okb, c1, c2
    P1, P2, i1, i2, b1, b2, okb, c1, c2 = room(False, True)
    ok(okb and i1 == {"hidden": False, "t": "なし"} and i2 == {"hidden": False, "t": "なし"} and not b1 and not b2, "作った人が「なし」・入る人が「あり」：部屋の画面に2人とも「なし」と出る（重なりなし）", [okb, i1, i2, b1, b2])
    if okb:
        ok(S(P1, "S.pkOn") is False and S(P2, "S.pkOn") is False and P1.evaluate("() => document.getElementById('pkrow').hidden") and P2.evaluate("() => document.getElementById('pkrow').hidden"), "2人ともポケットなしで始まる", [S(P1, "S.pkOn"), S(P2, "S.pkOn")])
        hand(P2); make(P2, "くま"); P2.wait_for_timeout(400); nxt(P2)
        ok(S(P2, PK) == [None, None] and S(P2, "S.round") == 2, "入る人（自分は「あり」をえらんでいた）も、持っていかない", S(P2, PK))
        ok(P2.evaluate("() => localStorage.getItem('kotodama.pocket.v1')") in (None, "1"), "入る人の端末のえらんだ方は、変わらない（自分のCPU戦は「あり」のまま）")
    ok(not P1.errs and not P2.errs, "エラーなし（3a）", [P1.errs, P2.errs]); c1.close(); c2.close()
    P1, P2, i1, i2, b1, b2, okb, c1, c2 = room(True, False)
    ok(okb and i1 == {"hidden": False, "t": "あり"} and i2 == {"hidden": False, "t": "あり"}, "作った人が「あり」・入る人が「なし」：部屋の画面に2人とも「あり」と出る", [okb, i1, i2])
    if okb:
        ok(S(P1, "S.pkOn") is True and S(P2, "S.pkOn") is True and not P1.evaluate("() => document.getElementById('pkrow').hidden") and not P2.evaluate("() => document.getElementById('pkrow').hidden"), "2人ともポケットありで始まる", [S(P1, "S.pkOn"), S(P2, "S.pkOn")])
        hand(P2); make(P2, "くま"); P2.wait_for_timeout(700); c = S(P2, "S.carry"); nxt(P2)
        ok(len(c or []) == 2 and S(P2, PK) == c, "入る人（自分は「なし」をえらんでいた）にも、ポケットがある", [c, S(P2, PK)])
        P2.reload(); P2.wait_for_timeout(900); P2.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }")
        if P2.locator("#bJoin").is_visible(): P2.click("#bJoin")
        back = until(P2, "() => { var S = window.__t.S(); return S && S.net && S.round === 2 && S.phase === 'edit'; }", 8000)
        ok(back and S(P2, "S.pkOn") is True and S(P2, PK) == c, "開き直しても、その部屋は「あり」のまま（ポケットの中身も戻る）", [back, S(P2, PK) if back else None])
    ok(not P1.errs and not P2.errs, "エラーなし（3b）", [P1.errs, P2.errs]); c1.close(); c2.close()
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
