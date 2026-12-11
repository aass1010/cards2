# 「ちがう言葉だった？」：候補が1つでそのまま札になったとき、賢いAIでさがし直せる（v0.32）
# 先に: node ../sim/daiyaku.js 8787 ／ python3 build.py
import json, urllib.request
from playwright.sync_api import sync_playwright
BASE = "http://127.0.0.1:8787"
def ctl(p, o=None): return json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/ctl/" + p, data=json.dumps(o or {}).encode(), method="POST")).read())
def state(): return json.loads(urllib.request.urlopen(BASE + "/ctl/state").read())
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)))
ctl("reset"); ctl("prop", {"ANTHROPIC_API_KEY": state()["key"]})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    cx = b.new_context(viewport={"width": 390, "height": 740}); K = cx.new_page(); errs = []
    K.on("pageerror", lambda e: errs.append(str(e)))
    K.goto("file:///home/claude/game/test/index.html"); K.wait_for_timeout(1500); K.evaluate("() => window.__t.gm(0)")   # 博士のセリフは、いつも1つめ（v0.52）
    K.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }")
    K.click("#bStart"); K.wait_for_timeout(500)
    S = lambda expr: K.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    def word(tiles, w, pills=()):
        K.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in w: K.locator("#hand .tile", has_text=ch).first.click(force=True); K.wait_for_timeout(50)
        for ch in pills: K.locator("#word .pill", has_text=ch).first.click(); K.wait_for_timeout(60)
        K.click("#bSubmit")
    def wait(phase, ms=9000):
        for _ in range(ms // 50):
            if S("S.phase") == phase: return True
            K.wait_for_timeout(50)
        return False
    # 1体目：おうさつ → 応札（候補が1つ）→ ちがう言葉だった？ → 鏖殺をえらぶ
    word("おうさつあいえかきく", "おうさつ"); wait("made")
    ok(S("S.fighters.length === 1 && S.fighters[0].name") == "応札", "「おうさつ」は、速いAIが応札だけ出して、そのまま札になる（本物で起きたのと同じ形）", S("S.fighters.map(f => f.name)"))
    ok(K.is_visible("#bDeep") and K.inner_text("#bDeep") == "ちがう言葉だった？", "札ができた画面に「ちがう言葉だった？」が出る", K.inner_text("#bDeep"))
    left0 = S("S.solo && S.solo.left")
    ctl("set", {"delay": 1200})   # 代役のAIを少しおそくして、さがしている間のようすを見る
    K.click("#bDeep"); K.wait_for_timeout(150)
    ok(S("S.phase") == "judging" and S("S.fighters.length") == 0 and K.inner_text("#msg") == "ほかの意味じゃな。書庫を見てくるぞ", "押すと、札を取り消して、博士がほかの意味をさがす（その間、時計は止まる：のこり %s秒）" % round((S("S.left") or 0) / 1000))
    wait("choose"); ctl("set", {"delay": 0})
    opts = K.locator("#opts .opt").all_inner_texts()
    ok(S("S.phase") == "choose" and len(opts) == 2 and any("鏖殺" in o for o in opts) and any("応札" in o for o in opts), "候補が2つになって、えらび直せる：" + " ／ ".join(o.split("\n")[0] for o in opts), opts)
    ok(not K.is_visible("#bClear") and not K.is_visible("#bDeep") and "えらび直すがよい" in K.inner_text("#msg"), "さがし直したあとは「言葉を作り直す」は出ない（強さを見てからの、やり直しにならないように）")
    st = state(); ais = [a for a in st["ai"] if a["r"] == "おうさつ"]
    ok(len(ais) == 2 and ais[1]["deep"] is True, "AIを呼んだのは2回（ふつう1回＋くわしく1回）", [(a["model"], a["deep"]) for a in ais])
    K.locator("#opts .opt", has_text="鏖殺").first.click(); wait("made")
    ok(S("S.fighters.length === 1 && S.fighters[0].name") == "鏖殺" and S("S.fighters[0].atk") >= 520, "鏖殺をえらぶと、鏖殺の札になる：攻撃 %s" % S("S.fighters[0].atk"))
    ok(not K.is_visible("#bDeep"), "えらんで作った札には「ちがう言葉だった？」は出ない")
    # 2体目：あるぱか → アルパカ（候補が1つ）→ さがしても無い → もとの札にもどる
    K.click("#bSubmit"); wait("edit")
    word("あるはかいうえおきく", "あるはか", pills=("ば", "ぱ")); wait("made")
    ok(S("S.fighters.length === 2 && S.fighters[1].name") == "アルパカ" and K.is_visible("#bDeep"), "2体目「あるぱか」も、候補が1つなので「ちがう言葉だった？」が出る")
    K.click("#bDeep"); K.wait_for_timeout(150); wait("made")
    ok(S("S.fighters.length === 2 && S.fighters[1].name") == "アルパカ" and K.inner_text("#msg") == "ほかの意味は、見つからんかった" and not K.is_visible("#bDeep"), "ほかの意味が無ければ、もとの札にもどる（もう一度は押せない）", [S("S.fighters.map(f => f.name)"), K.inner_text("#msg")])
    ok(K.inner_text("#bSubmit").startswith("3体目を作る"), "そのまま3体目へ進める：" + K.inner_text("#bSubmit"))
    # 3体目：かみ（手書きの図鑑に3つ）→ えらぶ画面から作る → 「ちがう言葉だった？」は出ない
    K.click("#bSubmit"); wait("edit")
    word("かみあいうえおきくけ", "かみ"); wait("choose")
    K.locator("#opts .opt").first.click(); wait("made")
    ok(S("S.fighters.length") == 3 and not K.is_visible("#bDeep"), "はじめからえらんで作った札には出ない")
    ok(not errs, "エラーなし", errs)
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
