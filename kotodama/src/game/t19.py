# v0.48：のばす音の決まり（2026-12-11 まさちゃんの決まり）
#   前の文字と母音が同じ「あいうえお」は、のばす音「ー」としても読める（こおすたあ＝コースター、おおしゃん＝オーシャン）。
#   「おう」「えい」は、のばす音にしない（こうすたー ✗、おうしゃん ✗）。もとの読みも生きる。ボーナスは打った文字数。
# 先に: node ../sim/daiyaku.js 8787 ／ node ../sim/toorimichi.js 8788 ／ python3 build.py
import json, time, urllib.request
from playwright.sync_api import sync_playwright
UK, NT = "http://127.0.0.1:8787", "http://127.0.0.1:8788"
PAGE = "file:///home/claude/game/test/index.html"
def post(base, p, o=None, raw=None): return urllib.request.urlopen(urllib.request.Request(base + p, data=(raw if raw is not None else json.dumps(o or {})).encode(), method="POST")).read()
def state(): return json.loads(urllib.request.urlopen(UK + "/ctl/state").read())
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:400]))
post(UK, "/ctl/reset"); post(NT, "/ctl/reset")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    cx = b.new_context(viewport={"width": 390, "height": 760}); K = cx.new_page(); K.errs = []; sent = []
    K.on("pageerror", lambda e: K.errs.append(str(e)))
    K.on("request", lambda r: sent.append(json.loads(r.post_data)) if (r.url.startswith(UK) and r.method == "POST" and r.post_data) else None)
    K.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
    K.goto(PAGE); K.wait_for_timeout(500)
    def until(js, ms=8000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if K.evaluate(js): return True
            except Exception: pass
            K.wait_for_timeout(60)
        return False
    # --- 読みかえの形 ---
    rs = ["こおすたあ", "おおしゃん", "こうすたー", "おうしゃん", "けいき", "くうき", "おおかみ", "ーおしゃん", "きゅう", "んあ", "っあ", "かーあ", "おおお", "けえき"]
    nb = K.evaluate("a => a.map(r => window.__kotodama.nobashi(r))", rs)
    want = [["こーすたあ", "こおすたー", "こーすたー"], ["おーしゃん"], [], [], [], ["くーき"], ["おーかみ"], [], ["きゅー"], [], [], [], ["おーお", "おおー"], ["けーき"]]
    ok(nb == want, "読みかえの形：母音が同じときだけ「ー」にする（おう・えい はしない。ん・っ・ー のあともしない。ーは続けない）", dict(zip(rs, nb)))
    # --- 図鑑を引く ---
    names = lambda r: K.evaluate("r => window.__kotodama.knownOf(r).map(e => e.name)", r)
    g = {r: names(r) for r in ["こおすたあ", "こーすたあ", "こおすたー", "こーすたー", "こうすたー", "おおしゃん", "おーしゃん", "おうしゃん", "ーおしゃん", "けえき", "こおひい", "よおよお"]}
    ok(g["こおすたあ"] == ["コースター"] and g["こーすたあ"] == ["コースター"] and g["こおすたー"] == ["コースター"] and g["こーすたー"] == ["コースター"], "こおすたあ・こーすたあ・こおすたー → コースター（まさちゃんの例）", g)
    ok(g["こうすたー"] == [], "こうすたー ✗（「う」は「こ」と母音がちがう）", g["こうすたー"])
    ok(g["おおしゃん"] == ["オーシャン"] and g["おーしゃん"] == ["オーシャン"] and g["おうしゃん"] == [] and g["ーおしゃん"] == [], "おおしゃん ○・おーしゃん ○・おうしゃん ✗・ーおしゃん ✗（まさちゃんの例）", g)
    ok(g["けえき"] == ["ケーキ"] and g["こおひい"] == ["コーヒー"] and g["よおよお"] == ["ヨーヨー"], "前からある「ー」の言葉も、母音で打てる（けえき → ケーキ）。「ー」が2つの言葉も作れる（こおひい → コーヒー）", g)
    o1, o2, o3 = names("おおかみ"), names("とおる"), names("おおい")
    ok(o1[:1] == ["狼"] and o2[:1] == ["通る"] and "トール" in o2 and o3[:1] == ["多い"] and "おーい" in o3, "もとの読みも生きる：おおかみ は狼、とおる は 通る が先で トール も出る、おおい は 多い が先", [o1, o2, o3])
    # 図鑑の「ー」のある読みは、ぜんぶ母音で打って引ける
    al = K.evaluate("""() => { const K = window.__kotodama, B = {}; [["あ","あかさたなはまやらわがざだばぱぁゃ"],["い","いきしちにひみりぎじぢびぴぃ"],["う","うくすつぬふむゆるぐずづぶぷぅゅ"],["え","えけせてねへめれげぜでべぺぇ"],["お","おこそとのほもよろをごぞどぼぽぉょ"]].forEach(p => Array.from(p[1]).forEach(c => B[c] = p[0]));
      const rs = new Set(); K.EMB.forEach((l, r) => rs.add(r)); K.BIG.forEach((l, r) => rs.add(r)); let n = 0, two = 0; const bad = [];
      rs.forEach(r => { if (!r.includes("ー")) return; n++; const a = Array.from(r); if (a.filter(c => c === "ー").length > 1) two++;
        const t = a.map((c, i) => c === "ー" ? B[a[i - 1]] : c).join(""); const want = (K.EMB.get(r) || []).concat(K.BIG.get(r) || []).map(e => e.name), got = K.knownOf(t).map(e => e.name);
        if (!want.every(x => got.includes(x))) bad.push(r + "←" + t); });
      return [n, two, bad]; }""")
    ok(al[0] > 380 and al[1] >= 75 and al[2] == [], "図鑑の「ー」のある読み %d個（うち「ー」が2つ以上 %d個）は、ぜんぶ母音で打って引ける" % (al[0], al[1]), al[2][:10])
    # --- ボーナスは、打った文字数 ---
    f = K.evaluate("() => { const K = window.__kotodama, e = K.knownOf('こおすたあ')[0], f = K.mk(e, 'こおすたあ'), g = K.mk(K.knownOf('おおしゃん')[0], 'おおしゃん'); return [e.hp, e.atk, f.hp, f.atk, f.bonus, f.r, f.zr, g.hp, g.atk, g.bonus]; }")
    ok(f == [30, 5, 40, 5, 30, "こおすたあ", "こーすたー", 910, 195, 30], "ボーナスは打った文字数（こおすたあ＝5文字 +30%）。コースター 30/5 → 40/5、オーシャン 700/150 → 910/195", f)
    # --- 画面で：AIを呼ばずに札になる ---
    K.evaluate("() => window.__t.times(99000, 99000, 99000)"); K.click("#bStart"); K.wait_for_timeout(400)
    S = lambda expr: K.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    def word(tiles, w, pills=()):
        K.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in w: K.locator("#hand .tile", has_text=ch).first.click(force=True); K.wait_for_timeout(40)
        for ch in pills: K.locator("#word .pill", has_text=ch).first.click(); K.wait_for_timeout(50)
        K.click("#bSubmit")
    looks = lambda: [x for x in sent if x.get("op") in ("look", "deep")]
    ai0, l0 = state()["ai"], len(looks())
    word("こおすたあいうえかき", "こおすたあ"); until("() => window.__t.S().phase === 'made'")
    f1 = S("[S.fighters[0].name, S.fighters[0].hp, S.fighters[0].atk, S.fighters[0].bonus, S.fighters[0].r]")
    ok(f1 == ["コースター", 40, 5, 30, "こおすたあ"], "手札で「こおすたあ」→ コースター の札になる", f1)
    ok(state()["ai"] == ai0 and len(looks()) == l0, "そのとき、受付係にもAIにも聞いていない（図鑑の言葉だから）", [state()["ai"], ai0, looks()[l0:]])
    m1 = K.inner_text("#msg"); rd = K.evaluate("() => (document.querySelector('.card .rd') || {}).textContent || ''")
    ok("のばす音で読んだ：こーすたー" in m1, "何が起きたかを、ひとことで見せる：" + m1)
    ok("こおすたあ" in rd and "5文字 +30%" in rd, "札には、打った読みと文字数が出る：" + rd.replace("\n", " "))
    K.click("#bSubmit"); until("() => window.__t.S().phase === 'edit'")
    # もとの読み（おおかみ）は、今までどおり。「のばす音で読んだ」は出ない
    word("おおかみあいうえきく", "おおかみ"); until("() => ['made', 'choose'].includes(window.__t.S().phase)")
    if S("S.phase") == "choose": K.locator("#opts .opt", has_text="狼").first.click(); until("() => window.__t.S().phase === 'made'")
    ok(S("S.fighters[1].name") == "狼" and "のばす音" not in K.inner_text("#msg"), "「おおかみ」は今までどおり狼（のばす音のひとことは出ない）", [S("S.fighters[1].name"), K.inner_text("#msg")])
    K.click("#bSubmit"); until("() => window.__t.S().phase === 'edit'")
    # 「こうすたー」は図鑑にない → 受付係に聞く → 出せない
    l1 = len(looks())
    word("こうすたーあいえかき", "こうすたー"); until("() => window.__t.S().phase === 'edit' && document.getElementById('msg').classList.contains('bad')", 12000)
    ok("bad" in K.get_attribute("#msg", "class") and S("S.fighters.length") == 2 and [x.get("r") for x in looks()[l1:]] == ["こうすたー"], "「こうすたー」は出せない（図鑑になく、受付係に打ったままの読みで聞いた）：" + K.inner_text("#msg"), looks()[l1:])
    K.click("#bClear"); K.wait_for_timeout(100)
    # 候補が2つ：とおる → 通る と トール からえらぶ
    word("とおるあいうえかきく", "とおる"); until("() => window.__t.S().phase === 'choose'")
    op = K.evaluate("() => Array.from(document.querySelectorAll('#opts .opt')).map(x => x.textContent)")
    ok(any("通る" in x for x in op) and any("トール" in x for x in op), "「とおる」は、通る と トール からえらぶ", op)
    K.locator("#opts .opt", has_text="トール").first.click(); until("() => window.__t.S().phase === 'made'")
    ok(S("S.fighters[2].name") == "トール" and S("S.fighters[2].zr") == "とーる" and "のばす音で読んだ：とーる" in K.inner_text("#msg"), "トール をえらぶと、のばす音で読んだと出る", [S("S.fighters[2].name"), K.inner_text("#msg")])
    # --- すご単語：6文字以上の図鑑の言葉は、図鑑の読み（「ー」の形）で知らせる ---
    K2 = cx.new_page(); K2.errs = []; sent2 = []
    K2.on("pageerror", lambda e: K2.errs.append(str(e)))
    K2.on("request", lambda r: sent2.append(json.loads(r.post_data)) if (r.url.startswith(UK) and r.method == "POST" and r.post_data) else None)
    K2.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
    K2.goto(PAGE); K2.wait_for_timeout(500)
    K2.evaluate("() => window.__t.times(99000, 99000, 99000)"); K2.click("#bStart"); K2.wait_for_timeout(400)
    K2.evaluate("a => window.__t.hand(a)", list("あいすくりいむえおか"))
    for ch in "あいすくり": K2.locator("#hand .tile", has_text=ch).first.click(force=True); K2.wait_for_timeout(40)
    for ch in "いむ": K2.locator("#hand .tile", has_text=ch).first.click(force=True); K2.wait_for_timeout(40)
    w2 = K2.evaluate("() => { var S = window.__t.S(); return S.word.length; }")
    K2.click("#bSubmit")
    t0 = time.time()
    while time.time() - t0 < 8 and K2.evaluate("() => window.__t.S().phase") != "made": K2.wait_for_timeout(60)
    f2 = K2.evaluate("() => { var f = window.__t.S().fighters[0]; return f ? [f.name, f.r, f.zr, f.bonus] : null; }")
    ok(w2 == 7 and f2 == ["アイスクリーム", "あいすくりいむ", "あいすくりーむ", 50], "「あいすくりいむ」（7文字）→ アイスクリーム +50%", [w2, f2])
    K2.click("#bSubmit"); K2.wait_for_timeout(900)
    ft = [x for x in sent2 if x.get("op") == "feat"]
    ok(len(ft) == 1 and ft[0].get("r") == "あいすくりーむ" and ft[0].get("name") == "アイスクリーム", "すご単語は、図鑑の読み（あいすくりーむ）で知らせる", ft)
    # （一覧にのるかは、ここでは見ない。この検査の受付係の代役は手書きの図鑑しか知らず、アイスクリームは大きな図鑑の言葉なので。本物と同じ受付係での確認は test_b の側）
    # --- 図鑑にない言葉を、母音で打つ（受付係の第4版とAIの代役を通る）：おおくしょん → オークション ---
    post(UK, "/ctl/prop", {"ANTHROPIC_API_KEY": state()["key"]})
    K3 = cx.new_page(); K3.errs = []; sent3 = []
    K3.on("pageerror", lambda e: K3.errs.append(str(e)))
    K3.on("request", lambda r: sent3.append(json.loads(r.post_data)) if (r.url.startswith(UK) and r.method == "POST" and r.post_data) else None)
    K3.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
    K3.goto(PAGE); K3.wait_for_timeout(700)
    K3.evaluate("() => window.__t.times(99000, 99000, 99000)"); K3.click("#bStart"); K3.wait_for_timeout(400)
    K3.evaluate("a => window.__t.hand(a)", list("おおくしよんあいうえ"))
    for ch in "おおくしよん": K3.locator("#hand .tile", has_text=ch).first.click(force=True); K3.wait_for_timeout(40)
    K3.locator("#word .pill", has_text="ょ").first.click(); K3.wait_for_timeout(60)
    r3 = K3.evaluate("() => { var S = window.__t.S(); return document.getElementById('word').textContent; }")
    K3.click("#bSubmit")
    t0 = time.time()
    while time.time() - t0 < 12 and K3.evaluate("() => window.__t.S().phase") != "made": K3.wait_for_timeout(80)
    f3 = K3.evaluate("() => { var f = window.__t.S().fighters[0]; return f ? [f.name, f.r, f.bonus] : null; }")
    ai3 = [a for a in state()["ai"] if a.get("r") == "おおくしょん"]
    ok(f3 == ["オークション", "おおくしょん", 40] and len(ai3) == 1 and ai3[0].get("nobasu") is True, "図鑑にない言葉も：手札で「おおくしょん」→ AIが オークション（おーくしょん）と答え、札になる（6文字 +40%）", [f3, ai3, r3, K3.inner_text("#msg")])
    K3.click("#bSubmit"); K3.wait_for_timeout(1200)
    ft3 = [x for x in sent3 if x.get("op") == "feat"]
    wl3 = json.loads(post(UK, "/exec", {"op": "wall"})).get("list", [])
    ok(len(ft3) == 1 and any(w.get("name") == "オークション" and w.get("r") == "おーくしょん" for w in wl3), "すご単語の一覧には、図鑑の読み（おーくしょん）でのる", [ft3, wl3])
    ok(not K.errs and not K2.errs and not K3.errs, "エラーなし", [K.errs, K2.errs, K3.errs])
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
