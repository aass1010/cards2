# v0.59：ポケット（2026-12-12 まさちゃんの案）
#   使わなかった文字を2個まで、次の1体へ持っていく所。次の1体は「新しい10個＋ポケットの2個＝12個」から作る。
#   ・ポケットの文字も、その回の言葉に使える。札ができた時にポケットに残っている文字が、次へ行く
#   ・その時ポケットが空いていたら、使わなかった文字からでたらめに選んで、動いて入る
#   ・入れ方：文字をポケットまで引っぱる／空きますを押してから文字を押す。入っている文字の上に引っぱると入れかわる
#   ・ポケットの文字は引き直しで入れかわらない。同じ文字は「手札＋ポケット」で2個まで
#   ・3体目では、持ってきた文字は使えるが、新しく入れる先はない。説明の文字は書かない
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
    def device(w=402, h=780, url=PAGE):
        cx = b.new_context(viewport={"width": w, "height": h}); pg = cx.new_page(); pg.errs = []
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
    HB = "S.hand.map(function(t){ return t.b; }).join('')"
    def hand(pg, tiles=HAND, pk=None):
        pg.evaluate("a => { var S = window.__t.S(); S.redraw = true; S.phase = 'edit'; window.__t.hand(a); }", list(tiles))
        if pk is not None: pg.evaluate("a => window.__t.pk(a)", pk)
        pg.wait_for_timeout(60)
    def center(pg, sel):
        r = pg.evaluate("s => { var e = document.querySelector(s); if (!e) return null; var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }", sel)
        assert r, sel; return r
    def drag(pg, src, dst, dx=0, dy=0):
        a = center(pg, src); z = center(pg, dst)
        pg.mouse.move(a[0], a[1]); pg.mouse.down(); pg.mouse.move(a[0] + 4, a[1] - 14, steps=3); pg.mouse.move(z[0] + dx, z[1] + dy, steps=8); pg.wait_for_timeout(60); pg.mouse.up(); pg.wait_for_timeout(120)
    htile = lambda pg, i: '#hand > *:nth-child(%d)' % (i + 1)
    pslot = lambda i: '#pk > *:nth-child(%d)' % (i + 1)
    def tap(pg, sel): pg.locator(sel).click(force=True); pg.wait_for_timeout(60)
    def make(pg, w, first=True):   # 手札とポケットから、言葉 w をならべて札にする
        for ch in w:
            if pg.locator("#hand .tile", has_text=ch).count(): pg.locator("#hand .tile", has_text=ch).first.click(force=True)
            else: pg.locator("#pk .tile", has_text=ch).first.click(force=True)
            pg.wait_for_timeout(30)
        pg.click("#bSubmit"); until(pg, "() => ['made', 'choose'].includes(window.__t.S().phase)")
        if S(pg, "S.phase") == "choose": pg.locator("#opts .opt:not(.used)").first.click(); until(pg, "() => window.__t.S().phase === 'made'")
    def nxt(pg): pg.click("#bSubmit"); until(pg, "() => window.__t.S().phase === 'edit'")

    print("1. 見た目（説明の文字なし。手札の左上。どの大きさでも重ならない）")
    for (w, h) in ((402, 780), (390, 700), (375, 667), (360, 640), (375, 600)):
        A = device(w, h); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
        g = A.evaluate("""() => { function R(q){ var r = document.querySelector(q).getBoundingClientRect(); return {l:r.left, t:r.top, r:r.right, b:r.bottom, w:r.width, h:r.height}; }
          return {pk:R('#pk'), hand:R('#hand'), hhd:R('#hhd'), msg:R('#msg'), word:R('#word'), text:document.getElementById('pk').innerText, kids:document.getElementById('pk').children.length, slot:R('#pk > *'), vw:innerWidth}; }""")
        bad1 = A.evaluate(CHECK)
        make(A, "くま"); A.wait_for_timeout(650); bad2 = A.evaluate(CHECK); madeTxt = A.inner_text("#pk").replace("\n", ""); nxt(A)
        bad3 = A.evaluate(CHECK); A.click("#bRedraw"); A.wait_for_timeout(120); bad4 = A.evaluate(CHECK)
        ok(g["text"].strip() == "" and g["kids"] == 2 and abs(g["pk"]["l"] - g["hand"]["l"]) <= 1 and g["pk"]["b"] <= g["hhd"]["t"] + 1 and g["pk"]["t"] >= g["word"]["b"] and g["pk"]["r"] < g["vw"] and g["slot"]["w"] >= 30
           and len(madeTxt) == 2 and not bad1 and not bad2 and not bad3 and not bad4 and not A.errs,
           "%d×%d：空のポケットは文字なし・ます2つ・手札の左はしにそろう・見出しの上。作る／できた／2体目／引き直し のどの画面も重なりなし（ますの大きさ %d）" % (w, h, g["slot"]["w"]),
           [g, bad1, bad2, bad3, bad4, A.errs])
        A.context.close()

    print("2. 入れる・出す（1体目）")
    A = device(); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    ids = S(A, "S.hand.map(function(t){ return t.id; })")
    drag(A, htile(A, 9), pslot(0))
    ok(S(A, PK) == ["る", None] and S(A, "S.hand.length") == 10 and S(A, "S.hand.indexOf(S.pk[0])") == 9 and A.locator(htile(A, 9)).get_attribute("class") == "slot" and A.locator(pslot(0)).inner_text() == "る",
       "「る」をポケットまで引っぱる：ポケットに入り、手札のますは空いて見える（手札は10枚のまま）", [S(A, PK), A.locator(htile(A, 9)).get_attribute("class")])
    tap(A, pslot(1)); armed = A.locator(pslot(1)).get_attribute("class")
    tap(A, htile(A, 8))
    ok("arm" in armed and S(A, PK) == ["る", "さ"] and S(A, "S.word.length") == 0 and S(A, "S.arm") == -1, "空きますを押してから「さ」を押す：「さ」がポケットに入る（言葉の欄には行かない）", [armed, S(A, PK), S(A, "S.word.length")])
    tap(A, pslot(0))
    ok(S(A, "S.word.length") == 1 and S(A, "S.word[0] === S.pk[0].id") and A.locator(pslot(0)).get_attribute("class") == "slot" and A.inner_text("#word").strip().startswith("る"),
       "ポケットの文字を押す：言葉の欄へ行く（その回の言葉に使える）。ポケットのますは空いて見える", [S(A, "S.word"), A.inner_text("#word")])
    A.locator("#word .tile").first.click(force=True); A.wait_for_timeout(80)
    ok(S(A, "S.word.length") == 0 and S(A, PK) == ["る", "さ"] and A.locator(pslot(0)).inner_text() == "る", "言葉の欄の文字を押す：ポケットにもどる", S(A, PK))
    drag(A, pslot(0), htile(A, 2))
    ok(S(A, PK) == [None, "さ"] and S(A, HB) == HAND and A.locator(htile(A, 9)).inner_text() == "る", "ポケットの文字を手札の上ではなす：自分のますにもどる", [S(A, PK), S(A, HB)])
    tap(A, pslot(0)); tap(A, pslot(0)); tap(A, htile(A, 0))
    ok(S(A, PK) == [None, "さ"] and S(A, "S.word.length") == 1, "空きますをもう一度押すと、やめられる（そのあと押した文字は、言葉の欄へ）", [S(A, PK), S(A, "S.word.length")])
    A.click("#bClear"); A.wait_for_timeout(80)
    ok(S(A, "S.word.length") == 0 and S(A, PK) == [None, "さ"], "「もどす」は言葉の欄だけ。ポケットの中身はそのまま", S(A, PK))
    drag(A, htile(A, 9), pslot(1))
    ok(S(A, PK) == [None, "る"] and A.locator(htile(A, 8)).inner_text() == "さ" and S(A, "S.hand.length") == 10, "文字の入っているますの上に引っぱる：入れかわる（前の「さ」は手札の自分のますへ）", [S(A, PK), S(A, HB)])
    drag(A, pslot(1), pslot(0))
    ok(S(A, PK) == ["る", None], "ポケットの中で、となりのますへ動かせる", S(A, PK))

    print("3. 引き直し（ポケットの文字は入れかわらない）")
    hand(A, HAND, [None, None]); drag(A, htile(A, 9), pslot(0)); drag(A, htile(A, 8), pslot(1)); ids = S(A, "S.hand.map(function(t){ return t.id; })")
    A.click("#bRedraw"); A.wait_for_timeout(100)
    hdr = A.inner_text("#hcnt"); btn = A.inner_text("#bRedraw")
    A.locator(pslot(0)).click(force=True); A.wait_for_timeout(60)
    ok(hdr == "" and btn == "8個を引き直す" and S(A, "S.pk[0].keep") in (False, None), "えらぶ画面：ポケットに入れた2個は入れかわらない（8個を引き直す）。ポケットの文字は押しても変わらない", [hdr, btn])
    A.click("#bRedraw"); A.wait_for_timeout(150)
    after = S(A, "S.hand.map(function(t){ return {b:t.b, id:t.id}; })"); fresh = [x["b"] for x in after[:8]]
    ok(S(A, PK) == ["る", "さ"] and after[9]["id"] == ids[9] and after[8]["id"] == ids[8] and not (set(fresh) & set("くまかみいぬとり")) and all(x["id"] not in ids for x in after[:8]) and A.inner_text("#msg").strip() == "8個引き直した",
       "引き直す：ポケットの2個はそのまま。ほかの8個が入れかわり、手放した文字は来ない", [S(A, PK), fresh, A.inner_text("#msg")])
    bad = []
    for k in range(25):
        hand(A, HAND, ["し", "し"] if k % 2 else ["ー", "ん"])
        A.click("#bRedraw"); A.wait_for_timeout(50); A.click("#bRedraw"); A.wait_for_timeout(70)
        hb = S(A, HB); pk = S(A, PK)
        if len(hb) != 10 or pk != (["し", "し"] if k % 2 else ["ー", "ん"]) or (k % 2 and "し" in hb) or (not k % 2 and ("ー" in hb or hb.count("ん") > 1)) or any(hb.count(c) > 2 for c in hb): bad.append((pk, hb))
    ok(not bad, "同じ文字は「手札＋ポケット」で2個まで（「ー」は1個まで）：持ってきた文字を数に入れて、全部引き直しを25回", bad[:3])
    ok(not A.errs, "エラーなし（1〜3）", A.errs); A.context.close()

    print("4. 札ができた時（次の1体へ）")
    A = device(); A.click("#bStart"); A.wait_for_timeout(250); hand(A)
    for ch in "くま": A.locator("#hand .tile", has_text=ch).first.click(force=True)
    A.click("#bSubmit"); A.wait_for_timeout(110)
    flying = A.evaluate("() => document.querySelectorAll('.tile.fly').length"); until(A, "() => window.__t.S().phase === 'made'"); A.wait_for_timeout(650)
    carry = S(A, "S.carry"); shown = A.inner_text("#pk").replace("\n", "")
    ok(S(A, "S.phase") == "made" and len(carry) == 2 and all(c in "かみいぬとりさる" for c in carry) and carry[0] != carry[1] and shown == "".join(carry) and flying == 2 and A.evaluate("() => document.querySelectorAll('.tile.fly').length") == 0,
       "何もしなくても：使わなかった文字から2個が、動いてポケットに入る（言葉に使った「く」「ま」は入らない）", [carry, shown, flying])
    nxt(A)
    all12 = S(A, "S.hand.concat(S.pk).map(function(t){ return t.b; })")
    ok(S(A, "S.round") == 2 and S(A, PK) == carry and S(A, "S.hand.length") == 10 and len(all12) == 12 and all(all12.count(c) <= 2 for c in all12) and A.inner_text("#pk").replace("\n", "") == "".join(carry),
       "2体目：新しい10個＋ポケットの2個＝12個（同じ文字は2個まで）", [S(A, PK), all12])
    hand(A, HAND, ["ん", "ー"]); make(A, "いぬ")
    ok(S(A, "S.carry") == ["ん", "ー"] and A.evaluate("() => document.querySelectorAll('.tile.fly').length") == 0, "ポケットの文字を使わなければ、そのまま次へ（3体目に持っていける。入れかわらない）", S(A, "S.carry"))
    nxt(A)
    ok(S(A, "S.round") == 3 and S(A, PK) == ["ん", "ー"], "3体目のポケットに、同じ2個がある", S(A, PK))
    # v0.62：3体目も、1・2体目と同じに出し入れできる（まさちゃん：「3体目だけ引き直せないのシステム変じゃん」）
    hand(A, "あかきしたつはまりさ", ["ん", "ー"])
    for ch in "かき": A.locator("#hand .tile", has_text=ch).first.click(force=True); A.wait_for_timeout(30)
    drag(A, pslot(0), htile(A, 4)); ids3 = S(A, "S.hand.map(function(t){ return t.id; })")
    ok(S(A, "S.round") == 3 and S(A, HB)[2] == "ん" and S(A, PK)[1] == "ー" and A.locator(pslot(0)).get_attribute("class").startswith("slot"), "3体目：ポケットの「ん」を、手札の空いたますに置ける", [S(A, HB), S(A, PK)])
    A.click("#bRedraw"); A.wait_for_timeout(100); lab3 = [A.inner_text("#hcnt"), A.inner_text("#bRedraw")]; A.click("#bRedraw"); A.wait_for_timeout(150)
    af3 = S(A, "S.hand.map(function(t){ return {b:t.b, id:t.id}; })")
    ok(lab3 == ["のこす 2個", "9個を引き直す"] and af3[2]["id"] != ids3[2] and af3[2]["b"] != "ん" and A.locator(pslot(1)).inner_text() == "ー" and "".join(A.locator("#word .tile").all_inner_texts()) == "かき",
       "3体目：手札に置いた文字は、引き直しで入れかわる（ポケットに残した「ー」と、言葉の欄の文字はそのまま）", [lab3, af3[2]])
    A.click("#bClear"); hand(A, "くまかみいぬりさるは", ["と", "ー"]); drag(A, htile(A, 9), pslot(1))
    ok(S(A, PK) == ["と", "は"] and S(A, HB) == "くまかみいぬりさるー", "3体目：手札の文字をポケットに入れることもできる（1・2体目と同じ。入れかわる）", [S(A, PK), S(A, HB)])
    idsB = S(A, "S.hand.map(function(t){ return t.id; })"); A.click("#bRedraw"); A.wait_for_timeout(80); A.click("#bRedraw"); A.wait_for_timeout(150)
    idsA = S(A, "S.hand.map(function(t){ return t.id; })")
    ok(S(A, PK) == ["と", "は"] and not (set(idsA) & set(idsB)) and A.inner_text("#msg").strip() == "全部引き直した" and not (set(S(A, HB)) & set("くまかみいぬりさるー")),
       "3体目：ポケットに入れた文字は、引き直しで入れかわらない（手札の10個だけが入れかわる）", [S(A, PK), S(A, HB), A.inner_text("#msg")])
    hand(A, "くまかみいぬりさるは", [None, None])
    ok(A.evaluate("() => document.getElementById('pkrow').hidden") is False and A.evaluate("() => document.getElementById('pk').children.length") == 2, "3体目：ポケットが空でも、1・2体目と同じように出ている")
    tap(A, pslot(0)); tap(A, htile(A, 9))
    ok(S(A, PK) == ["は", None], "3体目：空きますを押してから文字を押しても入る", S(A, PK))
    A.click("#bClear"); hand(A, "くまかみいぬりさるは", ["と", "ー"])
    A.locator("#pk .tile", has_text="と").first.click(force=True); A.locator("#hand .tile", has_text="り").first.click(force=True); A.wait_for_timeout(60)
    ok("".join(A.locator("#word .tile").all_inner_texts()) == "とり", "3体目でも、持ってきた文字は言葉に使える（ポケットの「と」＋手札の「り」）", A.locator("#word .tile").all_inner_texts())
    A.click("#bSubmit"); until(A, "() => ['made', 'choose'].includes(window.__t.S().phase)")
    if S(A, "S.phase") == "choose": A.locator("#opts .opt:not(.used)").first.click(); until(A, "() => window.__t.S().phase === 'made'")
    A.wait_for_timeout(200)
    ok(S(A, "S.fighters.length") == 3 and S(A, "S.carry") is None and A.evaluate("() => document.getElementById('pkrow').hidden") is True, "3体そろったあとは、ポケットを出さない（持っていく先がない）", [S(A, "S.fighters.length"), S(A, "S.carry")])
    ok(not A.errs, "エラーなし（4a）", A.errs); A.context.close()
    # 使った文字のますには、使わなかった文字が入る
    A = device(); A.click("#bStart"); A.wait_for_timeout(250); hand(A, "くまいぬとりさるはへ", ["か", "み"]); make(A, "かみ"); A.wait_for_timeout(600)
    c1 = S(A, "S.carry")
    ok(len(c1) == 2 and all(c in "くまいぬとりさるはへ" for c in c1), "ポケットの2個を言葉に使った：空いた2ますに、使わなかった手札の文字が入る", c1)
    nxt(A); hand(A, "くまかみぬとりさるは", ["い", "ー"]); make(A, "いぬ"); A.wait_for_timeout(600)
    c2 = S(A, "S.carry") or [None, None]
    ok(c2[1] == "ー" and c2[0] in "くまかみとりさるは", "ポケットの1個だけ使った：残した「ー」はそのまま、空いた1ますにだけ入る", c2)
    ok(not A.errs, "エラーなし（4b）", A.errs); A.context.close()
    # 時間切れ
    A = device(); A.evaluate("() => window.__t.times(2500, 99000, 99000)"); A.click("#bStart"); A.wait_for_timeout(200)
    hb = S(A, HB); until(A, "() => window.__t.S().phase === 'made'", 9000); A.wait_for_timeout(600)
    c3 = S(A, "S.carry")
    ok(S(A, "S.fighters[0].to") == 1 and len(c3) == 2 and all(c in hb for c in c3), "時間切れの札でも、手札から2個がポケットに入る", [hb, c3])
    A.context.close()
    # 言葉に10個ぜんぶ使ったら、入る文字がない
    A = device(); A.click("#bStart"); A.wait_for_timeout(250)
    r = A.evaluate("""() => { var S = window.__t.S(); window.__t.hand(["く","ま"].concat(["あ","い","う","え","お","か","き","け"])); S.word = S.hand.map(function(t){ return t.id; });
      var K = window.__kotodama; return null; }""")
    A.evaluate("() => { var S = window.__t.S(); S.phase = 'choose'; }")
    A.evaluate("() => window.__t.opts([window.__kotodama.EMB.get('くま')[0]], 'くま', false)"); A.locator("#opts .opt").first.click(); until(A, "() => window.__t.S().phase === 'made'"); A.wait_for_timeout(200)
    ok(S(A, "S.carry") == [None, None] and A.evaluate("() => document.getElementById('pk').children.length") == 2 and A.inner_text("#pk").strip() == "", "手札を10個ぜんぶ言葉に使った時：ポケットは空のまま次へ", S(A, "S.carry"))
    nxt(A)
    ok(S(A, PK) == [None, None] and S(A, "S.hand.length") == 10, "そのあとの2体目は、新しい10個だけ", S(A, PK))
    A.context.close()

    print("5. 持ってきた文字と、手札の文字を入れかえる（2体目）")
    A = device(); A.click("#bStart"); A.wait_for_timeout(250); hand(A); make(A, "くま"); nxt(A); hand(A, HAND, ["ん", "ー"])
    drag(A, htile(A, 9), pslot(0))
    t12 = sorted(S(A, "S.hand.concat(S.pk.filter(function(t){ return t && S.hand.indexOf(t) < 0; })).map(function(t){ return t.b; })"))
    ok(S(A, PK) == ["る", "ー"] and S(A, HB) == "くまかみいぬとりさん" and len(t12) == 12, "手札の「る」を、持ってきた「ん」の上に引っぱる：入れかわる（「ん」が手札のそのますへ）", [S(A, PK), S(A, HB)])
    drag(A, pslot(1), htile(A, 0))
    ok(S(A, PK) == ["る", "く"] and S(A, HB) == "ーまかみいぬとりさん", "持ってきた「ー」を、手札の「く」の上に引っぱる：入れかわる", [S(A, PK), S(A, HB)])
    hand(A, HAND, ["ん", None]); drag(A, htile(A, 9), pslot(1)); drag(A, pslot(0), htile(A, 9))
    ok(S(A, PK) == [None, "る"] and S(A, HB) == "くまかみいぬとりさん" and S(A, "S.hand.indexOf(S.pk[1])") == -1, "持ってきた文字を、手札の空いて見えるますへ引っぱる：そこに入る", [S(A, PK), S(A, HB)])
    make(A, "いぬ"); A.wait_for_timeout(600)
    c = S(A, "S.carry") or [None, None]
    ok(c[1] == "る" and c[0] in "くまかみとりさん", "入れかえたあとも、札ができた時にポケットに残っている文字が次へ行く", c)
    ok(not A.errs, "エラーなし（5）", A.errs); A.context.close()

    print("5b. ポケットの文字を、手札の空いたますに置く → 引き直しで入れかわる（v0.61）")
    A = device(); A.click("#bStart"); A.wait_for_timeout(250); hand(A); make(A, "くま"); nxt(A); hand(A, "あかきしたつはまりー", ["さ", "い"])
    for ch in "かき": A.locator("#hand .tile", has_text=ch).first.click(force=True); A.wait_for_timeout(30)
    a = center(A, pslot(1)); z = center(A, htile(A, 3))   # 空いたます（2・3番目）があるのに、文字のある4番目「し」の上まで引っぱる
    A.mouse.move(a[0], a[1]); A.mouse.down(); A.mouse.move(a[0] + 4, a[1] - 14, steps=3); A.mouse.move(z[0], z[1], steps=8); A.wait_for_timeout(80)
    lit = A.evaluate("() => Array.from(document.querySelectorAll('#hand > *')).map(function(c){ return c.classList.contains('back') ? 'B' : c.classList.contains('over') ? 'O' : '-'; }).join('')")
    A.mouse.up(); A.wait_for_timeout(120)
    ok(lit == "--B-------" and S(A, HB)[2] == "い" and S(A, HB)[3] == "し" and S(A, PK)[0] == "さ" and A.locator(pslot(1)).get_attribute("class").startswith("slot"),
       "持ってきた「い」を手札へ引っぱる：近くの空いたますが光り、そこに入る（文字のあるますの上ではなしても、入れかわらない）", [lit, S(A, HB), S(A, PK)])
    ids = S(A, "S.hand.map(function(t){ return t.id; })")
    A.click("#bRedraw"); A.wait_for_timeout(100); lab = [A.inner_text("#hcnt"), A.inner_text("#bRedraw")]
    A.click("#bRedraw"); A.wait_for_timeout(150); after = S(A, "S.hand.map(function(t){ return {b:t.b, id:t.id}; })")
    ok(lab == ["のこす 2個", "9個を引き直す"] and after[2]["id"] != ids[2] and after[2]["b"] != "い" and after[1]["id"] == ids[1] and A.inner_text("#msg").strip() == "2個のこして引き直した" and A.locator(pslot(0)).inner_text() == "さ" and "".join(A.locator("#word .tile").all_inner_texts()) == "かき",
       "引き直し：「のこす 2個」（言葉の欄の2個）・「9個を引き直す」。手札に置いた「い」は入れかわる。ポケットの「さ」と、言葉の欄の文字はそのまま", [lab, after[2], A.inner_text("#msg")])
    A.locator("#word .tile").nth(1).click(force=True); A.wait_for_timeout(80)
    ok(S(A, PK) == ["さ", "き"] and "".join(A.locator("#word .tile").all_inner_texts()) == "か", "空いたますをゆずった文字（き）を言葉の欄からもどすと、あいたポケットのますに入る", S(A, PK))
    hand(A, "あかきしたつはまりー", ["さ", "い"]); drag(A, pslot(1), htile(A, 3))
    ok(S(A, PK) == ["さ", "し"] and S(A, HB)[3] == "い", "空いたますが1つもない時は、今までどおり、はなした所の文字と入れかわる", [S(A, PK), S(A, HB)])
    hand(A, "あかきしたつはまりー", [None, None]); drag(A, htile(A, 9), pslot(0)); a = center(A, pslot(0)); z = center(A, htile(A, 0))
    A.mouse.move(a[0], a[1]); A.mouse.down(); A.mouse.move(a[0] + 4, a[1] - 14, steps=3); A.mouse.move(z[0], z[1], steps=8); A.wait_for_timeout(80)
    lit = A.evaluate("() => Array.from(document.querySelectorAll('#hand > *')).map(function(c){ return c.classList.contains('back') ? 'B' : c.classList.contains('over') ? 'O' : '-'; }).join('')")
    A.mouse.up(); A.wait_for_timeout(120)
    ok(lit == "---------B" and S(A, PK) == [None, None] and S(A, HB) == "あかきしたつはまりー", "その回に手札から入れた文字は、どこではなしても自分のますにもどる（そのますが光る）", [lit, S(A, PK)])
    # 札ができてすぐ次へ進み、すぐポケットの札をつかんでも、落ちない（入る絵の後かたづけが、次の回の画面を描き直さない）
    hand(A, HAND, ["ん", "ー"]); make(A, "いぬ"); A.click("#bSubmit"); until(A, "() => window.__t.S().phase === 'edit'")
    vis = A.evaluate("() => Array.from(document.querySelectorAll('#pk > *')).map(function(c){ return getComputedStyle(c).visibility; }).join(',')")
    a = center(A, pslot(0)); A.mouse.move(a[0], a[1]); A.mouse.down(); A.mouse.move(a[0] + 4, a[1] - 14, steps=3); A.wait_for_timeout(600)
    held = A.evaluate("() => document.querySelectorAll('.tile.ghost').length"); z = center(A, "#word"); A.mouse.move(z[0], z[1], steps=6); A.wait_for_timeout(60); A.mouse.up(); A.wait_for_timeout(120)
    ok(vis == "visible,visible" and held == 1 and S(A, "S.word.length") == 1 and "".join(A.locator("#word .tile").all_inner_texts()) == "ん", "札ができてすぐ次へ進んでも、ポケットの文字はすぐ見えて、つかんだ文字は落ちない", [vis, held, S(A, "S.word.length")])
    ok(not A.errs, "エラーなし（5b）", A.errs); A.context.close()

    print("6. CPUも同じ決まり")
    A = device(); A.reload(); A.wait_for_timeout(700)   # 開き直して、大きな図鑑のある本番と同じ形でCPUを動かす
    r = A.evaluate("""() => { var K = window.__kotodama, pool = K.cpuPool(), bad = 0, cap = 0, n2 = 0, N = 2000, stay = 0, stayN = 0;
      for (var i = 0; i < N; i++){ var pk = K.deal(2), t = K.deal(10, pk), first = K.cpuPick(t.concat(pk), {}, pool, true), r = K.cpuRedraw(t, first, pk);
        var c = {}; r.concat(pk).forEach(function(x){ c[x] = (c[x] || 0) + 1; }); Object.keys(c).forEach(function(k){ if (c[k] > (k === "ー" ? 1 : 2)) cap++; });
        if (r.length !== 10) bad++;
        var f = K.cpuPick(r.concat(pk), {}, pool); if (!f) continue;
        var nx = K.cpuCarry(r, pk, f); if (nx.length > 2) bad++; if (nx.length === 2) n2++;
        var left = r.concat(pk);
        nx.forEach(function(x){ var j = left.indexOf(x); if (j < 0) bad++; else left.splice(j, 1); });
      }
      return {bad:bad, cap:cap, n2:n2}; }""")
    ok(r["bad"] == 0 and r["cap"] == 0 and r["n2"] > 1900, "CPUを2000回：引き直しでポケットの文字を数に入れる（同じ文字2個まで）。次へ持っていくのは、手もとの文字から2個まで", r)
    r = A.evaluate("""() => { var a = 0, n3 = 0; for (var i = 0; i < 1500; i++){ var t = window.__kotodama.cpuTeam(true); if (t.length === 3) n3++; a += t.reduce(function(s, f){ return s + f.total; }, 0); } return {n3:n3, mean:Math.round(a / 1500)}; }""")
    ok(r["n3"] == 1500 and 1800 < r["mean"] < 3000, "CPUは3体を作る（1500回。3体の合計の平均 %d）" % r["mean"], r)
    A.context.close()

    print("7. 友だち対戦：開き直しても、ポケットの中身は消えない")
    P1 = device(390, 760); P1.evaluate("() => window.__t.times(99000, 99000, 99000)"); P1.click("#bFriend")
    until(P1, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
    code = P1.inner_text("#rUrl").strip().split("?r=")[-1]
    P2 = device(390, 760, PAGE + "?r=" + code)
    until(P2, "() => document.getElementById('bJoin') && document.getElementById('bJoin').offsetParent !== null", 6000); P2.click("#bJoin")
    okb = until(P1, "() => document.querySelector('.scr.on').id === 'sBuild'", 15000) and until(P2, "() => document.querySelector('.scr.on').id === 'sBuild'", 15000)
    ok(okb, "友だち対戦が始まる", [P1.evaluate("() => document.querySelector('.scr.on').id"), P2.evaluate("() => document.querySelector('.scr.on').id")])
    if okb:
        hand(P1); drag(P1, htile(P1, 9), pslot(0)); P1.wait_for_timeout(300)
        P1.reload(); P1.wait_for_timeout(900); P1.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }")
        if P1.locator("#bJoin").is_visible(): P1.click("#bJoin")
        back = until(P1, "() => { var S = window.__t.S(); return S && S.net && S.phase === 'edit' && S.hand.length === 10; }", 8000)
        ok(back and S(P1, PK) == ["る", None] and S(P1, "S.hand.indexOf(S.pk[0])") == 9 and S(P1, HB) == HAND and P1.locator(htile(P1, 9)).get_attribute("class") == "slot",
           "作っている途中で開き直す：ポケットの「る」も、手札の空いたますも、そのまま", [back, S(P1, PK) if back else None])
        if back:
            make(P1, "くま"); P1.wait_for_timeout(700); c = S(P1, "S.carry")
            ok(c[0] == "る" and c[1] in "かみいぬとりさ", "札ができた：「る」はそのまま、もう1ますに使わなかった文字が入る", c)
            P1.reload(); P1.wait_for_timeout(900); P1.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }")
            if P1.locator("#bJoin").is_visible(): P1.click("#bJoin")
            back = until(P1, "() => { var S = window.__t.S(); return S && S.net && S.phase === 'made' && S.fighters.length === 1; }", 8000)
            ok(back and S(P1, "S.carry") == c and P1.inner_text("#pk").replace("\n", "") == "".join(c), "できた札の画面で開き直す：次へ持っていく2個は同じ", [back, S(P1, "S.carry") if back else None, c])
            if back:
                nxt(P1)
                ok(S(P1, "S.round") == 2 and S(P1, PK) == c and S(P1, "S.hand.length") == 10, "開き直したあとの2体目に、その2個がある", S(P1, PK))
        ok(S(P2, PK) == [None, None], "相手のポケットには関係しない（自分の分だけ）", S(P2, PK))
    ok(not P1.errs and not P2.errs, "エラーなし（7）", [P1.errs, P2.errs])
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
