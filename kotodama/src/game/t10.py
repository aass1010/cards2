# 合格テストA（ページ側）：受付係の代役（sim/daiyaku.js）につないで、2台ぶんの端末で確かめる。
# 先に: node ../sim/daiyaku.js 8787 ／ python3 build.py
import glob, os, json, sys, time, urllib.request
from playwright.sync_api import sync_playwright
from PIL import Image
BASE = "http://127.0.0.1:8787"
STRESS = ".v,.n,.pt,.s,.rr b,.dmgf,.big,.rt,.logo,.th,.wn{letter-spacing:.24em}"
CHECK = open("t3.py", encoding="utf-8").read().split('CHECK = """')[1].split('"""')[0].replace("if (e.classList.contains('pn')) return;", "if (e.classList.contains('pn') || e.classList.contains('dmgf') || e.closest('.tres')) return;").replace("'.card,.mini,.pip,.pocket,.opt,.btn,.rr div'", "'.card,.mini,.pip,.side,.opt,.btn,.rr div'")
SCROLL = "() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth, document.getElementById('app').scrollHeight - document.getElementById('app').clientHeight]"
def ctl(p, o=None):
    return json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/ctl/" + p, data=json.dumps(o or {}).encode(), method="POST")).read())
def state(): return json.loads(urllib.request.urlopen(BASE + "/ctl/state").read())
res = {"ok": 0, "ng": 0}
def ok(c, label, extra=None):
    res["ok" if c else "ng"] += 1
    print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:400]))
for f in glob.glob("shots/a_*.png"): os.remove(f)
shot_n = [0]
ctl("reset"); KEY = state()["key"]; ctl("prop", {"ANTHROPIC_API_KEY": KEY})
seen = []   # ページが外とやりとりした中身（鍵が出ていないかを見る）

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--disable-sync", "--disable-component-update", "--no-first-run", "--autoplay-policy=no-user-gesture-required"])
    def device(W=390, H=740, block=False):
        cx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=2)
        pg = cx.new_page(); pg.errs = []; pg.W, pg.H = W, H; pg.calls = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        def route(r):
            u = r.request.url
            if u.startswith("http://127.0.0.1:8787") and not block: r.continue_()
            elif u.startswith("http"): r.abort()
            else: r.continue_()
        pg.route("**/*", route)
        def on_req(q):
            if "/exec" in q.url: pg.calls.append(q.post_data or ""); seen.append("REQ " + q.url + " " + (q.post_data or "") + " " + json.dumps(q.headers))
        def on_res(r):
            if "127.0.0.1" in r.url:
                try: seen.append("RES " + r.url + " " + r.text())
                except Exception: pass
        pg.on("request", on_req); pg.on("response", on_res)
        pg.goto("file:///home/claude/game/test/index.html"); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); window.__t.gm(0); }");   # gm(0)：博士のセリフは、いつも1つめ（v0.52）   # 前からある検査は、大きな図鑑なし・時計ゆるめで（受付係とのやりとりや見た目を見るため） pg.add_style_tag(content=STRESS); pg.wait_for_timeout(500)
        return pg
    def snap(pg, label):
        shot_n[0] += 1; pg.screenshot(path=f"shots/a_{shot_n[0]:02d}.png")
        bad = pg.evaluate(CHECK); sc = pg.evaluate(SCROLL)
        ok(not bad and max(sc) <= 0, f"はみ出し・スクロールなし（{pg.W}×{pg.H}）：{label}", [bad, sc])
    def make(pg, tiles, word, pills=(), tail=False):
        pg.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in word: pg.locator("#hand .tile", has_text=ch).first.click(force=True)
        for ch in pills: (pg.locator("#word .pill", has_text=ch).last if tail else pg.locator("#word .pill", has_text=ch).first).click()
        pg.click("#bSubmit")
    def wait_phase(pg, phases, ms=20000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            ph = pg.evaluate("() => window.__t.S().phase")
            if ph in phases: return ph
            pg.wait_for_timeout(50)
        return pg.evaluate("() => window.__t.S().phase")
    opts = lambda pg: pg.locator("#opts .on").all_inner_texts()
    msg = lambda pg: pg.inner_text("#msg")
    last = lambda pg: pg.evaluate("() => { var f = window.__t.S().fighters; f = f[f.length - 1]; return f ? [f.name, f.hp, f.atk, f.note, f.emoji, f.star] : null; }")
    nxt = lambda pg: (pg.click("#bSubmit"), pg.wait_for_timeout(250))

    print("A. 1台目：図鑑にない言葉を出す")
    A = device()
    A.wait_for_function("() => document.getElementById('aiStat').textContent.indexOf('呼んでいる') < 0", timeout=8000)
    ok(A.inner_text("#aiStat") == "図鑑にない言葉は、博士が調べてくれる", "タイトルに「図鑑にない言葉は、博士が調べてくれる」と出る", A.inner_text("#aiStat"))
    ok("v0.53" in A.inner_text(".ver"), "版の表示が v0.53"); snap(A, "タイトル")
    A.click("#bStart"); A.wait_for_timeout(300)
    make(A, "たいしんかみくまとり", "たいしん", pills="じ"); ph = wait_phase(A, ["choose", "made", "edit"])
    ok(ph == "choose" and opts(A) == ["対人", "退陣", "タイ人", "大人"], "たいじん → 対人・退陣・タイ人・大人から選ぶ（大人物は出ない）", [ph, opts(A)])
    ok(not A.locator("#opts").inner_text().count("90") and msg(A) == "えらぶまで、強さは見えない", "選ぶまで数値は見えない"); snap(A, "たいじんの候補")
    A.locator("#opts .opt", has_text="タイ人").click(); A.wait_for_timeout(350)
    fa1 = last(A); ok(fa1[:3] == ["タイ人", 110, 70], "タイ人は HP90・攻撃60 に4文字ボーナス（+20%）→ 110/70", fa1); snap(A, "タイ人の札"); nxt(A)
    make(A, "かみくまとりさるいぬ", "かみ"); ph = wait_phase(A, ["choose", "made", "edit"])
    ok(ph == "choose" and opts(A) == ["神", "紙", "髪", "上"], "かみ → 神・紙・髪（手書きの図鑑）＋ 上（AIが足した）", opts(A)); snap(A, "かみの候補4つ")
    ok(A.locator("#bDeep").is_visible() and A.inner_text("#bDeep") == "ほかの意味をさがす", "「ほかの意味をさがす」が出ている")
    ctl("set", {"delay": 1200}); A.click("#bDeep"); A.wait_for_timeout(400); ok(msg(A) == "ほかの意味じゃな。書庫を見てくるぞ" and A.locator("#msg .gm.think img").count() == 1 and "AI" not in msg(A) and "分" not in msg(A), "調べている間：博士のセリフ（「AI」も、時間の数字も出さない）：" + msg(A)); snap(A, "くわしく調べている間")
    ph = wait_phase(A, ["choose"]); A.wait_for_timeout(200); ctl("set", {"delay": 0})
    ok(len(opts(A)) == 8 and opts(A)[:4] == ["神", "紙", "髪", "上"] and msg(A) == "あったあった！ 4つ見つけたぞ" and not A.locator("#bDeep").is_visible(), "候補が8つになり、「ほかの意味をさがす」は消える", [opts(A), msg(A)]); snap(A, "かみの候補8つ")
    A.locator("#opts .opt", has_text="紙").first.click(); A.wait_for_timeout(350); fa2 = last(A); nxt(A)
    make(A, "ぬぬうちゆうくまとり", "ぬぬ"); ph = wait_phase(A, ["edit", "made", "choose"]); A.wait_for_timeout(150)
    ok(ph == "edit" and msg(A) == "むむ、「ぬぬ」は聞いたことがないのう" and "bad" in A.get_attribute("#msg", "class") and A.locator("#msg .gm img").count() == 1, "ぬぬ → 出せない（博士のセリフ。赤い字）", msg(A)); snap(A, "ぬぬは出せない")
    ok(A.locator("#bDeep").is_visible() and A.inner_text("#bDeep") == "もっとよく調べてもらう", "「もっとよく調べてもらう」が出ている")
    A.click("#bDeep"); ph = wait_phase(A, ["edit", "made", "choose"]); A.wait_for_timeout(150)
    ok(ph == "edit" and msg(A) == "すまんのう、「ぬぬ」は見つからんかった" and not A.locator("#bDeep").is_visible(), "くわしく調べても出せない。同じ読みを2度は調べない", msg(A))
    make(A, "おおたにあるはかくま", "おおたに"); ph = wait_phase(A, ["edit", "made", "choose"]); A.wait_for_timeout(150)
    ok(ph == "edit" and msg(A) == "むむ、「おおたに」は聞いたことがないのう" and "bad" in A.get_attribute("#msg", "class"), "いま生きている実在の人物（AIが返してきても）→ 出せない", msg(A))
    A.click("#bClear"); make(A, "おおたにあるはかくま", "あるはか", pills="ばぱ"); ph = wait_phase(A, ["made", "edit", "choose"]); A.wait_for_timeout(350)
    fa3 = last(A); ok(ph == "made" and fa3[:3] == ["アルパカ", 130, 50] and fa3[4] == "🦙", "あるぱか → 候補が1つなので、そのまま決まる（110/40 に +20% → 130/50）", fa3); snap(A, "アルパカの札")
    nA = len(state()["ai"])

    print("B. 2台目：同じ言葉を出す")
    B = device()
    B.click("#bStart"); B.wait_for_timeout(300)
    make(B, "たいしんかみくまとり", "たいしん", pills="じ"); wait_phase(B, ["choose", "made", "edit"])
    ok(opts(B) == ["対人", "退陣", "タイ人", "大人"], "たいじん → 1台目と同じ候補", opts(B))
    B.locator("#opts .opt", has_text="タイ人").click(); B.wait_for_timeout(350); fb1 = last(B); nxt(B)
    make(B, "かみくまとりさるいぬ", "かみ"); wait_phase(B, ["choose", "made", "edit"]); B.wait_for_timeout(150)
    ok(len(opts(B)) == 8 and not B.locator("#bDeep").is_visible(), "かみ → はじめから8つ（1台目が調べたぶんも出る）", opts(B))
    B.locator("#opts .opt", has_text="紙").first.click(); B.wait_for_timeout(350); fb2 = last(B); nxt(B)
    make(B, "おおたにあるはかくま", "あるはか", pills="ばぱ"); wait_phase(B, ["made", "edit", "choose"]); B.wait_for_timeout(350); fb3 = last(B)
    ok([fa1, fa2, fa3] == [fb1, fb2, fb3], "2台の札は、表記・数値・ひとこと・絵文字までまったく同じ", [fa1, fb1, fa3, fb3])
    ok(len(state()["ai"]) == nA, "2台目のために、AIは1回も呼んでいない（" + str(nA) + "回のまま）")

    print("C. 1台目を開き直す（端末が覚えている言葉は、聞きに行かない）")
    A.reload(); A.add_style_tag(content=STRESS); A.wait_for_timeout(500); A.calls.clear()
    A.click("#bStart"); A.wait_for_timeout(300)
    t0 = time.time(); make(A, "かみくまとりさるいぬ", "かみ"); wait_phase(A, ["choose"]); dt = time.time() - t0
    ok(len(opts(A)) == 8 and not [c for c in A.calls if '"look"' in c], "かみ → すぐ8つ出る。受付係に聞きに行っていない", [opts(A), A.calls])
    A.locator("#opts .opt", has_text="神").first.click(); A.wait_for_timeout(300)
    ok(last(A)[:3] == ["神", 480, 470], "手書きの図鑑の「神 480/470」は、そのまま", last(A))

    print("D. 受付係の返事が遅いとき・届かないとき")
    ctl("set", {"lag": 2500, "delay": 2500}); Dv = device(375, 600)
    Dv.click("#bStart"); Dv.wait_for_timeout(300)
    t0 = time.time(); make(Dv, "いちこかみくまとりさ", "いちこ", pills="ご"); Dv.wait_for_timeout(1500)
    ok(Dv.evaluate("() => window.__t.S().phase") == "judging" and msg(Dv) == "ほうほう、「いちご」とな。どれどれ…" and Dv.inner_text("#bSubmit") == "しらべ中…" and Dv.locator("#msg .gm.think img").count() == 1 and Dv.locator("#msg .spin").count() == 0, "待っている間：博士が首をかしげて「ほうほう、「いちご」とな。どれどれ…」、ボタンは「しらべ中…」", [msg(Dv), Dv.inner_text("#bSubmit")]); snap(Dv, "判定を待っている間")
    ph = wait_phase(Dv, ["choose", "made", "edit"], 30000); dt = time.time() - t0
    ok(ph == "choose" and opts(Dv) == ["苺", "15", "一期"], f"5秒かかる返事でも、そのまま候補が出る（{dt:.1f}秒）", [ph, opts(Dv)]); snap(Dv, "いちごの候補")
    ctl("set", {"lag": 0, "delay": 0})
    Dv.locator("#opts .opt", has_text="苺").click(); Dv.wait_for_timeout(300); nxt(Dv)
    ctl("prop", {"DAY_USD": "0"})
    make(Dv, "はんはしきそくまとり", "はんは", pills="ばぱ", tail=True); wait_phase(Dv, ["edit", "made", "choose"]); Dv.wait_for_timeout(150)
    ok(msg(Dv) == "きょうはもう調べつかれた。図鑑の言葉なら出せるぞ", "上限のとき：" + msg(Dv)); snap(Dv, "上限の知らせ")
    ctl("prop", {"DAY_USD": None})
    Off = device(375, 600, block=True)
    ok(Off.inner_text("#aiStat") == "博士はお休み中。図鑑の言葉で遊べる", "受付係に届かないとき、タイトルに「博士はお休み中。図鑑の言葉で遊べる」")
    Off.click("#bStart"); Off.wait_for_timeout(300)
    make(Off, "はんはしきそくまとり", "はんは", pills="ばぱ", tail=True); wait_phase(Off, ["edit", "made", "choose"]); Off.wait_for_timeout(150)
    ok(msg(Off) == "声がとどかん。電波をたしかめて、もう一度", "届かないとき：" + msg(Off)); snap(Off, "つながらない知らせ")

    print("E. AIを止めた状態で、登録ずみの言葉だけで1試合を最後まで")
    ctl("prop", {"ANTHROPIC_API_KEY": None}); ctl("set", {"mode": "down"})
    Cv = device(); n0 = len(state()["ai"])
    Cv.wait_for_function("() => document.getElementById('aiStat').textContent.indexOf('呼んでいる') < 0", timeout=8000)
    ok(Cv.inner_text("#aiStat") == "博士はお休み中。図鑑の言葉で遊べる", "タイトルに「博士はお休み中。図鑑の言葉で遊べる」")
    Cv.click("#bStart"); Cv.wait_for_timeout(300)
    make(Cv, "たいしんかみくまとり", "たいしん", pills="じ"); wait_phase(Cv, ["choose", "made", "edit"])
    ok(opts(Cv) == ["対人", "退陣", "タイ人", "大人", "対陣"][:len(opts(Cv))] and len(opts(Cv)) >= 4, "みんなの図鑑の「たいじん」は、AIなしで出る", opts(Cv))
    Cv.locator("#opts .opt", has_text="退陣").click(); Cv.wait_for_timeout(300); nxt(Cv)
    make(Cv, "はんはくまいぬとりさ", "はんは", pills="ばぱ", tail=True); wait_phase(Cv, ["edit", "made", "choose"]); Cv.wait_for_timeout(150)
    ok(msg(Cv) == "わしは今ちと休んでおる。図鑑の言葉なら出せるぞ", "新しい言葉だけが出せない：" + msg(Cv)); snap(Cv, "AIなしの知らせ")
    Cv.click("#bClear"); make(Cv, "はんはくまいぬとりさ", "くま"); ph = wait_phase(Cv, ["made", "edit", "choose"]); Cv.wait_for_timeout(300)
    ok(ph == "made" and last(Cv)[:3] == ["熊", 260, 210], "手書きの図鑑の「くま」は出せる", last(Cv)); nxt(Cv)
    make(Cv, "はんはくまいぬとりさ", "いぬ"); wait_phase(Cv, ["made", "edit", "choose"]); Cv.wait_for_timeout(300); nxt(Cv)
    for i in range(3):
        Cv.mouse.click(195, 370); Cv.wait_for_timeout(1100); Cv.mouse.click(195, 370); Cv.wait_for_timeout(3300)
    Cv.mouse.click(195, 370); Cv.wait_for_timeout(700)
    ok(Cv.locator("#res.on").count() == 1 and Cv.inner_text("#rT") in ["勝ち！", "負け…", "引き分け"] and len(state()["ai"]) == n0, "対戦が最後まで進み、結果が出る（" + Cv.inner_text("#rT") + " " + Cv.inner_text("#rM") + "-" + Cv.inner_text("#rO") + "）。AIは1回も呼んでいない"); snap(Cv, "AIなしで結果まで")
    ctl("prop", {"ANTHROPIC_API_KEY": KEY}); ctl("set", {"mode": "ok"})

    print("F. 判定テストの画面")
    T = device(375, 600); T.click("#bTest"); T.wait_for_timeout(200); T.click("#bRunQ")
    T.wait_for_selector(".tblk", timeout=30000); T.wait_for_timeout(200)
    ok("70語中 69語 正しく判定" in T.inner_text(".tsum"), "速いAI：" + T.inner_text(".tsum b") + "（代役のAIは1語わざと外す）", T.inner_text("#tRes")); snap(T, "判定テストの結果")
    T.click("#bRunD"); T.wait_for_function("() => document.querySelectorAll('.tblk').length === 2", timeout=30000)
    ok("賢いAI： 70語中 70語" in T.inner_text("#tRes"), "賢いAI：" + T.locator(".tsum b").first.inner_text())

    print("G. AIの鍵が、ページの中にも通信の中にも見えない")
    html = open("/home/claude/game/test/index.html", encoding="utf-8").read() + open("/home/claude/game/dist/index.html", encoding="utf-8").read()
    reqs = [s for s in seen if s.startswith("REQ")]
    ok(len(seen) > 30 and not any(KEY in s or "sk-ant-" in s for s in seen) and "sk-ant-" not in html, f"ページのやりとり {len(seen)} 件とページの中身に、鍵は出ていない")
    bodies = [json.loads(c) for pg in (A, B, Dv, Cv, T) for c in pg.calls if c]
    ok(all(set(o.keys()) <= {"op", "r", "c", "tier"} for o in bodies), "ページが受付係に送るのは「何をしたいか・読み・端末の番号」だけ", bodies[:3])
    errs = [e for pg in (A, B, Dv, Off, Cv, T) for e in pg.errs]
    ok(not errs, "ページのエラーなし", errs)
    b.close()
fs = sorted(glob.glob("shots/a_*.png")); ims = [Image.open(f).convert("RGB").resize((390, int(Image.open(f).height * 390 / Image.open(f).width))) for f in fs]
if ims:
    H = max(i.height for i in ims); s = Image.new("RGB", ((390 + 8) * len(ims), H), "#666")
    for i, im in enumerate(ims): s.paste(im, (i * 398, 0))
    s.save("shots/sheet_a.png")
print(f"\n合計: ○ {res['ok']} ／ × {res['ng']}")
sys.exit(1 if res["ng"] else 0)
