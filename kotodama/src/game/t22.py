# v0.52：ゲームマスターの博士（2026-12-12 まさちゃんの案）
#   図鑑にない言葉を調べる場面のひとことを、博士のセリフにする。「AI」「判定」という仕組みの言葉と、「1分ほど」のような数字を、遊んでいる画面に出さない。
# 先に: node ../sim/daiyaku.js 8787 ／ node ../sim/toorimichi.js 8788 ／ python3 build.py
import json, re, time, urllib.request
from playwright.sync_api import sync_playwright
UK, NT = "http://127.0.0.1:8787", "http://127.0.0.1:8788"
PAGE = "file:///home/claude/game/test/index.html"
def post(base, p, o=None): return urllib.request.urlopen(urllib.request.Request(base + p, data=json.dumps(o or {}).encode(), method="POST")).read()
def state(): return json.loads(urllib.request.urlopen(UK + "/ctl/state").read())
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:500]))
post(UK, "/ctl/reset"); post(NT, "/ctl/reset"); post(UK, "/ctl/prop", {"ANTHROPIC_API_KEY": state()["key"]})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    def device(w=390, h=760, reduce=False):
        cx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce" if reduce else "no-preference"); pg = cx.new_page(); pg.errs = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
        pg.goto(PAGE); pg.wait_for_timeout(900); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }"); return pg
    def until(pg, js, ms=9000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if pg.evaluate(js): return True
            except Exception: pass
            pg.wait_for_timeout(50)
        return False
    def put(pg, tiles, w, pills=()):
        pg.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in w: pg.locator("#hand .tile", has_text=ch).first.click(force=True); pg.wait_for_timeout(30)
        for ch in pills: pg.locator("#word .pill", has_text=ch).first.click(); pg.wait_for_timeout(50)
    msg = lambda pg: pg.inner_text("#msg")

    # --- 1. セリフの中身（全部）：仕組みの言葉・数字がない。短い ---
    K = device()
    G = K.evaluate("() => window.__kotodama.GM")
    lines = [(k, x) for k, a in G.items() for x in a]
    bad = [(k, x) for k, x in lines if re.search(r"AI|ＡＩ|判定|[0-9０-９]|分ほど|秒", x) or not x or len(x.replace("%", "ああ")) > 24]
    ok(len(lines) >= 22 and not bad, "博士のセリフ %d個：「AI」「判定」・数字（1分ほど など）がなく、2文字の言葉なら24文字まで" % len(lines), bad)
    ok(all(len(G[k]) >= 2 for k in ("look", "none", "deep", "more", "deepNone", "moreNone", "found")), "調べる場面には、2つ以上のセリフがある", {k: len(v) for k, v in G.items()})
    seq = K.evaluate("() => { window.__t.gm(-1); const o = []; for (let i = 0; i < 12; i++) o.push(window.__kotodama.gm('look', 'ねこ')); return o; }")
    ok(all(seq[i] != seq[i + 1] for i in range(11)) and len(set(seq)) >= 3, "同じセリフが2回続かない（毎回ちがうものが出る）", seq)
    # タイトル
    st = K.inner_text("#aiStat"); how = K.locator("#tHow li").all_inner_texts()
    ok(st == "図鑑にない言葉は、博士が調べてくれる" and how == ["3体作って、1体ずつ勝負。多く勝ったほうの勝ち", "1体60秒まで。余った時間は次の1体へ", "札の強さとひとことは、AIの博士が決める"], "タイトル：「博士が調べてくれる」。説明は「AIの博士が決める」（ここだけAIと書く）と、時間のくりこし", [st, how])

    # --- 2. 画面の流れ：調べはじめ → 見つからない → もっとよく調べてもらう → それでも無い ---
    K.evaluate("() => window.__t.gm(0)"); K.click("#bStart"); K.wait_for_timeout(300)
    seen = []
    post(UK, "/ctl/set", {"delay": 1800})
    put(K, "ぬぬあいうえおかきく", "ぬぬ"); K.click("#bSubmit"); K.wait_for_timeout(700)
    m1 = msg(K); seen.append(m1)
    g1 = K.evaluate("() => { const g = document.querySelector('#msg .gm'), im = g && g.querySelector('img'); if (!im) return null; const r = g.getBoundingClientRect(), cs = getComputedStyle(g); return {think: g.classList.contains('think'), w: Math.round(r.width), h: Math.round(r.height), nat: im.naturalWidth, alt: im.alt, anim: cs.animationName, spin: document.querySelectorAll('#msg .spin').length, data: im.src.startsWith('data:image/png;base64,')}; }")
    ok(m1 == "ほうほう、「ぬぬ」とな。どれどれ…" and K.inner_text("#bSubmit") == "しらべ中…", "調べはじめ：" + m1 + "（ボタンは「しらべ中…」）", [m1, K.inner_text("#bSubmit")])
    ok(g1 and g1["think"] and g1["nat"] == 132 and g1["alt"] == "博士" and g1["anim"] == "gmthink" and g1["spin"] == 0 and g1["data"] and 38 <= g1["w"] <= 50 and 38 <= g1["h"] <= 50, "博士の顔の札が出て、首をかしげる（くるくるの印は出ない。絵はページの中に入っている）", g1)
    until(K, "() => window.__t.S().phase === 'edit'"); post(UK, "/ctl/set", {"delay": 0}); K.wait_for_timeout(150)
    m2 = msg(K); seen.append(m2)
    g2 = K.evaluate("() => { const g = document.querySelector('#msg .gm'); return g ? [g.classList.contains('think'), document.getElementById('msg').classList.contains('bad')] : null; }")
    ok(m2 == "むむ、「ぬぬ」は聞いたことがないのう" and g2 == [False, True] and K.inner_text("#bDeep") == "もっとよく調べてもらう", "見つからない：" + m2 + "（赤い字。首はかしげない。ボタンは「もっとよく調べてもらう」）", [m2, g2])
    post(UK, "/ctl/set", {"delay": 1800}); K.click("#bDeep"); K.wait_for_timeout(700)
    m3 = msg(K); seen.append(m3)
    ok(m3 == "古い本を調べてくる。しばし待っておれ" and K.locator("#msg .gm.think").count() == 1, "よく調べている間：" + m3, m3)
    until(K, "() => window.__t.S().phase === 'edit'"); post(UK, "/ctl/set", {"delay": 0}); K.wait_for_timeout(150)
    m4 = msg(K); seen.append(m4)
    ok(m4 == "すまんのう、「ぬぬ」は見つからんかった" and not K.locator("#bDeep").is_visible(), "それでも無い：" + m4, m4)
    # 文字を置くと、セリフは消える（今までの知らせと同じ）
    K.locator("#hand .tile", has_text="あ").first.click(force=True); K.wait_for_timeout(100)
    ok(K.locator("#msg .gm").count() == 0 and "見つからんかった" not in msg(K), "文字を置くと、博士のセリフは消える（今までの知らせと同じ）", msg(K))
    K.click("#bClear"); K.wait_for_timeout(100)
    # 候補がふえた（かみ：ほかの意味をさがす）
    put(K, "かみあいうえおきくけ", "かみ"); K.click("#bSubmit"); until(K, "() => window.__t.S().phase === 'choose'")
    m5 = msg(K)
    ok(m5 == "えらぶまで、強さは見えない" and K.locator("#msg .gm").count() == 0, "えらぶ画面の知らせは、今までどおり（博士ではない）：" + m5, m5)
    post(UK, "/ctl/set", {"delay": 1500}); K.click("#bDeep"); K.wait_for_timeout(600); m6 = msg(K); seen.append(m6)
    until(K, "() => window.__t.S().phase === 'choose'"); post(UK, "/ctl/set", {"delay": 0}); K.wait_for_timeout(150); m7 = msg(K); seen.append(m7)
    ok(m6 == "ほかの意味じゃな。書庫を見てくるぞ" and re.fullmatch(r"あったあった！ \d+つ見つけたぞ", m7) is not None, "ほかの意味をさがす：" + m6 + " → " + m7, [m6, m7])
    ok(not any(re.search(r"AI|判定|分ほど", x) for x in seen), "ここまでに出た知らせに、「AI」「判定」「◯分ほど」は1つもない", seen)
    ok(not K.errs, "エラーなし（1・2）", K.errs)
    K.context.close()

    # --- 3. 長い言葉でも、はみ出さない・重ならない（せまい画面も） ---
    for k, (w, h) in enumerate(((320, 568), (360, 640), (390, 760), (430, 932))):
        word10 = ["あいうえおかきくけこ", "いあうえおかきくけこ", "うあいえおかきくけこ", "えあいうおかきくけこ"][k]   # 画面ごとに、まだだれも聞いていない読みにする（代役のAIを待つ間を見るため）
        D = device(w, h); D.evaluate("() => window.__t.gm(0)"); D.click("#bStart"); D.wait_for_timeout(250)
        post(UK, "/ctl/set", {"delay": 1500})
        put(D, "あいうえおかきくけこ", word10); D.click("#bSubmit"); D.wait_for_timeout(600)
        r1 = D.evaluate("""() => { const R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }; const hit = (a, b) => a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1;
          const m = document.getElementById('msg'), a = R(m), out = [];
          if (a[0] < -1 || a[2] > innerWidth + 1) out.push('横にはみ出し');
          if (m.scrollWidth > m.clientWidth + 1) out.push('中身が横にあふれている');
          ['#hand', '#word', '#acts'].forEach(q => { const e = document.querySelector(q); if (e && e.offsetParent !== null && hit(a, R(e))) out.push(q + ' と重なる'); });
          const g = m.querySelector('.gm'); if (!g) out.push('顔がない'); else { const r = R(g); if (r[0] < 0 || r[2] > innerWidth) out.push('顔がはみ出し'); }
          return [m.textContent, out, !!m.querySelector('.gm.think')]; }""")
        until(D, "() => window.__t.S().phase === 'edit'"); post(UK, "/ctl/set", {"delay": 0}); D.wait_for_timeout(150)
        r2 = D.evaluate("""() => { const R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }; const hit = (a, b) => a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1;
          const m = document.getElementById('msg'), a = R(m), out = [];
          if (a[0] < -1 || a[2] > innerWidth + 1) out.push('横にはみ出し'); if (m.scrollWidth > m.clientWidth + 1) out.push('中身が横にあふれている');
          ['#hand', '#word', '#acts', '#bDeep'].forEach(q => { const e = document.querySelector(q); if (e && e.offsetParent !== null && hit(a, R(e))) out.push(q + ' と重なる'); });
          return [m.textContent, out]; }""")
        ok(r1[1] == [] and r2[1] == [] and r1[2] and r1[0] == "ほうほう、「" + word10 + "」とな。どれどれ…" and "聞いたことがない" in r2[0] and not D.errs, "%d×%d：10文字の言葉のセリフでも、はみ出さず、重ならない" % (w, h), [r1, r2, D.errs])
        D.context.close()

    # --- 4. 動きをへらす設定：首はかしげない ---
    R = device(reduce=True); R.evaluate("() => window.__t.gm(0)"); R.click("#bStart"); R.wait_for_timeout(250)
    post(UK, "/ctl/set", {"delay": 1200}); put(R, "ねぬあいうえおかきく", "ねぬ"); R.click("#bSubmit"); R.wait_for_timeout(500)
    an = R.evaluate("() => { const g = document.querySelector('#msg .gm.think'); return g ? getComputedStyle(g).animationName : null; }")
    post(UK, "/ctl/set", {"delay": 0})
    ok(an == "none" and R.inner_text("#msg") == "ほうほう、「ねぬ」とな。どれどれ…" and not R.errs, "動きをへらす設定の端末では、博士は動かない（顔とセリフは出る）", [an, R.inner_text("#msg"), R.errs])
    R.context.close()
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
