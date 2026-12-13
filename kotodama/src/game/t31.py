# v0.72：受付係が持っている言葉（みんなが見つけた言葉）は、大きな図鑑にある読みでも、どのスマホでも最初から候補に出る
#   2026-12-13 まさちゃんの決まり：「ほかのをさがすで出てきたものは、その瞬間に記録して、次同じ言葉を入れたときに、もっかい探さなくても予め候補にはいってるべき」
#   本物で起きた形：さたん が、図鑑の ミスター・サタン だけになって、受付係が前から持っていた サタン がかくれていた
# 先に: node ../sim/daiyaku.js 8787 ／ python3 build.py
import json, time, urllib.request
from playwright.sync_api import sync_playwright
BASE = "http://127.0.0.1:8787"
def ctl(p, o=None): return json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/ctl/" + p, data=json.dumps(o or {}).encode(), method="POST")).read())
def state(): return json.loads(urllib.request.urlopen(BASE + "/ctl/state").read())
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:400]))
ais = lambda r: [a for a in state()["ai"] if a["r"] == r]
def add(yomi, name, emoji="🧪", genre="そのた", hp=50, atk=50, note="検査用", gloss="検査の言葉"):   # 受付係の図鑑に、1行足す（人が手で足す・だれかが前に見つけていた、のまね）
    ctl("append", {"sheet": "図鑑", "row": [yomi, name, emoji, genre, hp, atk, note, gloss, "2026-12-13", "検査"]})
ctl("reset"); ctl("prop", {"ANTHROPIC_API_KEY": state()["key"]})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    def device(w=390, h=760, nodump=False, cx=None):
        cx = cx or b.new_context(viewport={"width": w, "height": h}); K = cx.new_page(); K.errs = []
        K.on("pageerror", lambda e: K.errs.append(str(e)))
        if nodump: K.route("**/exec?op=dump*", lambda r: r.abort())
        K.goto("file:///home/claude/game/test/index.html"); K.wait_for_timeout(300)
        K.evaluate("() => { window.__t.gm(0); window.__t.times(99000, 99000, 99000); }")
        return K
    def S(K, expr): return K.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    def word(K, tiles, wd):
        K.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in wd: K.locator("#hand .tile", has_text=ch).first.click(force=True); K.wait_for_timeout(40)
        K.click("#bSubmit")
    def wait(K, phase, ms=9000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            if S(K, "S.phase") == phase: return True
            K.wait_for_timeout(40)
        return False
    def ex(K, r): return K.evaluate("r => window.__kotodama.extraOf(r).map(e => e.name)", r)
    def exwait(K, r, k, ms=6000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            if len(ex(K, r)) >= k: return True
            K.wait_for_timeout(60)
        return False
    names = lambda K: [o.split("\n")[1] for o in K.locator("#opts .opt").all_inner_texts()]
    big = lambda K: K.evaluate("() => { const c = document.querySelector('#cardwrap .card'); return c && !document.getElementById('cardwrap').hidden ? c.querySelector('.nm').textContent : null; }")

    # --- 1. 1台目：さたん は図鑑の1つだけ → さがす → サタンをえらぶ（ここで受付係の図鑑に サタン・左端 が入る）---
    A = device(); A.wait_for_timeout(900)
    ok(ex(A, "さたん") == [], "はじめは、受付係に さたん の言葉はない")
    A.click("#bStart"); A.wait_for_timeout(400)
    word(A, "さたんあいうえおかき", "さたん"); wait(A, "made")
    ok(big(A) == "ミスター・サタン" and len(ais("さたん")) == 0, "1台目：さたん は、図鑑の ミスター・サタン がそのまま札になる", big(A))
    A.click("#bDeep"); wait(A, "choose")
    ok(names(A) == ["ミスター・サタン", "サタン", "左端"], "1台目：さがすと、サタン・左端 が出る", names(A))
    A.locator("#opts .opt", has_text="悪魔の王様").first.click(); wait(A, "made")

    # --- 2. 2台目（別のスマホ）：さがさなくても、最初から候補にある ---
    Bp = device()
    ok(exwait(Bp, "さたん", 2) and ex(Bp, "さたん") == ["サタン", "左端"], "★ 2台目：ページを開くと、受付係から サタン・左端 をもらっている", ex(Bp, "さたん"))
    Bp.click("#bStart"); Bp.wait_for_timeout(400)
    t0 = time.time(); word(Bp, "さたんあいうえおかき", "さたん"); got = wait(Bp, "choose", 2000); dt = time.time() - t0
    ok(got and names(Bp) == ["ミスター・サタン", "サタン", "左端"], "★ 2台目：さたん を出すと、すぐ3つの候補が出る（図鑑の言葉が先）", [S(Bp, "S.phase"), names(Bp) if got else None])
    ok(len(ais("さたん")) == 1 and dt < 2.0, "2台目は、AIを呼ばない（呼んだのは1台目の1回だけ）。待たない", [len(ais("さたん")), round(dt, 2)])
    Bp.locator("#opts .opt", has_text="悪魔の王様").first.click(); wait(Bp, "made"); Bp.wait_for_timeout(150)
    ok(big(Bp) == "サタン" and S(Bp, "S.fighters[0].name") == "サタン", "2台目：サタンをえらぶと、サタンの札になる", big(Bp))
    fa, fb = S(A, "[S.fighters[0].hp, S.fighters[0].atk]"), S(Bp, "[S.fighters[0].hp, S.fighters[0].atk]")
    ok(fa == fb, "1台目と2台目で、同じ札（数字が同じ）")
    # 2体目：もう一度 さたん → えらぶ画面で「ほかのをさがす」を押しても、AIは呼ばれず、候補はそのまま
    Bp.click("#bSubmit"); wait(Bp, "edit"); word(Bp, "さたんあいうえおかき", "さたん"); wait(Bp, "choose", 2000)
    vis = Bp.is_visible("#bDeep")
    if vis: Bp.click("#bDeep"); Bp.wait_for_timeout(200); wait(Bp, "choose", 5000)
    ok(names(Bp) == ["ミスター・サタン", "サタン", "左端"] and len(ais("さたん")) == 1 and (not vis or "ふえた" not in Bp.inner_text("#msg") and "見つけた" not in Bp.inner_text("#msg")), "2台目：もう一度さがしても、ふえない（「ふえたぞ」と言わない）。AIも呼ばない", [vis, names(Bp), Bp.inner_text("#msg"), len(ais("さたん"))])

    # --- 3. 受付係の図鑑に、いろいろな行がある時 ---
    add("すだち", "酢橘", "🍋", "たべもの", 40, 30, "検査用", "図鑑の言葉の書き方ちがい")   # uke_skip.txt に書いてある → 出さない
    add("すだち", "検査すだち")
    add("さたん", "神", "😀", "もの", 5, 5, "ちがう数字", "図鑑にある表記")                    # 図鑑にある表記 → 図鑑の札になる
    add("こーひー", "検査珈琲")                                                             # のばす音の読み
    add("ぬぬぬ", "検査ぬ")                                                                 # 図鑑にない読み → 覚えない
    add("さたん", "ミスター・サタン", "😀", "もの", 5, 5, "ちがう数字", "図鑑と同じ表記")          # 図鑑と同じ読み・同じ表記 → 図鑑の札のまま
    C = device()
    ok(exwait(C, "すだち", 1) and ex(C, "すだち") == ["検査すだち"], "★ 書き方ちがい（すだち|酢橘）は出さない。ほかの言葉は出す", ex(C, "すだち"))
    ok(ex(C, "こおひい") == ["検査珈琲"] and ex(C, "こーひー") == ["検査珈琲"], "のばす音：こおひい と打っても、こーひー の言葉が出る", [ex(C, "こおひい"), ex(C, "こーひー")])
    same = C.evaluate("() => { const K = window.__kotodama, z = K.knownOf('かみ').find(e => e.name === '神'), x = K.extraOf('さたん').find(e => e.name === '神'); return !!z && !!x && x.hp === z.hp && x.atk === z.atk && x.emoji === z.emoji && x.g === z.g; }")
    ok(same, "図鑑にある表記（神）は、受付係の行の数字ではなく、図鑑の札になる")
    ok(ex(C, "ぬぬぬ") == [] and "ぬぬぬ" not in C.evaluate("() => localStorage.getItem('kotodama.extra.v1') || ''"), "図鑑にない読みは、覚えない（出した時に、今までどおり受付係に聞く）")
    C.click("#bStart"); C.wait_for_timeout(400)
    C.evaluate("a => window.__t.hand(a)", list("すたちあいうえおかき"))
    for ch in "すたち": C.locator("#hand .tile", has_text=ch).first.click(force=True); C.wait_for_timeout(40)
    C.locator("#word .pill", has_text="だ").first.click(); C.wait_for_timeout(60); C.click("#bSubmit"); wait(C, "choose", 2000)
    ok(S(C, "S.phase") == "choose" and names(C) == ["すだち", "巣立ち", "検査すだち"], "★ すだち：図鑑の2つ（すだち・巣立ち）と、受付係の言葉（酢橘はない）", [S(C, "S.phase"), names(C) if S(C, "S.phase") == "choose" else None])
    C.locator("#opts .opt", has_text="検査すだち").first.click(); wait(C, "made"); C.wait_for_timeout(100)
    ok(big(C) == "検査すだち", "受付係の言葉をえらぶと、その札になる", big(C))
    C.click("#bSubmit"); wait(C, "edit"); word(C, "こおひいあうえかきく", "こおひい"); wait(C, "choose", 2000)
    ok(S(C, "S.phase") == "choose" and names(C) == ["コーヒー", "検査珈琲"], "こおひい：図鑑の コーヒー と、受付係の言葉", [S(C, "S.phase"), names(C) if S(C, "S.phase") == "choose" else None])
    C.locator("#opts .opt", has_text="検査珈琲").first.click(); wait(C, "made")
    C.click("#bSubmit"); wait(C, "edit"); word(C, "さたんあいうえおかき", "さたん"); wait(C, "choose", 2000)
    o = C.locator("#opts .opt").all_inner_texts()
    ok(names(C) == ["ミスター・サタン", "サタン", "左端", "神"] and o[0].startswith("🥊") and o[3].startswith("⛩") , "さたん：図鑑と同じ表記の行は、図鑑の札のまま（2枚にならない）。神は図鑑の神", o)
    ok(len(ais("すだち")) == 0 and len(ais("こおひい")) == 0 and len(ais("こーひー")) == 0 and len(ais("さたん")) == 1, "ここまで、AIを呼んだのは1台目の1回だけ")
    size = C.evaluate("() => (localStorage.getItem('kotodama.extra.v1') || '').length")
    ok(0 < size < 300000, "覚えた一覧は、端末に入っている（小さい）", size)
    ok(not A.errs and not Bp.errs and not C.errs, "ここまで、ページのエラーなし", [A.errs, Bp.errs, C.errs])

    # --- 4. 次に開いた時：受付係からもらえなくても、前に覚えた分を使う ---
    cx = C.context; C.close()
    C2 = device(nodump=True, cx=cx); C2.wait_for_timeout(900)
    ok(ex(C2, "さたん") == ["サタン", "左端", "神"] and ex(C2, "すだち") == ["検査すだち"], "★ 次に開いた時、一覧をもらえなくても、前に覚えた分が出る", [ex(C2, "さたん"), ex(C2, "すだち")])
    C2.click("#bStart"); C2.wait_for_timeout(400); word(C2, "さたんあいうえおかき", "さたん"); wait(C2, "choose", 2000)
    ok(names(C2) == ["ミスター・サタン", "サタン", "左端", "神"] and not C2.errs, "その分が、候補にも出る", names(C2) if S(C2, "S.phase") == "choose" else S(C2, "S.phase"))

    # --- 5. はじめて開いたスマホで、一覧をもらえなかった時：今までどおり（止まらない）---
    D = device(nodump=True); D.wait_for_timeout(900)
    ok(ex(D, "さたん") == [], "もらえなかったスマホには、まだない")
    D.click("#bStart"); D.wait_for_timeout(400); word(D, "さたんあいうえおかき", "さたん"); wait(D, "made", 3000)
    ok(big(D) == "ミスター・サタン" and D.is_visible("#bDeep") and not D.errs, "今までどおり、図鑑の1つが札になる（「ちがう言葉だった？」でさがせる）。エラーなし", [big(D), D.errs])
    D.click("#bDeep"); wait(D, "choose", 5000)
    ok(names(D) == ["ミスター・サタン", "サタン", "左端", "神"] and len(ais("さたん")) == 1, "さがせば出る（受付係がもう持っているので、AIは呼ばない）", [names(D) if S(D, "S.phase") == "choose" else S(D, "S.phase"), len(ais("さたん"))])

    # --- 6. 候補は8つまで。図鑑の言葉が先 ---
    for i in range(1, 9): add("さたん", "検査さたん%d" % i)
    for (w, h) in ((390, 760), (320, 568)):
        E = device(w, h); exwait(E, "さたん", 8)
        E.click("#bStart"); E.wait_for_timeout(400); word(E, "さたんあいうえおかき", "さたん"); wait(E, "choose", 2000)
        nm = names(E) if S(E, "S.phase") == "choose" else []
        fit = E.evaluate("() => { const o = [...document.querySelectorAll('#opts .opt')].map(e => e.getBoundingClientRect()), st = document.getElementById('opts').parentElement; const low = ['#pkrow', '#hand', '#acts', '#bDeep', '#bSet2'].map(q => document.querySelector(q)).filter(e => e && e.offsetParent !== null).map(e => e.getBoundingClientRect()).filter(r => r.height > 0); const maxB = Math.max(...o.map(r => r.bottom)); return document.documentElement.scrollWidth <= window.innerWidth && st.scrollHeight <= st.clientHeight + 1 && o.every(r => r.left >= 0 && r.right <= window.innerWidth + 0.5 && r.width > 60 && r.top >= 0) && maxB <= window.innerHeight && low.every(r => r.top >= maxB - 0.5); }")
        ok(len(nm) == 8 and nm[:4] == ["ミスター・サタン", "サタン", "左端", "神"], "%d×%d 候補は8つまで（図鑑の言葉が先、あとは受付係に入った順）" % (w, h), nm)
        ok(fit and not E.errs, "%d×%d 8つならんでも、はみ出さない・下のボタンや手札に重ならない" % (w, h), E.errs)
    b.close()
print("合計: ○ %d ／ × %d" % (n[0], n[1]))
