# v0.51：時間のくりこし（2026-12-12 まさちゃんの決まり）
#   札ができた時に時計に残っていた分は、次の1体に足す。1体目を5秒で作れば、2体目は 60＋55＝115秒。2体目も5秒なら、3体目は170秒。
#   好きな体に好きなだけ使える180秒ではない（余りを次へ送るだけ）。時間切れは余り0。AIの判定中は時計が止まる。できた札を見せる時間は別。
# 先に: node ../sim/daiyaku.js 8787 ／ node ../sim/toorimichi.js 8788 ／ python3 build.py
import json, time, urllib.request
from playwright.sync_api import sync_playwright
UK, NT = "http://127.0.0.1:8787", "http://127.0.0.1:8788"
PAGE = "file:///home/claude/game/test/index.html"
def post(base, p, o=None): return urllib.request.urlopen(urllib.request.Request(base + p, data=json.dumps(o or {}).encode(), method="POST")).read()
def state(): return json.loads(urllib.request.urlopen(UK + "/ctl/state").read())
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:400]))
post(UK, "/ctl/reset"); post(NT, "/ctl/reset"); post(UK, "/ctl/prop", {"ANTHROPIC_API_KEY": state()["key"]})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    def device():
        cx = b.new_context(viewport={"width": 390, "height": 760}); pg = cx.new_page(); pg.errs = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
        pg.goto(PAGE); pg.wait_for_timeout(400); return pg
    def until(pg, js, ms=8000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if pg.evaluate(js): return True
            except Exception: pass
            pg.wait_for_timeout(40)
        return False
    S = lambda pg, expr: pg.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    left = lambda pg: pg.evaluate("() => { var S = window.__t.S(); return S.left ? S.left : Math.max(0, S.dl - Date.now()); }")   # 時計に残っているミリ秒
    def word(pg, tiles, w):
        pg.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in w: pg.locator("#hand .tile", has_text=ch).first.click(force=True); pg.wait_for_timeout(30)
        pg.click("#bSubmit")
    near = lambda a, b, tol=600: abs(a - b) <= tol

    # --- 1. ふつうの時計（60秒）で：5秒ほどで作ると、2体目は 115秒ほど ---
    K = device(); K.evaluate("() => window.__t.times(60000, 10000, 30000)"); K.click("#bStart"); K.wait_for_timeout(300)
    l0 = left(K); K.wait_for_timeout(4200)
    word(K, "くまかみいぬとりさる", "くま"); until(K, "() => ['made', 'choose'].includes(window.__t.S().phase)")
    if S(K, "S.phase") == "choose": K.locator("#opts .opt").first.click(); until(K, "() => window.__t.S().phase === 'made'")
    bank1 = S(K, "S.bank")
    ok(near(l0, 60000, 800) and 54000 <= bank1 <= 56500, "1体目は60秒から。5秒ほどで作ると、余りは55秒ほど", [l0, bank1])
    K.wait_for_timeout(1500)   # できた札を見ている時間は、余りをへらさない
    K.click("#bSubmit"); until(K, "() => window.__t.S().phase === 'edit' && window.__t.S().round === 2")
    l2 = left(K); msg2 = K.inner_text("#msg"); tm2 = K.inner_text("#tm")
    ok(near(l2, 60000 + bank1, 500) and 113500 <= l2 <= 116500, "2体目は 60＋余り＝115秒ほど（できた札を見ていた時間は引かない）", [l2, bank1])
    sec = int("".join(ch for ch in msg2 if ch.isdigit()) or 0)
    ok(msg2.startswith("あまった") and msg2.endswith("秒をたした") and 54 <= sec <= 57 and "のこり 11" in tm2, "始まりに「あまった◯秒をたした」と出て、時計は「のこり 115秒」あたり：" + msg2 + "／" + tm2)
    K.wait_for_timeout(4000)
    word(K, "くまかみいぬとりさる", "かみ"); until(K, "() => ['made', 'choose'].includes(window.__t.S().phase)")
    if S(K, "S.phase") == "choose": K.locator("#opts .opt").first.click(); until(K, "() => window.__t.S().phase === 'made'")
    bank2 = S(K, "S.bank")
    K.click("#bSubmit"); until(K, "() => window.__t.S().phase === 'edit' && window.__t.S().round === 3")
    l3 = left(K)
    ok(105000 <= bank2 <= 112500 and near(l3, 60000 + bank2, 500) and 165000 <= l3 <= 172500, "2体目も5秒ほどで作ると、3体目は170秒ほど", [bank2, l3])
    ok(l3 <= 180000, "3体の合計は、最大180秒をこえない", l3)
    ok(not K.errs, "エラーなし（1）", K.errs)

    # --- 2. 短い時計で、こまかい所 ---
    A = device(); A.evaluate("() => window.__t.times(6000, 1500, 30000)"); A.click("#bStart"); A.wait_for_timeout(200)
    # 時間切れ → 余り0。2体目は、もとの長さ（6秒）ちょうど
    until(A, "() => window.__t.S().phase === 'made'", 9000)
    ok(S(A, "S.fighters[0].to") == 1 and S(A, "S.bank") == 0, "時間切れの札は、余り0", [S(A, "S.fighters[0].name"), S(A, "S.bank")])
    until(A, "() => window.__t.S().phase === 'edit' && window.__t.S().round === 2", 5000)
    la = left(A); ma = A.inner_text("#msg")
    ok(near(la, 6000, 500) and "あまった" not in ma, "そのあとの2体目は、もとの長さのまま（足されない。ひとことも出ない）", [la, ma])
    ok(not A.errs, "エラーなし（2a）", A.errs)
    A.close()
    # AIの判定中は時計が止まる（前からの決まり）：AIが2.5秒かかっても、余りはへらない
    B2 = device(); B2.evaluate("() => { window.__t.times(12000, 1500, 30000); window.__t.big(false); }"); B2.click("#bStart"); B2.wait_for_timeout(200)
    post(UK, "/ctl/set", {"delay": 2500})
    B2.evaluate("a => window.__t.hand(a)", list("たいしんあいうえおか"))
    for ch in "たいしん": B2.locator("#hand .tile", has_text=ch).first.click(force=True); B2.wait_for_timeout(30)
    B2.locator("#word .pill", has_text="じ").first.click(); B2.wait_for_timeout(60)
    before = left(B2); B2.click("#bSubmit"); t0 = time.time()
    got = until(B2, "() => window.__t.S().phase === 'choose'", 9000); waited = time.time() - t0
    post(UK, "/ctl/set", {"delay": 0})
    B2.locator("#opts .opt").first.click(); until(B2, "() => window.__t.S().phase === 'made'")
    bk = S(B2, "S.bank")
    ok(got and waited >= 2.0 and before - bk < 1500, "AIの判定を待っていた %.1f秒は、余りからへらない（出す前の残り %d → 余り %d ミリ秒）" % (waited, before, bk), [got, before, bk])
    ok(not B2.errs, "エラーなし（2b）", B2.errs)
    B2.close()

    # --- 3. 候補をえらんでいる間は時計が動く。えらんだ時の残りが余りになる ---
    C = device(); C.evaluate("() => window.__t.times(9000, 1500, 30000)"); C.click("#bStart"); C.wait_for_timeout(200)
    word(C, "かみあいうえおきくけ", "かみ"); until(C, "() => window.__t.S().phase === 'choose'")
    C.wait_for_timeout(2000); lc = left(C)
    C.locator("#opts .opt").first.click(); until(C, "() => window.__t.S().phase === 'made'")
    bc = S(C, "S.bank")
    ok(near(bc, lc, 500) and bc < 7500, "えらぶのに使った時間は、余りからへる（えらんだ時の残り %d ≒ 余り %d）" % (lc, bc), [lc, bc])
    # できた札の画面は、時間が来たら自分で次へ進む。そのときも余りは足される
    until(C, "() => window.__t.S().phase === 'edit' && window.__t.S().round === 2", 4000)
    lc2 = left(C)
    ok(near(lc2, 9000 + bc, 600), "できた札の画面が時間で進んでも、2体目に余りが足される（%d ≒ 9000＋%d）" % (lc2, bc), [lc2, bc])
    # 時間切れで「いちばん上の候補」に決まったときは、余り0
    word(C, "かみあいうえおきくけ", "かみ"); until(C, "() => window.__t.S().phase === 'choose'")
    until(C, "() => window.__t.S().phase === 'made'", 20000)
    ok(S(C, "S.bank") == 0 and "時間切れ" in C.inner_text("#msg"), "えらんでいる途中で時間切れ（いちばん上に決まる）なら、余り0：" + C.inner_text("#msg"), S(C, "S.bank"))
    ok(not C.errs, "エラーなし（3）", C.errs)
    C.close()

    # --- 4. 友だち対戦：2人とも同じ決まり。できた札の画面で閉じて開き直しても、余りは消えない ---
    P1 = device(); P1.evaluate("() => window.__t.times(20000, 60000, 30000)"); P1.click("#bFriend")
    until(P1, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
    url = P1.inner_text("#rUrl").strip(); code = url.split("?r=")[-1]
    cx2 = b.new_context(viewport={"width": 390, "height": 760}); P2 = cx2.new_page(); P2.errs = []
    P2.on("pageerror", lambda e: P2.errs.append(str(e)))
    P2.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
    P2.goto(PAGE + "?r=" + code); P2.wait_for_timeout(500); P2.evaluate("() => window.__t.times(20000, 4000, 30000)")
    until(P2, "() => document.getElementById('bJoin') && document.getElementById('bJoin').offsetParent !== null", 6000); P2.click("#bJoin")
    okb = until(P1, "() => document.querySelector('.scr.on').id === 'sBuild'", 15000) and until(P2, "() => document.querySelector('.scr.on').id === 'sBuild'", 15000)
    ok(okb, "友だち対戦が始まる（2人とも作る画面）", [P1.evaluate("() => document.querySelector('.scr.on').id"), P2.evaluate("() => document.querySelector('.scr.on').id"), P2.inner_text("body")[:80]])
    if okb:
        P1.wait_for_timeout(1500)
        word(P1, "くまかみいぬとりさる", "くま"); until(P1, "() => ['made', 'choose'].includes(window.__t.S().phase)")
        if S(P1, "S.phase") == "choose": P1.locator("#opts .opt").first.click(); until(P1, "() => window.__t.S().phase === 'made'")
        bn = S(P1, "S.bank"); net = S(P1, "S.net")
        ok(net >= 1 and 15000 <= bn <= 19000, "友だち対戦でも、早く作った余りが決まる", [net, bn])
        P1.evaluate("() => window.__t.times(20000, 60000, 30000)"); P1.wait_for_timeout(600)   # できた札の画面のまま止めておく
        P1.reload(); P1.wait_for_timeout(900); P1.evaluate("() => window.__t.times(20000, 60000, 30000)")
        if P1.locator("#bJoin").is_visible(): P1.click("#bJoin")
        back = until(P1, "() => { var S = window.__t.S(); return S && S.phase === 'made' && S.fighters.length === 1; }", 8000)
        bn2 = S(P1, "S.bank") if back else None
        ok(back and near(bn2, bn, 50), "できた札の画面で開き直しても、余りはそのまま", [back, bn, bn2])
        if back:
            P1.click("#bSubmit"); until(P1, "() => window.__t.S().phase === 'edit' && window.__t.S().round === 2", 6000)
            ln = left(P1)
            ok(near(ln, 20000 + bn, 600), "開き直したあとの2体目にも、余りが足される（%d ≒ 20000＋%d）" % (ln, bn), [ln, bn])
    ok(not P1.errs and not P2.errs, "エラーなし（4）", [P1.errs, P2.errs])
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
