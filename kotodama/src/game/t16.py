# v0.37：文字数ボーナスの新しい決まり／10文字まで／同じ名前は同じ札／版がちがう相手とは始めない
# 先に: node ../sim/daiyaku.js 8787 ／ node ../sim/toorimichi.js 8788 ／ python3 build.py
import json, time, urllib.request
from playwright.sync_api import sync_playwright
UK, NT = "http://127.0.0.1:8787", "http://127.0.0.1:8788"
PAGE = "file:///home/claude/game/test/index.html"
def post(base, p, o=None, raw=None): return urllib.request.urlopen(urllib.request.Request(base + p, data=(raw if raw is not None else json.dumps(o or {})).encode(), method="POST")).read()
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:400]))
post(UK, "/ctl/reset"); post(NT, "/ctl/reset")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    def device(url=PAGE):
        cx = b.new_context(viewport={"width": 390, "height": 760}); pg = cx.new_page(); pg.errs = []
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
    K = device()
    got = K.evaluate("() => ['あい','あいう','あいうえ','あいうえお','あいうえおか','あいうえおかき','あいうえおかきく','あいうえおかきくけ','あいうえおかきくけこ'].map(r => window.__kotodama.mk({name:'x',emoji:'⭐',g:'x',note:'',hp:100,atk:100}, r).hp)")
    ok(got == [100, 110, 120, 130, 140, 150, 160, 170, 200], "ボーナス：2文字なし、3文字+10%から1文字ごとに+10%、10文字だけ+100%", got)
    t1 = K.evaluate("() => window.__kotodama.tidy([{name:'虎杖悠仁',hp:100,atk:100,g:'c',emoji:'👊',note:'x'}, {name:'人気',hp:100,atk:100,g:'k',emoji:'🌟',note:'x'}, {name:'永遠',hp:5,atk:5,g:'k',emoji:'⭐',note:'x'}, {name:'図鑑にない言葉',hp:100,atk:100,g:'k',emoji:'🌟',note:'x'}], 'てすと').map(e => [e.name, e.hp, e.atk, e.note])")
    ok(t1 == [["虎杖悠仁", 380, 400, "呪術高専の一年"], ["人気", 200, 150, "もの"], ["永遠", 650, 100, "おわりがない"], ["図鑑にない言葉", 100, 100, "x"]], "AIの答えでも、図鑑にある表記なら図鑑の札になる（キャラもふつうの言葉も。v0.47）。図鑑にない言葉は、そのまま", t1)
    z = K.evaluate("() => { const seen = {}, bad = []; const all = []; window.__kotodama.EMB.forEach(l => l.forEach(e => all.push(e))); window.__kotodama.BIG.forEach(l => l.forEach(e => all.push(e))); all.forEach(e => { const k = [e.emoji, e.g, e.hp, e.atk, e.note].join('|'); if (seen[e.name] == null) seen[e.name] = k; else if (seen[e.name] !== k) bad.push(e.r + '=' + e.name); }); return [all.length, bad]; }")
    ok(z[0] > 7000 and z[1] == [], "図鑑の中で、同じ表記の札はどの読みでも中身が同じ（%d行を見た）" % z[0], z[1][:10])
    a2 = K.evaluate("() => ['さだめ', 'うんめい', 'とわ', 'えいえん'].map(r => window.__kotodama.knownOf(r).filter(e => e.name === '運命' || e.name === '永遠').map(e => { const f = window.__kotodama.mk(e, r); return [e.name, e.hp, e.atk, f.hp, f.atk]; })[0])")
    ok(a2 == [["運命", 500, 400, 550, 440], ["運命", 500, 400, 600, 480], ["永遠", 650, 100, 650, 100], ["永遠", 650, 100, 780, 120]], "「さだめ」でも「うんめい」でも運命は同じ札（もとは 500/400）。ちがうのは文字数の％だけ（3文字+10%、4文字+20%）。永遠も同じ", a2)
    K.evaluate("() => window.__t.times(99000, 99000, 99000)"); K.click("#bStart"); K.wait_for_timeout(400)
    S = lambda expr: K.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    def word(tiles, w, pills=()):
        K.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in w: K.locator("#hand .tile", has_text=ch).first.click(force=True); K.wait_for_timeout(40)
        for ch in pills: K.locator("#word .pill", has_text=ch).first.click(); K.wait_for_timeout(50)
        K.click("#bSubmit")
    word("いたとりゆうしあえお", "いたとり", pills=("ど",)); until(K, "() => window.__t.S().phase === 'choose'")
    K.locator("#opts .opt", has_text="虎杖悠仁").first.click(); until(K, "() => window.__t.S().phase === 'made'")
    ok(S("S.fighters[0].name") == "虎杖悠仁" and S("S.fighters[0].bonus") == 20, "「いたどり」→ 虎杖悠仁（4文字 +20%）", [S("S.fighters[0].name"), S("S.fighters[0].bonus")])
    K.click("#bSubmit"); until(K, "() => window.__t.S().phase === 'edit'")
    word("いたとりゆうしあえお", "いたとりゆうし", pills=("ど", "じ")); K.wait_for_timeout(500)
    ok(S("S.phase") == "edit" and S("S.fighters.length") == 1 and "「虎杖悠仁」はもう出した" in K.inner_text("#msg"), "同じ試合で「いたどりゆうじ」と出しても、同じ札なので作れない：" + K.inner_text("#msg"))
    K.click("#bClear"); K.wait_for_timeout(100)
    word("こしようさとるあいえ", "こしようさとる", pills=("ご", "じ", "ょ")); until(K, "() => window.__t.S().phase === 'made'")
    f = S("[S.fighters[1].name, S.fighters[1].hp, S.fighters[1].atk, S.fighters[1].bonus]")
    ok(f == ["五条悟", 720, 705, 50], "「ごじょうさとる」→ 五条悟。もとは 480/470 のまま、7文字 +50% で 720/705", f)
    ok("7文字 +50%" in K.inner_text("#stage"), "札に「7文字 +50%」と出る")
    K.click("#bSubmit"); until(K, "() => window.__t.S().phase === 'edit'")
    K.evaluate("a => window.__t.hand(a)", list("あいうえおかきくけこ"))
    for ch in "あいうえおかきくけこ": K.locator("#hand .tile", has_text=ch).first.click(force=True); K.wait_for_timeout(30)
    ok(S("S.word.length") == 10, "10文字ぜんぶ、置き場にならべられる", S("S.word.length"))
    # 版がちがう相手（決まりの番号を送ってこない、前の版）とは始めない
    A = device(); A.click("#bFriend"); until(A, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
    code = A.inner_text("#rUrl").strip().split("?r=")[-1]
    post(NT, "/kotodama1-" + code.lower(), raw=json.dumps({"p": "oldoldoldold", "t": "hi"}))
    ok(until(A, "() => document.getElementById('rLead').textContent.includes('版がちがう')", 6000) and A.evaluate("() => document.querySelector('.scr.on').id") == "sRoom", "前の版の相手が入ってきたら、始めずに「版がちがうみたい。開き直して」と出す：" + A.inner_text("#rLead"))
    A2 = device(); A2.click("#bFriend"); until(A2, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
    code2 = A2.inner_text("#rUrl").strip().split("?r=")[-1]
    post(NT, "/kotodama1-" + code2.lower(), raw=json.dumps({"p": "newnewnewnew", "t": "hi", "v": 7}))   # 決まりの番号（v0.65 で 7：合計950の上限をなくした）。前からの番号：v0.47 で 3（同じ表記の札をそろえた）、v0.51 で 4（時間のくりこし）、v0.60 で 5（ポケット あり／なし）、v0.62 で 6（3体目もポケットの出し入れができる）
    ok(until(A2, "() => document.querySelector('.scr.on').id === 'sBuild'", 6000), "同じ版の相手なら、そのまま始まる")
    A3 = device(); A3.click("#bFriend"); until(A3, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
    code3 = A3.inner_text("#rUrl").strip().split("?r=")[-1]
    post(NT, "/kotodama1-" + code3.lower(), raw=json.dumps({"p": "oldoldoldol2", "t": "hi", "v": 5}))
    ok(until(A3, "() => document.getElementById('rLead').textContent.includes('版がちがう')", 6000), "ひとつ前の決まり（番号5）の相手とも、始めない")
    ok(not K.errs and not A.errs and not A2.errs, "エラーなし", [K.errs, A.errs, A2.errs])
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
