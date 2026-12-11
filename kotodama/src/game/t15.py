# スタンプ：友だち対戦の、札を見せ合う画面と結果の画面で、相手に一言を送る（v0.36）
# 先に: node ../sim/daiyaku.js 8787 ／ node ../sim/toorimichi.js 8788 ／ python3 build.py
import json, time, urllib.request
from playwright.sync_api import sync_playwright
UK, NT = "http://127.0.0.1:8787", "http://127.0.0.1:8788"
PAGE = "file:///home/claude/game/test/index.html"
def post(base, p, o=None): return json.loads(urllib.request.urlopen(urllib.request.Request(base + p, data=json.dumps(o or {}).encode(), method="POST")).read())
def get(base, p): return json.loads(urllib.request.urlopen(base + p).read())
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:400]))
post(UK, "/ctl/reset"); post(NT, "/ctl/reset")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    def device(url=PAGE):
        cx = b.new_context(viewport={"width": 390, "height": 760}, device_scale_factor=2); pg = cx.new_page(); pg.errs = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
        pg.goto(url); pg.wait_for_timeout(400); return pg
    def until(pg, js, ms=8000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if pg.evaluate(js): return True
            except Exception: pass
            pg.wait_for_timeout(60)
        return False
    def make3(pg):
        pg.evaluate("() => window.__t.times(99000, 99000, 99000)")
        for tiles, word, pills in (("にんきくまとりさるい", "にんき", ""), ("かくかあいうえおさし", "かくか", ""), ("けとうあいおかきくさ", "けとう", "げ")):
            until(pg, "() => window.__t.S() && window.__t.S().phase === 'edit'")
            pg.evaluate("a => window.__t.hand(a)", list(tiles))
            for ch in word: pg.locator("#hand .tile", has_text=ch).first.click(force=True)
            for ch in pills: pg.locator("#word .pill", has_text=ch).first.click()
            pg.click("#bSubmit"); until(pg, "() => window.__t.S().phase === 'made'"); pg.wait_for_timeout(100)
            if pg.evaluate("() => window.__t.S().fighters.length") < 3: pg.click("#bSubmit")
    stamps = lambda pg: pg.evaluate("() => [...document.querySelectorAll('.stamp')].map(e => [e.childNodes[0].textContent, e.classList.contains('mine'), !!e.querySelector('small')])")
    step = lambda pg: pg.evaluate("() => { var b = window.__t.B(); return b ? b.step : -1; }")
    scr = lambda pg: pg.evaluate("() => document.querySelector('.scr.on').id")
    A = device(); A.click("#bFriend"); until(A, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
    url = A.inner_text("#rUrl").strip(); code = url.split("?r=")[-1]
    Bp = device(PAGE + "?r=" + code); until(Bp, "() => document.getElementById('bJoin').offsetParent"); Bp.click("#bJoin")
    until(A, "() => document.querySelector('.scr.on').id === 'sBuild'"); until(Bp, "() => document.querySelector('.scr.on').id === 'sBuild'")
    make3(A); make3(Bp)
    until(A, "() => document.getElementById('bSubmit').textContent.startsWith('対戦をはじめる')"); until(Bp, "() => document.getElementById('bSubmit').textContent.startsWith('対戦をはじめる')")
    A.click("#bSubmit"); Bp.click("#bSubmit")
    ok(until(A, "() => document.querySelector('.scr.on').id === 'sBattle'") and until(Bp, "() => document.querySelector('.scr.on').id === 'sBattle'"), "2人とも対戦の画面に入った", [scr(A), scr(Bp)])
    A.wait_for_timeout(600)
    ok(A.is_visible("#bStamp") and Bp.is_visible("#bStamp") and not A.is_visible("#stPanel"), "友だち対戦では、じぶんの帯に顔のボタンが出る")
    s0 = step(A)
    A.click("#bStamp"); A.wait_for_timeout(150)
    names = A.locator("#stPanel .st").all_inner_texts()
    ok(A.is_visible("#stPanel") and names == ["すっご！", "つよ！", "やるやん", "天才か", "なにそれ！？", "草", "うそやん…", "まいった", "もう一回！"], "顔のボタンで、9このスタンプが並ぶ", names)
    A.screenshot(path="/home/claude/work/c/st/real_panel.png")
    A.locator("#stPanel .st", has_text="すっご！").click(); A.wait_for_timeout(120)
    ok(stamps(A) == [["すっご！", True, False]] and not A.is_visible("#stPanel"), "えらぶと、じぶんの画面にすぐ出て、箱は閉じる", stamps(A))
    ok(until(Bp, "() => document.querySelectorAll('.stamp').length === 1", 4000) and stamps(Bp) == [["すっご！", False, True]], "相手の画面にも「あいて」の印つきで出る", stamps(Bp))
    Bp.screenshot(path="/home/claude/work/c/st/real_got.png")
    ok(step(A) == s0 and step(Bp) == s0, "スタンプのやりとりでは、札は進まない", [s0, step(A), step(Bp)])
    ok(until(Bp, "() => document.querySelectorAll('.stamp').length === 0", 4000) and until(A, "() => document.querySelectorAll('.stamp').length === 0", 4000), "2秒ほどで消える")
    A.click("#bStamp"); A.locator("#stPanel .st", has_text="つよ！").click(); A.wait_for_timeout(1200)   # 2秒たっていないので送られない（さっきから約4秒たっていれば送られる）
    Bp.click("#bStamp"); Bp.wait_for_timeout(100); Bp.mouse.click(195, 300); Bp.wait_for_timeout(200)
    ok(not Bp.is_visible("#stPanel") and step(Bp) == s0, "箱の外をタップすると、箱が閉じるだけ（札は進まない）", [step(Bp), s0])
    Bp.click("#bStamp"); Bp.locator("#stPanel .st", has_text="草").click(); Bp.wait_for_timeout(80)
    Bp.click("#bStamp"); Bp.locator("#stPanel .st", has_text="まいった").click(); Bp.wait_for_timeout(300)
    log = [json.loads(m["message"]) for m in get(NT, "/ctl/log?topic=kotodama1-" + code.lower())]
    es = [m for m in log if m.get("t") == "e"]
    mine_b = [m for m in es if m["k"] in (5, 7)]
    ok(len(mine_b) == 1 and mine_b[0]["k"] == 5, "つづけて押しても、2秒に1回だけ送られる（草は送られ、すぐあとの まいった は送られない）", [m["k"] for m in es])
    ok(all(set(m.keys()) == {"p", "t", "n", "k", "x"} and isinstance(m["k"], int) for m in es), "送るのは番号だけ（文字は送らない）", es[:2])
    # 開き直したとき、たまっていた古いスタンプは出ない
    Bp.reload(); Bp.wait_for_timeout(300)
    if Bp.is_visible("#bJoin"): Bp.click("#bJoin")
    until(Bp, "() => document.querySelector('.scr.on').id === 'sBattle'", 9000); Bp.wait_for_timeout(2600)
    ok(scr(Bp) == "sBattle" and stamps(Bp) == [], "開き直しても、前のスタンプがまとめて出たりしない", [scr(Bp), stamps(Bp)])
    # CPU戦では出ない
    C = device(); C.evaluate("() => window.__t.times(99000, 99000, 99000)"); C.click("#bStart"); make3(C); C.click("#bSubmit"); until(C, "() => document.querySelector('.scr.on').id === 'sBattle'")
    ok(scr(C) == "sBattle" and not C.is_visible("#bStamp"), "CPUとの対戦では、スタンプのボタンは出ない")
    ok(not A.errs and not Bp.errs and not C.errs, "エラーなし", [A.errs, Bp.errs, C.errs])
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
