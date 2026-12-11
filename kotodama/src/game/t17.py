# すご単語：6文字以上の札が決まったら受付係に知らせる。ホームのボタンから一覧を見られる。数値は出さない（v0.38。v0.39 で入口を右上のアイコンに変えた）
# 先に: node ../sim/daiyaku.js 8787 ／ python3 build.py
import json, re, urllib.request
from playwright.sync_api import sync_playwright
BASE = "http://127.0.0.1:8787"
def ctl(p, o=None): return json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/ctl/" + p, data=json.dumps(o or {}).encode(), method="POST")).read())
def state(): return json.loads(urllib.request.urlopen(BASE + "/ctl/state").read())
def sugo(): return ([x for x in state()["book"]["sheets"] if x["name"] == "すご単語"] or [{"rows": []}])[0]["rows"]
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)))
ctl("reset"); ctl("prop", {"ANTHROPIC_API_KEY": state()["key"]})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    cx = b.new_context(viewport={"width": 390, "height": 740}); K = cx.new_page(); errs = []
    K.on("pageerror", lambda e: errs.append(str(e)))
    posts = []
    K.on("request", lambda r: posts.append(r.post_data) if r.method == "POST" and r.post_data and '"feat"' in r.post_data else None)
    K.goto("file:///home/claude/game/test/index.html"); K.wait_for_timeout(1500)
    # ホーム：ボタンが出ていて、ほかの部品に重ならない（2つの画面の大きさで）
    def boxes():   # 文字は、文字そのものの広さで測る（タイトルの行は横いっぱいの箱なので）
        return K.evaluate("""() => { const R = (id, el) => { const r = el.getBoundingClientRect(); return {id, x:r.left, y:r.top, r:r.right, b:r.bottom}; };
          const T = (id, el) => { const g = document.createRange(); g.selectNodeContents(el); const r = g.getBoundingClientRect(); return {id, x:r.left, y:r.top, r:r.right, b:r.bottom}; };
          const bs = ["bWall","bStart","bFriend","aiStat","tHow"].map(id => R(id, document.getElementById(id))); bs.push(R("ver", document.querySelector(".ver")));
          document.querySelectorAll(".logo span").forEach((e, i) => bs.push(T("logo" + (i + 1), e))); bs.push(T("lead", document.querySelector(".lead"))); bs.push(T("eyebrow", document.querySelector(".eyebrow"))); return bs; }""")
    def clash(bs, w, h):   # 「すご単」のアイコンが、ほかの部品や文字に重ならないか・画面からはみ出さないか
        a = bs[0]; bad = [x["id"] for x in bs[:6] if x["x"] < -0.5 or x["y"] < -0.5 or x["r"] > w + 0.5 or x["b"] > h + 0.5]
        for c in bs[1:]:
            if a["x"] < c["r"] - 0.5 and c["x"] < a["r"] - 0.5 and a["y"] < c["b"] - 0.5 and c["y"] < a["b"] - 0.5: bad.append(a["id"] + "×" + c["id"])
        return bad
    ok(K.is_visible("#bWall") and "すご単" in K.inner_text("#bWall") and K.evaluate("() => { const r = document.getElementById('bWall').getBoundingClientRect(); return r.width >= 60 && r.height >= 60 && r.left > innerWidth / 2 && r.top < innerHeight / 4; }"), "ホームの右上に「すご単」の押せるアイコンがある（60px以上）：" + K.inner_text("#bWall").replace("\n", " "))
    ok(K.locator(".tl-btns .btn").count() == 2, "対戦のボタンの段には、対戦の2つだけ")
    cs = {}
    for (w, h) in ((390, 740), (375, 548), (320, 568), (360, 640), (393, 852), (430, 932)):
        K.set_viewport_size({"width": w, "height": h}); K.wait_for_timeout(150); c = clash(boxes(), w, h)
        if c: cs["%dx%d" % (w, h)] = c
    K.set_viewport_size({"width": 390, "height": 740}); K.wait_for_timeout(200)
    ok(not cs, "アイコンは、タイトルの文字にもほかの部品にも重ならず、はみ出さない（6つの画面の大きさ）", cs)
    # はじめは一覧が空
    K.click("#bWall"); K.wait_for_timeout(900)
    ok(K.is_visible("#sWall") and "まだ1つもない" in K.inner_text("#wMsg") and K.locator("#wList .wr").count() == 0, "まだだれも作っていないときは「まだ1つもない」と出る", K.inner_text("#wMsg"))
    K.click("#bWallBack"); K.wait_for_timeout(200)
    ok(K.is_visible("#sTitle"), "「タイトルへ」でホームにもどる")
    K.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }")
    K.click("#bStart"); K.wait_for_timeout(500)
    S = lambda expr: K.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    def word(tiles, w, pills=()):
        K.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in w: K.locator("#hand .tile:not(.used)", has_text=ch).first.click(force=True); K.wait_for_timeout(60)
        for ch in pills: K.locator("#word .pill", has_text=ch).first.click(); K.wait_for_timeout(60)
        K.click("#bSubmit")
    def wait(phase, ms=9000):
        for _ in range(ms // 50):
            if S("S.phase") == phase: return True
            K.wait_for_timeout(50)
        return False
    # 1体目：まほうつかい（手書きの図鑑。6文字）
    word("まほうつかいあえきく", "まほうつかい"); wait("made")
    if S("S.phase") == "choose": K.locator("#opts .opt", has_text="魔法使い").first.click(); wait("made")
    ok(S("S.fighters.length === 1 && S.fighters[0].name") == "魔法使い" and "6文字" in K.inner_text("#msg") and "すご単語" in K.inner_text("#msg"), "6文字の札ができると「✨ 6文字！ すご単語だ」と出る：" + K.inner_text("#msg"), S("S.fighters.map(f => f.name)"))
    ok(len(sugo()) <= 1, "札を見ている間は、まだ知らせない（「ちがう言葉だった？」で変わるかもしれないので）", sugo())
    K.click("#bSubmit"); wait("edit"); K.wait_for_timeout(900)
    r1 = sugo()
    ok(len(r1) == 2 and r1[1][0] == "まほうつかい" and r1[1][1] == "魔法使い" and r1[1][3] == 6 and r1[1][4] == 1, "次へ進むと、受付係の「すご単語」に1行できる（読み・表記・文字数・回数だけ）", r1)
    # 2体目：ふらんすじん（AIが答える言葉。6文字）
    word("ふらんすしんあいえお", "ふらんすしん", pills=("じ",)); wait("made")
    if S("S.phase") == "choose": K.locator("#opts .opt", has_text="フランス人").first.click(); wait("made")
    ok(S("S.fighters.length === 2 && S.fighters[1].name") == "フランス人" and "すご単語" in K.inner_text("#msg"), "AIが答えた6文字の言葉でも同じ：" + K.inner_text("#msg"), [S("S.phase"), S("S.fighters.map(f => f.name)"), S("S.word.map(t => t.b)")])
    K.click("#bSubmit"); wait("edit"); K.wait_for_timeout(900)
    # 3体目：かみ（2文字）→ すご単語ではない
    word("かみあいうえおきくけ", "かみ"); wait("choose")
    K.locator("#opts .opt").first.click(); wait("made")
    ok("すご単語" not in K.inner_text("#msg"), "2文字の札では出ない")
    K.click("#bSubmit"); K.wait_for_timeout(1200)
    r3 = sugo()
    ok(K.is_visible("#sBattle") and len(r3) == 3 and r3[2][1] == "フランス人" and r3[2][2] == "🧑" and r3[1][4] == 1, "対戦が始まっても、同じ札を二重に知らせない。短い言葉とCPUの札は知らせない（ぜんぶで2行）", r3)
    sent = [json.loads(x) for x in posts]
    ok(len(sent) == 2 and all(sorted(k for k in x.keys()) == ["c", "name", "op", "r"] for x in sent), "知らせるのは、読みと表記だけ（数値は送らない）：%d回" % len(sent), sent)
    # 一覧を見る
    K.goto("file:///home/claude/game/test/index.html"); K.wait_for_timeout(1200)
    K.click("#bWall"); K.wait_for_timeout(1200)
    rows = K.locator("#wList .wr").all_inner_texts(); heads = K.locator("#wList .wh").all_inner_texts()
    ok(len(rows) == 2 and heads == ["6文字"] and any("魔法使い" in r and "まほうつかい" in r for r in rows) and any("フランス人" in r and "ふらんすじん" in r and "🧑" in r for r in rows), "一覧に2つ出る（文字数ごとの見出し・絵文字・表記・読み）：" + " ／ ".join(r.replace("\n", " ") for r in rows), [heads, rows])
    ok(len(rows) == 2 and "フランス人" in rows[0], "同じ文字数なら、新しいものが上")
    ok(not any(re.search(r"\d", r) for r in rows) and "HP" not in K.inner_text("#sWall") and "攻撃" not in K.inner_text("#sWall"), "一覧に数値は出ない（HPも攻撃も回数も）", rows)
    ok(K.inner_text("#wCnt") == "いま 2こ" and K.inner_text("#wMsg") == "", "「いま 2こ」と出る", [K.inner_text("#wCnt"), K.inner_text("#wMsg")])
    emo = K.locator("#wList .wr .we").all_inner_texts()
    ok(len(emo) == 2 and all(e.strip() for e in emo), "図鑑の言葉は、図鑑の絵文字が出る：" + " ".join(emo), emo)
    fam = K.evaluate("""() => [".wr .wnm", ".wr .wy", "#bWallBack"].map(q => { const c = getComputedStyle(document.querySelector(q)); return [c.fontFamily.split(",")[0].replace(/["']/g, "").trim(), c.whiteSpace]; })""")
    ok(all(f[0] == "Zen Maru Gothic" for f in fam) and fam[0][1] == "normal", "一覧の言葉は、ふつうの文字の形（札の名前と同じ）で出る。題の太い飾り文字にならない", fam)
    cls = K.evaluate("""() => { const mine = new Set(); document.querySelectorAll("#sWall *, #bWall, #bWall *").forEach(e => e.classList.forEach(c => mine.add(c))); const other = new Set(); document.querySelectorAll("body *").forEach(e => { if (!e.closest("#sWall") && !e.closest("#bWall")) e.classList.forEach(c => other.add(c)); }); return [...mine].filter(c => other.has(c) && !["th", "tp", "msg", "btn"].includes(c)); }""")
    ok(not cls, "すご単語の部品の名前が、ほかの画面の部品の名前とぶつかっていない", cls)
    K.screenshot(path="shots/t17_wall.png")
    # つながらないとき：前に見たものを出す
    K.click("#bWallBack"); cx.set_offline(True); K.click("#bWall"); K.wait_for_timeout(1500)
    ok(K.locator("#wList .wr").count() == 2 and "前に見たとき" in K.inner_text("#wMsg"), "つながらないときは、前に見たときのものを出す：" + K.inner_text("#wMsg"))
    cx.set_offline(False)
    # 変なものが返ってきても、そのまま出さない
    K.evaluate("""() => { localStorage.setItem("kotodama.wall.v1", JSON.stringify([{r:"まほうつかい", name:"<img src=x onerror=alert(1)>", emoji:"<b>", t:5}, {r:"かみ", name:"神", emoji:"🙏", t:9}, {r:"まほうつかい", name:"魔法使い", emoji:"", t:1, hp:999}, 5, null])); }""")
    K.click("#bWallBack"); cx.set_offline(True); K.click("#bWall"); K.wait_for_timeout(1500); cx.set_offline(False)
    ok(K.locator("#wList .wr").count() == 2 and K.locator("#wList img").count() == 0 and "神" not in K.inner_text("#wList") and "999" not in K.inner_text("#wList"), "覚えていた一覧に変なものがまじっても、文字として出すだけ。短い言葉や数値は出さない", K.inner_text("#wList"))
    ok(not errs, "エラーなし", errs)
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
