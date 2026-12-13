# v0.71：さがし直して、えらび直した札が、大きい札にも出る（2026-12-13 まさちゃんが見つけた。上の小さい札はサタンなのに、大きい札がミスター・サタンのままだった）
#        ＋ さがして見つけた言葉は、同じスマホでは、次から最初の候補に入っている
# 先に: node ../sim/daiyaku.js 8787 ／ python3 build.py
import json, urllib.request
from playwright.sync_api import sync_playwright
BASE = "http://127.0.0.1:8787"
def ctl(p, o=None): return json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/ctl/" + p, data=json.dumps(o or {}).encode(), method="POST")).read())
def state(): return json.loads(urllib.request.urlopen(BASE + "/ctl/state").read())
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:400]))
ctl("reset"); ctl("prop", {"ANTHROPIC_API_KEY": state()["key"]})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    def device(w, h):
        cx = b.new_context(viewport={"width": w, "height": h}); K = cx.new_page(); K.errs = []
        K.on("pageerror", lambda e: K.errs.append(str(e)))
        K.goto("file:///home/claude/game/test/index.html"); K.wait_for_timeout(1500)
        K.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); }")
        return K
    for (w, h) in ((390, 760), (320, 568)):
        tag = "%d×%d " % (w, h)
        ctl("reset"); ctl("prop", {"ANTHROPIC_API_KEY": state()["key"]})
        K = device(w, h); K.click("#bStart"); K.wait_for_timeout(500)
        S = lambda expr: K.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
        def word(tiles, wd):
            K.evaluate("a => window.__t.hand(a)", list(tiles))
            for ch in wd: K.locator("#hand .tile", has_text=ch).first.click(force=True); K.wait_for_timeout(50)
            K.click("#bSubmit")
        def wait(phase, ms=9000):
            for _ in range(ms // 50):
                if S("S.phase") == phase: return True
                K.wait_for_timeout(50)
            return False
        big = lambda: K.evaluate("() => { const c = document.querySelector('#cardwrap .card'); const w = document.getElementById('cardwrap'); return c && !w.hidden ? c.querySelector('.nm').textContent : null; }")
        pip = lambda i: K.locator("#pips > *").nth(i).inner_text()
        names = lambda a: [o.split("\n")[1] for o in a]
        ais = lambda r: [a for a in state()["ai"] if a["r"] == r]
        # 1体目：さたん → 図鑑の ミスター・サタン がそのまま札に → ちがう言葉だった？ → サタン
        word("さたんあいうえおかき", "さたん"); wait("made")
        ok(S("S.fighters[0].name") == "ミスター・サタン" and big() == "ミスター・サタン" and len(ais("さたん")) == 0, tag + "「さたん」は、図鑑の1つがそのまま札になる（待たない）", [S("S.fighters.map(f => f.name)"), big()])
        K.click("#bDeep"); wait("choose")
        opts = names(K.locator("#opts .opt").all_inner_texts())
        ok(opts == ["ミスター・サタン", "サタン", "左端"] and big() is None, tag + "さがし直すと、えらぶ画面になる：" + "・".join(opts), [opts, big()])
        K.locator("#opts .opt", has_text="悪魔の王様").first.click(); wait("made"); K.wait_for_timeout(200)
        f = S("({name: S.fighters[0].name, hp: S.fighters[0].hp, atk: S.fighters[0].atk, n: S.fighters.length})")
        shown = K.evaluate("() => { const c = document.querySelector('#cardwrap .card'); return {nm: c.querySelector('.nm').textContent, hp: c.querySelector('.st.hp .v').textContent, atk: c.querySelector('.st.at .v').textContent, g: c.querySelector('.top span:last-child').textContent, n: document.querySelectorAll('#cardwrap .card').length}; }")
        ok(f["name"] == "サタン" and f["n"] == 1, tag + "えらんだのは サタン（札は1枚）", f)
        ok(shown["nm"] == "サタン" and shown["n"] == 1 and shown["g"] == "でんせつ", tag + "★ 大きい札も サタン になる（前は ミスター・サタン のままだった）", shown)
        ok(int(shown["hp"]) == f["hp"] and int(shown["atk"]) == f["atk"], tag + "大きい札の数字も、えらんだ札のもの", [shown, f])
        ok("サタン" in pip(0) and "ミスター" not in pip(0), tag + "上の小さい札も サタン", pip(0))
        ok(not K.is_visible("#bDeep"), tag + "えらび直した札には「ちがう言葉だった？」は出ない")
        # 2体目：もう一度 さたん → さがさなくても、最初から候補に入っている（同じスマホ）
        K.click("#bSubmit"); wait("edit"); n_ai = len(ais("さたん"))
        word("さたんあいうえおかき", "さたん"); wait("choose", 3000)
        opts2 = K.locator("#opts .opt").all_inner_texts()
        ok(S("S.phase") == "choose" and names(opts2) == ["ミスター・サタン", "サタン", "左端"], tag + "★ 次に同じ言葉を出すと、さがさなくても3つとも候補にある", opts2)
        ok(len(ais("さたん")) == n_ai == 1, tag + "AIを呼んだのは、はじめの1回だけ", [n_ai, len(ais("さたん"))])
        ok(any("もう出した" in o and o.split("\n")[1] == "サタン" for o in opts2), tag + "出したサタンは「もう出した」になっている", opts2)
        K.locator("#opts .opt", has_text="左のはし").first.click(); wait("made"); K.wait_for_timeout(150)
        ok(S("S.fighters[1].name") == "左端" and big() == "左端", tag + "2体目：左端をえらぶと、大きい札も左端", [S("S.fighters.map(f => f.name)"), big()])
        # 3体目：おうさつ（図鑑にない読み）→ 応札 → ちがう言葉だった？ → 鏖殺
        K.click("#bSubmit"); wait("edit"); K.evaluate("() => window.__t.big(false)")   # ここからは、図鑑にない読みの形（大きな図鑑を切る）
        word("おうさつあいえかきく", "おうさつ"); wait("made")
        ok(big() == "応札", tag + "3体目：応札がそのまま札になる", big())
        K.click("#bDeep"); wait("choose"); K.locator("#opts .opt", has_text="鏖殺").first.click(); wait("made"); K.wait_for_timeout(150)
        ok(S("S.fighters[2].name") == "鏖殺" and big() == "鏖殺" and "鏖殺" in pip(2), tag + "★ 3体目も、えらび直した 鏖殺 が大きい札に出る", [S("S.fighters.map(f => f.name)"), big(), pip(2)])
        ok(K.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth") and not K.errs, tag + "はみ出し・エラーなし", K.errs)
        K.context.close()
    # さがしても無かった時：もとの札にもどる。大きい札も、もとのまま
    ctl("reset"); ctl("prop", {"ANTHROPIC_API_KEY": state()["key"]})
    K = device(390, 760); K.evaluate("() => window.__t.big(false)"); K.click("#bStart"); K.wait_for_timeout(500)
    S = lambda expr: K.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    K.evaluate("a => window.__t.hand(a)", list("あるはかいうえおきく"))
    for ch in "あるはか": K.locator("#hand .tile", has_text=ch).first.click(force=True); K.wait_for_timeout(50)
    for ch in ("ば", "ぱ"): K.locator("#word .pill", has_text=ch).first.click(); K.wait_for_timeout(60)
    K.click("#bSubmit")
    for _ in range(180):
        if S("S.phase") == "made": break
        K.wait_for_timeout(50)
    K.click("#bDeep"); K.wait_for_timeout(200)
    for _ in range(180):
        if S("S.phase") == "made": break
        K.wait_for_timeout(50)
    nm = K.evaluate("() => [...document.querySelectorAll('#cardwrap .card .nm')].map(e => e.textContent)")
    ok(nm == ["アルパカ"] and S("S.fighters.map(f => f.name)") == ["アルパカ"], "ほかの意味が無い時は、もとの札（アルパカ）にもどる。大きい札も1枚だけ", nm)
    b.close()
print("合計: ○ %d ／ × %d" % (n[0], n[1]))
