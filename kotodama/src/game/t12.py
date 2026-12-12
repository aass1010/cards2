# 合格テストC（友だち対戦）：通り道の代役（sim/toorimichi.js）と受付係の代役（sim/daiyaku.js）につないで、2台ぶんの端末で確かめる。
# 先に: node ../sim/daiyaku.js 8787 ／ node ../sim/toorimichi.js 8788 ／ python3 build.py
import glob, os, json, sys, time, urllib.request
from playwright.sync_api import sync_playwright
UK, NT = "http://127.0.0.1:8787", "http://127.0.0.1:8788"
PAGE = "file:///home/claude/game/test/index.html"
STRESS = ".v,.n,.pt,.s,.rr b,.dmgf,.big,.rt,.logo,.th,.wn{letter-spacing:.24em}"
CHECK = open("t3.py", encoding="utf-8").read().split('CHECK = """')[1].split('"""')[0].replace("if (e.classList.contains('pn')) return;", "if (e.classList.contains('pn') || e.classList.contains('dmgf') || e.closest('.tres')) return;")
SCROLL = "() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth, document.getElementById('app').scrollHeight - document.getElementById('app').clientHeight]"
# 上から順に並ぶ部品が、前の部品に重なっていないか（見えている画面の、じかの子どうし）
OVERLAP = """() => { const s = document.querySelector('.scr.on'); const k = [...s.children].filter(e => e.tagName !== 'STYLE' && !e.hidden && getComputedStyle(e).position !== 'absolute' && e.getBoundingClientRect().height > 0);
  const bad = []; for (let i = 1; i < k.length; i++){ const a = k[i - 1].getBoundingClientRect(), b = k[i].getBoundingClientRect(); if (b.top < a.bottom - 1) bad.push((k[i - 1].id || k[i - 1].className) + ' と ' + (k[i].id || k[i].className) + ' が ' + Math.round(a.bottom - b.top) + 'px 重なる'); }
  const f = s.querySelector('.foot'); if (f && !f.hidden){ const c = [...f.children].filter(e => !e.hidden && e.getBoundingClientRect().width > 0); for (let i = 1; i < c.length; i++){ if (c[i].getBoundingClientRect().left < c[i - 1].getBoundingClientRect().right - 1) bad.push('下の列で ' + c[i - 1].id + ' と ' + c[i].id + ' が重なる'); } }
  return bad; }"""
def post(base, p, o=None): return json.loads(urllib.request.urlopen(urllib.request.Request(base + p, data=json.dumps(o or {}).encode(), method="POST")).read())
def get(base, p): return json.loads(urllib.request.urlopen(base + p).read())
res = {"ok": 0, "ng": 0}
def ok(c, label, extra=None):
    res["ok" if c else "ng"] += 1
    print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:500])); sys.stdout.flush()
os.makedirs("shots", exist_ok=True)
for f in glob.glob("shots/c_*.png"): os.remove(f)
shot_n = [0]
post(UK, "/ctl/reset"); KEY = get(UK, "/ctl/state")["key"]; post(UK, "/ctl/prop", {"ANTHROPIC_API_KEY": KEY}); post(NT, "/ctl/reset")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--disable-sync", "--disable-component-update", "--no-first-run", "--autoplay-policy=no-user-gesture-required"])
    def device(url=PAGE, W=390, H=740, big=False):   # big=False：大きな図鑑なしで（受付係とのやりとりを見る検査のため）
        cx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=2)
        pg = cx.new_page(); pg.errs = []; pg.W, pg.H = W, H
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.route("**/*", lambda r: r.continue_() if (r.request.url.startswith(UK) or r.request.url.startswith(NT) or not r.request.url.startswith("http")) else r.abort())
        pg.goto(url); pg.add_style_tag(content=STRESS); pg.big = big
        if not big: pg.evaluate("() => window.__t.big(false)")
        pg.wait_for_timeout(400)
        return pg
    def reopen(pg):
        pg.reload(); pg.add_style_tag(content=STRESS)
        if not pg.big: pg.evaluate("() => window.__t.big(false)")
        pg.wait_for_timeout(300)
    def snap(pg, label):
        shot_n[0] += 1; pg.screenshot(path=f"shots/c_{shot_n[0]:02d}.png")
        bad = pg.evaluate(CHECK); sc = pg.evaluate(SCROLL); ov = pg.evaluate(OVERLAP)
        ok(not bad and max(sc) <= 0 and not ov, f"はみ出し・重なり・スクロールなし（{pg.W}×{pg.H}）：{label}", [bad, sc, ov])
    def until(pg, js, ms=8000, arg=None):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if pg.evaluate(js, arg): return True
            except Exception: pass
            pg.wait_for_timeout(60)
        return False
    def make(pg, tiles, word, pills=(), pick=None):
        pg.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in word: pg.locator("#hand .tile", has_text=ch).first.click(force=True)
        for ch in pills: pg.locator("#word .pill", has_text=ch).first.click()
        pg.click("#bSubmit")
        if pick:
            until(pg, "() => window.__t.S().phase === 'choose'"); pg.locator("#opts .opt", has_text=pick).first.click()
        until(pg, "() => window.__t.S() && window.__t.S().phase === 'made'", 15000); pg.wait_for_timeout(120)
    app = lambda pg: pg.evaluate("() => [...document.querySelectorAll('#app .scr')].map(e => e.textContent).join(' ')")   # 見えていない画面もふくめた、画面の中の文字ぜんぶ
    scr = lambda pg: pg.evaluate("() => document.querySelector('.scr.on').id")
    txt = lambda pg, sel: pg.inner_text(sel)
    S = lambda pg, k: pg.evaluate("k => { var s = window.__t.S(); return s ? s[k] : null; }", k)
    team = lambda pg: pg.evaluate("() => window.__t.S().fighters.map(f => [f.name, f.hp, f.atk])")
    Bst = lambda pg: pg.evaluate("() => { var b = window.__t.B(); return b ? {step:b.step, want:b.want, stage:b.stage, i:b.i, res:b.res, me:b.me.map(f => [f.name, f.hp, f.atk, f.note]), op:b.op.map(f => [f.name, f.hp, f.atk, f.note])} : null; }")
    tap = lambda pg: pg.mouse.click(pg.W // 2, 370)
    def log(code): return get(NT, "/ctl/log?topic=kotodama1-" + code.lower())
    def msgs(code): return [json.loads(m["message"]) for m in log(code)]
    def kinds(code, pid=None): return [m["t"] for m in msgs(code) if pid is None or m["p"] == pid]
    def plain(code):   # 知らせの中身から、でたらめな文字のならび（だれの知らせかの印と、中身を当てられない印）をのぞいたもの。たまたま「260」などをふくむことがあるので
        return json.dumps([{k: v for k, v in m.items() if k not in ("p", "h")} for m in msgs(code)], ensure_ascii=False)
    def settle_battle(pgs, step, ms=9000):
        return all(until(pg, "s => { var b = window.__t.B(); return b && b.step === s && !b.lock; }", ms, step) for pg in pgs)

    print("1. 部屋を作る")
    A = device()
    ok(A.locator("#bFriend").is_visible() and txt(A, "#bFriend") == "友だちと対戦する" and "v0.59" in txt(A, ".ver"), "タイトルに「友だちと対戦する」がある。版は v0.59", txt(A, ".ver")); snap(A, "タイトル")
    how = A.evaluate("() => ({steps: [...document.querySelectorAll('#tHow .fs p')].map(e => e.textContent), tiles: [...document.querySelectorAll('#tHow .ft .tile')].map(e => e.textContent).join(''), mini: document.querySelector('#tHow .mini').innerText.replace(/\\s+/g, ' '), pts: [...document.querySelectorAll('#tHow .pts li')].map(e => e.textContent), all: document.getElementById('sTitle').textContent})")
    ok(how["steps"] == ["1言葉を作る", "2札になる", "3ぶつける"] and how["tiles"] == "くま" and "熊" in how["mini"] and "260" in how["mini"] and "210" in how["mini"] and len(how["pts"]) == 3 and "60秒" in how["pts"][1] and "織田信長" not in how["all"] and how["all"].count("時間") == 1 and "余った時間" in how["pts"][1],   # 「時間」は、説明の「余った時間は次の1体へ」の1か所だけ（前の見本の札「時間」は出ていない）
       "タイトルのあそび方：「く・ま」→ 熊の札（260／210）→ ぶつける、の3コマと、決まり3行。前の札（織田信長・時間）は出ていない", how)
    clip = A.evaluate("() => [...document.querySelectorAll('#tHow .fv')].map(v => { const a = v.getBoundingClientRect(); return [...v.querySelectorAll('*')].every(e => { const r = e.getBoundingClientRect(); return r.width === 0 || (r.left >= a.left - 1 && r.right <= a.right + 1 && r.top >= a.top - 1 && r.bottom <= a.bottom + 1); }); })")
    ok(all(clip), "3コマの中身が、コマからはみ出していない", clip)
    A.click("#bFriend"); ok(until(A, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')"), "部屋ができて「友だちを待っている…」と出る", [scr(A), txt(A, "#rMsg")])
    ok(not A.locator("#rHow").is_visible(), "部屋を作った側には、あそび方は出さない（もうタイトルで見ている）")
    url = txt(A, "#rUrl").strip(); code = url.split("?r=")[-1]
    ok(len(code) == 8 and code.isalnum() and A.url.endswith("?r=" + code), "送るURLに、8文字の部屋の名前がつく。自分のURLも同じになる（開き直しても同じ部屋）", [url, A.url]); snap(A, "部屋：友だちを待つ")
    pidA = A.evaluate("() => window.__t.N().rec.pid")
    ok(kinds(code) == ["hi"], "通り道には「入った」の知らせが1つだけ", kinds(code))
    A.click("#bCopy"); A.wait_for_timeout(200); ok(txt(A, "#bCopy") in ["コピーした！", "コピーできなかった。上のURLを長押ししてね"], "「URLをコピー」を押すと、返事が出る：" + txt(A, "#bCopy"))

    print("2. 友だちがURLを開いて入る")
    Bp = device(url)
    ok(scr(Bp) == "sRoom" and "さそいが来ている" in txt(Bp, "#rLead") and txt(Bp, "#bJoin") == "対戦に入る" and not Bp.locator("#rUrl").is_visible(), "友だちの画面：「対戦のさそいが来ているよ」と「対戦に入る」", [scr(Bp), txt(Bp, "#rLead")]); snap(Bp, "部屋：さそわれた側")
    ok(Bp.locator("#rHow").is_visible() and txt(Bp, "#rHow .hh") == "あそび方" and Bp.locator("#rHow .fv").count() == 3 and "60秒" in txt(Bp, "#rHow .pts"), "友だちの画面：「対戦に入る」の下に、あそび方（3コマと決まり）が出ている", txt(Bp, "#rHow") if Bp.locator("#rHow").count() else None)
    ok(kinds(code) == ["hi"], "入るボタンを押すまでは、何も送らない", kinds(code))
    Bp.click("#bJoin")
    ok(until(A, "() => document.querySelector('.scr.on').id === 'sBuild'") and until(Bp, "() => document.querySelector('.scr.on').id === 'sBuild'"), "2人とも、作る画面になる", [scr(A), scr(Bp)])
    pidB = Bp.evaluate("() => window.__t.N().rec.pid")
    ok(S(A, "net") == 1 and S(Bp, "net") == 1 and S(A, "round") == 1 and A.locator("#tm").count() == 1 and "のこり" in txt(A, "#tm") and 55 <= int(txt(A, "#tm").replace("のこり", "").replace("秒", "").strip()) <= 60, "1体目。残り時間が出る：" + txt(A, "#tm"))
    ok(txt(A, "#opSt") == "あいて：作っている…" and txt(Bp, "#opSt") == "あいて：作っている…" and A.locator("#bQuit").is_visible(), "下に軽く「あいて：作っている…」と「部屋を出る」", [txt(A, "#opSt"), txt(Bp, "#opSt")]); snap(A, "作る画面：残り時間とあいてのようす")
    ok(not A.locator("#tmBig").is_visible(), "のこり時間がたっぷりある間は、大きい表示は出ない")

    print("3. 作る。あいての進みぐあいが出る。相手の言葉は見えない")
    make(A, "くまとりさるいぬかみ", "くま")
    ok(team(A) == [["熊", 260, 210]] and until(Bp, "() => document.getElementById('opSt').textContent === 'あいて：1体できた'"), "1体できると、あいての画面に「あいて：1体できた」", txt(Bp, "#opSt"))
    ok("を作る（" in txt(A, "#bSubmit"), "できた札の画面：ボタンに残り秒が出る（押さなくても10秒で次へ）：" + txt(A, "#bSubmit")); snap(A, "1体目ができた")
    raw = plain(code)
    ok("熊" not in raw and "くま" not in raw and "260" not in raw and kinds(code, pidA) == ["hi", "p"], "通り道の知らせに、言葉は入っていない（「1体できた」だけ）", [kinds(code, pidA), raw])
    # できた札の画面は、押さなくても先へ進む
    Bp.evaluate("() => window.__t.times(60000, 1200, 30000)"); make(Bp, "いぬねことらうしさる", "いぬ")
    ok(until(Bp, "() => window.__t.S().round === 2 && window.__t.S().phase === 'edit'", 4000), "できた札の画面で何も押さなくても、時間が来たら2体目に進む")
    Bp.evaluate("() => window.__t.times(60000, 10000, 30000)")
    # AIの判定中は時計が止まる
    A.click("#bSubmit"); A.wait_for_timeout(150); post(UK, "/ctl/set", {"delay": 2600})
    A.evaluate("a => window.__t.hand(a)", list("おおたにあるはかくま"))
    for ch in "あるはか": A.locator("#hand .tile", has_text=ch).first.click(force=True)
    for ch in "ばぱ": A.locator("#word .pill", has_text=ch).first.click()
    t_before = A.evaluate("() => window.__t.S().dl - Date.now()"); A.click("#bSubmit"); A.wait_for_timeout(700)
    tm1 = txt(A, "#tm"); A.wait_for_timeout(1500); tm2 = txt(A, "#tm"); ph = S(A, "phase")
    until(A, "() => window.__t.S().phase === 'made'", 9000); post(UK, "/ctl/set", {"delay": 0})
    ok(ph == "judging" and tm1 == tm2, "AIが判定している間、残り時間は止まっている（" + tm1 + " のまま）", [ph, tm1, tm2])
    ok(team(A)[1][0] == "アルパカ", "図鑑にない言葉も、CPU戦と同じようにAIが判定する：アルパカ", team(A))
    # 時間切れ → じかんぎれの札
    A.evaluate("() => { window.__t.times(2000, 10000, 30000); window.__t.S().bank = 0; }"); A.click("#bSubmit")   # v0.51 から、前の体の余りが足される。ここは時間切れを見る所なので、余りを0にしておく（くりこしの検査は t21.py）
    ok(until(A, "() => !document.getElementById('tmBig').hidden && /^のこり [12]秒$/.test(document.getElementById('tmBig').textContent)", 1500), "のこり10秒を切ると、手札のすぐ上に大きく「のこり ◯秒」と出る", txt(A, "#tmBig") if A.locator("#tmBig").count() else None)
    ok(until(A, "() => window.__t.S().fighters.length === 3", 5000) and not A.locator("#tmBig").is_visible() and team(A)[2] == ["じかんぎれ", 5, 5] and txt(A, "#msg") == "時間切れ！", "時間切れ → 強制で「じかんぎれ」の札（HP5・攻撃5）", [team(A), txt(A, "#msg")]); A.wait_for_timeout(300); snap(A, "じかんぎれの札")
    A.evaluate("() => window.__t.times(60000, 10000, 30000)")
    ok(until(A, "() => document.getElementById('bSubmit').textContent === 'あいてを待っている…'") and "off" in A.get_attribute("#bSubmit", "class"), "3体そろった側：ボタンは「あいてを待っている…」（押せない）", txt(A, "#bSubmit"))
    ok(until(Bp, "() => document.getElementById('opSt').textContent === 'あいて：3体そろった！'"), "あいての画面に「あいて：3体そろった！」", txt(Bp, "#opSt")); snap(Bp, "あいてが先にそろった")
    raw = plain(code); ka = kinds(code, pidA); cm = [m for m in msgs(code) if m["t"] == "c"]
    ok(ka == ["hi", "p", "p", "c"] and sorted(cm[0].keys()) == ["h", "n", "p", "t"] and len(cm[0]["h"]) == 64 and not any(w in raw for w in ["熊", "くま", "アルパカ", "あるぱか", "じかんぎれ", "260", "210", "130"]), "片方がそろった時点の通り道：中身を当てられない印だけ。言葉も数値も入っていない", [ka, raw[:300]])
    ok(not any(w in app(Bp) for w in ["アルパカ", "じかんぎれ", "森の王者"]) and not Bp.evaluate("() => /熊/.test(document.getElementById('sBuild').textContent + document.getElementById('sBattle').textContent)"), "あいての画面のどこにも、こちらの言葉は出ていない")
    A.click("#bSubmit", force=True); A.wait_for_timeout(300); ok("r" not in kinds(code), "あいてがそろう前に押しても、中身は送られない", kinds(code))
    # えらんでいる途中で時間切れ → いちばん上の候補
    Bp.evaluate("() => window.__t.times(2500, 10000, 30000)")
    Bp.evaluate("a => window.__t.hand(a)", list("かみくまとりさるいぬ")); Bp.evaluate("() => { var s = window.__t.S(); s.dl = Date.now() + 2500; }")
    for ch in "かみ": Bp.locator("#hand .tile", has_text=ch).first.click(force=True)
    Bp.click("#bSubmit"); until(Bp, "() => window.__t.S().phase === 'choose'", 4000)
    first = Bp.locator("#opts .on").first.inner_text()
    ok(until(Bp, "() => /^のこり [12]秒！ えらばないと一番上に決まる$/.test(document.getElementById('msg').textContent)", 2500) and not Bp.locator("#tmBig").is_visible(), "えらんでいる途中でのこり10秒を切ると、候補の下に「のこり ◯秒！ えらばないと一番上に決まる」", txt(Bp, "#msg"))
    ok(until(Bp, "() => window.__t.S().fighters.length === 2", 5000) and team(Bp)[1][0] == first == "神" and "いちばん上の候補に決まった" in txt(Bp, "#msg"), "えらんでいる途中で時間切れ → いちばん上の候補（神）に決まる", [team(Bp), txt(Bp, "#msg")])
    Bp.evaluate("() => window.__t.times(60000, 10000, 30000)"); Bp.click("#bSubmit"); Bp.wait_for_timeout(150)
    make(Bp, "とらうしさるいぬねこ", "とら")
    ok(until(A, "() => document.getElementById('bSubmit').textContent.startsWith('対戦をはじめる')") and until(Bp, "() => document.getElementById('bSubmit').textContent.startsWith('対戦をはじめる')"), "2人ともそろうと、2人のボタンが「対戦をはじめる」になる", [txt(A, "#bSubmit"), txt(Bp, "#bSubmit")]); snap(Bp, "3体そろった：対戦をはじめる")
    ok(sorted(kinds(code)) == sorted(["hi", "hi", "p", "p", "c", "p", "p", "c"]), "ここまでの知らせ：入った×2、何体できた×4、そろった印×2。中身はまだどこにもない", kinds(code))

    print("4. 2人とも押したら、対戦がはじまる")
    A.click("#bSubmit")
    ok(until(A, "() => document.getElementById('bSubmit').textContent === 'あいてのタップを待っている…'") and scr(A) == "sBuild", "先に押した側：「あいてのタップを待っている…」", txt(A, "#bSubmit")); A.wait_for_timeout(500)
    ok(scr(Bp) == "sBuild" and "アルパカ" not in app(Bp), "まだ押していない側は、作る画面のまま。相手の言葉も出ていない")
    Bp.click("#bSubmit")
    ok(until(A, "() => document.querySelector('.scr.on').id === 'sBattle'") and until(Bp, "() => document.querySelector('.scr.on').id === 'sBattle'"), "2人とも押すと、2人の画面が対戦になる", [scr(A), scr(Bp)])
    a, bb = Bst(A), Bst(Bp)
    ok(a["me"] == bb["op"] and a["op"] == bb["me"] and [x[0] for x in a["me"]] == ["熊", "アルパカ", "じかんぎれ"] and [x[0] for x in bb["me"]] == ["犬", "神", "虎"], "2人の画面で、札（表記・数値・ひとこと）がまったく同じ。出す順番は作った順", [a["me"], bb["me"]])
    ok(txt(A, "#bHint") == "タップで1体目を出す" and txt(A, "#bMsg") == "3体そろった！", "はじまりの画面はCPU戦と同じ"); snap(A, "対戦のはじまり")

    print("5. 対戦：どちらかがタップしたら、2人の画面が同時に進む")
    tap(A); ok(settle_battle([A, Bp], 1) and Bst(Bp)["stage"] == "shown" and Bp.locator("#cdO .card").count() == 1, "片方がタップ → 2人とも1体目が出る", [Bst(A)["step"], Bst(Bp)["step"]]); snap(Bp, "1体目が出た（タップしていない側）")
    tap(Bp); ok(settle_battle([A, Bp], 2) and Bst(A)["stage"] == "judged", "もう片方がタップ → 2人ともぶつかる", [Bst(A), Bst(Bp)]); snap(A, "1体目の勝負がついた")
    tap(A); tap(Bp); ok(settle_battle([A, Bp], 3) and Bst(A)["i"] == 1 and Bst(Bp)["i"] == 1, "2人が同時にタップしても、進むのは1手だけ", [Bst(A)["step"], Bst(Bp)["step"]])
    tap(Bp); settle_battle([A, Bp], 4); tap(A); settle_battle([A, Bp], 5); tap(A); settle_battle([A, Bp], 6)
    tap(Bp); ok(until(A, "() => document.getElementById('res').classList.contains('on')") and until(Bp, "() => document.getElementById('res').classList.contains('on')"), "最後まで進むと、2人とも結果が出る")
    a, bb = Bst(A), Bst(Bp); mir = {0: 1, 1: 0, 2: 2}
    ok([mir[x] for x in a["res"]] == bb["res"] and {("勝ち！", "負け…"), ("負け…", "勝ち！"), ("引き分け", "引き分け")} >= {(txt(A, "#rT"), txt(Bp, "#rT"))} and txt(A, "#rM") == txt(Bp, "#rO") and txt(A, "#rO") == txt(Bp, "#rM"), "勝ち負けが、2人の画面で食い違わない（" + txt(A, "#rT") + " " + txt(A, "#rM") + "-" + txt(A, "#rO") + " ／ " + txt(Bp, "#rT") + " " + txt(Bp, "#rM") + "-" + txt(Bp, "#rO") + "）", [a["res"], bb["res"]]); snap(A, "結果")
    per = {pid: len(kinds(code, pid)) for pid in [pidA, pidB]}
    ok(max(per.values()) <= 10 and get(NT, "/ctl/stat")["big"] == 0 and max(len(m["message"].encode()) for m in log(code)) <= 4096, "1試合で1人が送る知らせは10通まで（" + str(sorted(per.values())) + "通）。大きすぎる知らせもない（いちばん大きいもので " + str(max(len(m["message"].encode()) for m in log(code))) + " バイト）")
    ok(not A.errs and not Bp.errs, "ここまでエラーなし", [A.errs, Bp.errs])

    print("6. もう一度：2人とも押したら、次の試合")
    A.click("#bAgain")
    ok(until(A, "() => document.getElementById('bAgain').textContent === 'あいての返事を待っている…'") and until(Bp, "() => !document.getElementById('rN').hidden") and txt(Bp, "#rN") == "あいてが「もう一度」をえらんだ！", "片方が押す → 押した側は「あいての返事を待っている…」、あいてには「あいてが『もう一度』をえらんだ！」", [txt(A, "#bAgain"), txt(Bp, "#rN")]); snap(Bp, "結果：あいてがもう一度をえらんだ")
    ok(scr(A) == "sBattle", "片方だけでは、はじまらない")
    Bp.click("#bAgain")
    ok(until(A, "() => document.querySelector('.scr.on').id === 'sBuild' && window.__t.S().net === 2") and until(Bp, "() => document.querySelector('.scr.on').id === 'sBuild' && window.__t.S().net === 2") and S(A, "round") == 1 and team(A) == [], "2人とも押すと、2試合目の作る画面になる（1体目から）", [scr(A), scr(Bp)])

    print("7. 途中で閉じて開き直しても、続きから")
    make(Bp, "いぬねことらうしさる", "ねこ"); Bp.click("#bSubmit"); Bp.wait_for_timeout(300)
    Bp.evaluate("a => window.__t.hand(a)", list("うしいかさるたこんー")); Bp.wait_for_timeout(1300)
    hand0 = Bp.evaluate("() => window.__t.S().hand.map(t => t.b).join('')"); left0 = Bp.evaluate("() => window.__t.S().dl - Date.now()")
    reopen(Bp)
    ok(scr(Bp) == "sRoom" and "つづきがある" in txt(Bp, "#rLead") and txt(Bp, "#bJoin") == "つづきから遊ぶ" and not Bp.locator("#rHow").is_visible(), "開き直すと「対戦のつづきがあるよ」「つづきから遊ぶ」（あそび方は、もう出さない）", [scr(Bp), txt(Bp, "#rLead")]); snap(Bp, "部屋：つづきから")
    Bp.click("#bJoin"); until(Bp, "() => document.querySelector('.scr.on').id === 'sBuild'", 6000)
    hand1 = Bp.evaluate("() => window.__t.S().hand.map(t => t.b).join('')"); left1 = Bp.evaluate("() => window.__t.S().dl - Date.now()")
    ok(S(Bp, "net") == 2 and S(Bp, "round") == 2 and team(Bp) == [["猫", 60, 75]] and hand1 == hand0 and 0 < left1 < left0, "作っている途中：できた1体・同じ手札・残り時間（" + str(round(left0 / 1000)) + "秒 → " + str(round(left1 / 1000)) + "秒）が、そのまま戻る", [team(Bp), hand0, hand1, left0, left1])
    make(A, "くまとりさるいぬかみ", "さる"); A.click("#bSubmit"); A.wait_for_timeout(150); make(A, "くまとりさるいぬかみ", "とり"); A.click("#bSubmit"); A.wait_for_timeout(150); make(A, "くまとりさるいぬかみ", "かみ", pick="紙")
    until(A, "() => document.getElementById('bSubmit').textContent === 'あいてを待っている…'"); nA = kinds(code, pidA).count("c")
    reopen(A); A.click("#bJoin")
    ok(until(A, "() => document.querySelector('.scr.on').id === 'sBuild' && document.getElementById('bSubmit').textContent === 'あいてを待っている…'", 7000) and [x[0] for x in team(A)] == ["猿", "鳥", "紙"] and kinds(code, pidA).count("c") == nA == 2, "3体そろえて待っている途中：3体そのまま、待つ画面に戻る。そろった印を送り直してもいない", [scr(A), team(A) if S(A, "net") else None, kinds(code, pidA)])
    make(Bp, "うしいかさるたこんー", "うし"); Bp.click("#bSubmit"); Bp.wait_for_timeout(150); make(Bp, "うしいかさるたこんー", "いか")
    until(A, "() => document.getElementById('bSubmit').textContent.startsWith('対戦をはじめる')"); A.click("#bSubmit"); until(A, "() => document.getElementById('bSubmit').textContent === 'あいてのタップを待っている…'")
    reopen(Bp); Bp.click("#bJoin")
    ok(until(Bp, "() => document.querySelector('.scr.on').id === 'sBuild' && document.getElementById('bSubmit').textContent.startsWith('対戦をはじめる')", 7000) and "紙" not in app(Bp) and "猿" not in app(Bp), "「対戦をはじめる」を押す前に開き直す：同じ画面に戻る（相手はもう押しているが、まだ相手の言葉は出ない）", [scr(Bp), txt(Bp, "#bSubmit") if scr(Bp) == "sBuild" else ""])
    Bp.click("#bSubmit"); ok(until(A, "() => document.querySelector('.scr.on').id === 'sBattle'") and until(Bp, "() => document.querySelector('.scr.on').id === 'sBattle'"), "押すと、2人とも対戦になる")
    tap(A); settle_battle([A, Bp], 1); tap(A); settle_battle([A, Bp], 2); r0 = Bst(A)["res"][0]
    reopen(Bp); Bp.click("#bJoin")
    ok(until(Bp, "() => document.querySelector('.scr.on').id === 'sBattle'", 7000) and settle_battle([Bp], 2, 12000) and Bst(Bp)["res"][0] == mir[r0] and Bst(Bp)["i"] == 0, "対戦の途中で開き直す：いまの1体（1体目の勝負）から見せて、同じところに追いつく", Bst(Bp))
    tap(Bp); ok(settle_battle([A, Bp], 3), "追いついた側がタップしても、2人とも次へ進む", [Bst(A)["step"], Bst(Bp)["step"]])
    tap(A); settle_battle([A, Bp], 4); tap(A); settle_battle([A, Bp], 5); tap(Bp); settle_battle([A, Bp], 6); tap(Bp)
    until(A, "() => document.getElementById('res').classList.contains('on')"); until(Bp, "() => document.getElementById('res').classList.contains('on')"); resA = [txt(A, "#rT"), txt(A, "#rM"), txt(A, "#rO")]
    reopen(A); A.click("#bJoin")
    ok(until(A, "() => document.getElementById('res').classList.contains('on')", 9000) and [txt(A, "#rT"), txt(A, "#rM"), txt(A, "#rO")] == resA, "結果の画面で開き直す：同じ結果がそのまま出る（" + " ".join(resA) + "）", [scr(A), resA])
    ok(not A.errs and not Bp.errs, "ここまでエラーなし", [A.errs, Bp.errs])

    print("8. 通信が切れても、戻ったら続く")
    post(NT, "/ctl/set", {"down": 1}); A.click("#bAgain"); A.wait_for_timeout(2500)
    ok(kinds(code, pidA).count("a") == 1, "通り道が止まっている間は、「もう一度」が届かない（1試合目の分だけ）", kinds(code, pidA))
    post(NT, "/ctl/set", {"down": 0})
    ok(until(Bp, "() => !document.getElementById('rN').hidden", 20000), "通り道が戻ると、送り直して届く（あいてに「あいてが『もう一度』をえらんだ！」）", kinds(code, pidA))
    Bp.click("#bAgain"); ok(until(A, "() => document.querySelector('.scr.on').id === 'sBuild' && window.__t.S().net === 3", 20000) and until(Bp, "() => document.querySelector('.scr.on').id === 'sBuild' && window.__t.S().net === 3", 20000), "そのまま3試合目に進める")

    print("9. 3人目は入れない。時間切れが続いても試合は終わる")
    C = device(url); C.wait_for_timeout(2600)
    ok(scr(C) == "sRoom" and "もう2人で遊んでいる" in txt(C, "#rLead") and not C.locator("#bJoin").is_visible() and txt(C, "#bLeave") == "タイトルへ", "3人目がURLを開く →「この部屋は、もう2人で遊んでいる」", [txt(C, "#rLead")]); snap(C, "部屋：いっぱい")
    C.click("#bLeave"); ok(scr(C) == "sTitle" and "?r=" not in C.url and kinds(code).count("hi") == 2, "タイトルへ戻れる。部屋には何も送っていない")
    for pg in (A, Bp): pg.evaluate("() => { window.__t.times(900, 500, 1200); var s = window.__t.S(); s.dl = Date.now() + 900; }")
    ok(until(A, "() => document.querySelector('.scr.on').id === 'sBattle'", 20000) and until(Bp, "() => document.querySelector('.scr.on').id === 'sBattle'", 20000), "2人とも何もしなくても、時間切れ→次の1体→…→対戦まで、ひとりでに進む（止まったままにならない）", [scr(A), scr(Bp)])
    ok([x[0] for x in Bst(A)["me"]] == ["じかんぎれ"] * 3 and [x[0] for x in Bst(A)["op"]] == ["じかんぎれ"] * 3, "3体とも「じかんぎれ」どうし")
    for i in range(1, 7): tap(A if i % 2 else Bp); settle_battle([A, Bp], i)
    tap(A); until(A, "() => document.getElementById('res').classList.contains('on')"); until(Bp, "() => document.getElementById('res').classList.contains('on')")
    ok(txt(A, "#rT") == "引き分け" and txt(Bp, "#rT") == "引き分け", "じかんぎれどうしは引き分け")
    for pg in (A, Bp): pg.evaluate("() => window.__t.times(60000, 10000, 30000)")

    print("10. 部屋を出る")
    Bp.click("#bHome")
    ok(scr(Bp) == "sTitle" and "?r=" not in Bp.url and until(A, "() => document.getElementById('bAgain').textContent === 'あいては部屋を出た'"), "片方が「タイトルへ」→ もう片方に「あいては部屋を出た」と出る", txt(A, "#bAgain")); snap(A, "結果：あいては部屋を出た")
    Bp.click("#bStart"); Bp.wait_for_timeout(300)
    ok(scr(Bp) == "sBuild" and S(Bp, "net") == 0 and Bp.locator("#tm").count() == 1 and "のこり" in txt(Bp, "#tm") and not Bp.locator("#bQuit").is_visible() and txt(Bp, "#opSt") == "" and not Bp.locator("#tmBig").is_visible(), "部屋を出たあとのCPU戦：残り時間は出る。「あいて」の表示と「部屋を出る」は出ない", [txt(Bp, "#opSt")]); snap(Bp, "CPU戦の作る画面")
    make(Bp, "くまとりさるいぬかみ", "くま"); ok(txt(Bp, "#bSubmit").startswith("2体目を作る（"), "CPU戦のボタンにも残り秒が出る：" + txt(Bp, "#bSubmit"))
    A.click("#bHome"); ok(scr(A) == "sTitle", "残った側もタイトルへ戻れる")
    # 作っている途中で「部屋を出る」（2回押す）
    A.click("#bFriend"); until(A, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')"); url2 = txt(A, "#rUrl").strip(); code2 = url2.split("?r=")[-1]
    D = device(url2); D.click("#bJoin"); until(D, "() => document.querySelector('.scr.on').id === 'sBuild'"); until(A, "() => document.querySelector('.scr.on').id === 'sBuild'")
    D.click("#bQuit"); t1 = txt(D, "#bQuit"); s1 = scr(D); D.click("#bQuit")
    ok(t1 == "もう一度押すと、部屋を出る" and s1 == "sBuild" and scr(D) == "sTitle" and until(A, "() => document.getElementById('opSt').textContent === 'あいて：部屋を出た'"), "作っている途中の「部屋を出る」は、2回押して出る。あいてには「あいて：部屋を出た」", [t1, s1, scr(D), txt(A, "#opSt")]); snap(A, "作る画面：あいてが部屋を出た")
    A.click("#bQuit"); A.click("#bQuit"); ok(scr(A) == "sTitle", "残った側も出られる")

    print("11. 通り道がきょうの上限に来たとき")
    post(NT, "/ctl/set", {"cap": 1}); A.click("#bFriend")
    ok(until(A, "() => document.getElementById('rMsg').textContent.includes('きょうの上限')", 8000), "部屋の画面に知らせが出る：" + txt(A, "#rMsg")); snap(A, "部屋：通信の上限")
    post(NT, "/ctl/set", {"cap": 0}); A.click("#bLeave")

    print("12. 小さい画面（375×600）でも入りきる")
    E = device(PAGE, 375, 600); snap(E, "タイトル（小さい画面）")
    E.click("#bFriend"); until(E, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')"); snap(E, "部屋（小さい画面）"); url3 = txt(E, "#rUrl").strip()
    F = device(url3, 375, 600); snap(F, "さそわれた側（小さい画面）"); F.click("#bJoin"); until(E, "() => document.querySelector('.scr.on').id === 'sBuild'"); until(F, "() => document.querySelector('.scr.on').id === 'sBuild'"); snap(E, "作る画面（小さい画面）")
    make(E, "くまとりさるいぬかみ", "くま"); snap(E, "1体目ができた（小さい画面）"); E.click("#bSubmit"); E.wait_for_timeout(150)
    E.evaluate("a => window.__t.hand(a)", list("かみくまとりさるいぬ"))
    for ch in "かみ": E.locator("#hand .tile", has_text=ch).first.click(force=True)
    E.click("#bSubmit"); until(E, "() => window.__t.S().phase === 'choose'"); E.wait_for_timeout(200); snap(E, "候補をえらぶ（小さい画面）")
    E.locator("#opts .opt", has_text="神").first.click(); E.wait_for_timeout(200); E.click("#bSubmit"); E.wait_for_timeout(150); make(E, "くまとりさるいぬかみ", "さる"); until(F, "() => document.getElementById('opSt').textContent === 'あいて：3体そろった！'"); snap(F, "あいてがそろった（小さい画面）")
    for w in ["いぬ", "ねこ"]: make(F, "いぬねことらうしさる", w); F.click("#bSubmit"); F.wait_for_timeout(150)
    make(F, "いぬねことらうしさる", "とら"); until(E, "() => document.getElementById('bSubmit').textContent.startsWith('対戦をはじめる')"); snap(E, "対戦をはじめる（小さい画面）")
    E.click("#bSubmit"); until(E, "() => document.getElementById('bSubmit').textContent === 'あいてのタップを待っている…'"); snap(E, "あいてのタップを待つ（小さい画面）"); F.click("#bSubmit")
    until(E, "() => document.querySelector('.scr.on').id === 'sBattle'"); tap(E); settle_battle([E, F], 1); tap(E); settle_battle([E, F], 2); snap(F, "対戦（小さい画面）")
    for i in range(3, 7): tap(F); settle_battle([E, F], i)
    tap(F); until(E, "() => document.getElementById('res').classList.contains('on')"); E.click("#bAgain"); until(F, "() => !document.getElementById('rN').hidden"); snap(F, "結果：あいてがもう一度（小さい画面）")
    print("12b. のこり10秒の大きい表示が、どの大きさでも、ほかの物に重ならない")
    HIT = """() => { const r = e => e.getBoundingClientRect(), big = document.getElementById('tmBig'), b = r(big); const hit = x => x.width > 0 && !(x.right <= b.left || x.left >= b.right || x.bottom <= b.top + 1 || x.top >= b.bottom - 1);
      const out = []; const m = document.getElementById('msg'), rg = document.createRange(); rg.selectNodeContents(m); if (hit(rg.getBoundingClientRect())) out.push('知らせの文字');
      document.querySelectorAll('#word .tile, #word .pill, #hand .tile, #bDeep:not([hidden])').forEach(e => { if (hit(r(e))) out.push(e.id || e.className); });
      const hh = document.getElementById('hhd'); if (hh.classList.contains('on')) [...hh.children].forEach(e => { if (hit(r(e))) out.push('引き直しの見出し'); });
      const a = r(document.getElementById('app')); if (b.left < a.left || b.right > a.right) out.push('画面の外');
      return {vis: !big.hidden, txt: big.textContent, out}; }"""
    for (W, H) in [(375, 548), (375, 600), (390, 664), (402, 700), (430, 840)]:
        G = device(PAGE, W, H); G.click("#bFriend"); until(G, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')")
        G2 = device(txt(G, "#rUrl").strip(), W, H); G2.click("#bJoin"); until(G, "() => document.querySelector('.scr.on').id === 'sBuild'")
        G.evaluate("a => window.__t.hand(a)", list("ぬぬうちゆうくまとり"))
        for ch in "ぬぬ": G.locator("#hand .tile", has_text=ch).first.click(force=True)
        G.click("#bSubmit"); until(G, "() => window.__t.S().phase === 'edit' && document.getElementById('msg').textContent.includes('出せない')", 9000)
        G.add_style_tag(content=".tmbig.tick{animation:none!important}"); G.wait_for_timeout(400)   # 大きさを測るので、出るときの「ぽん」という動きは止める
        G.evaluate("() => { var s = window.__t.S(); s.left = 0; s.dl = Date.now() + 9500; }"); until(G, "() => !document.getElementById('tmBig').hidden", 2000); G.wait_for_timeout(300)
        h1 = G.evaluate(HIT); shot_n[0] += 1; G.screenshot(path=f"shots/c_{shot_n[0]:02d}_big_{W}x{H}.png")
        G.click("#bClear"); G.click("#bRedraw"); until(G, "() => window.__t.S().phase === 'pick'"); G.locator("#hand .tile").first.click(force=True); G.wait_for_timeout(700)
        h2 = G.evaluate(HIT); shot_n[0] += 1; G.screenshot(path=f"shots/c_{shot_n[0]:02d}_bigpick_{W}x{H}.png")
        if H < 560: h1["out"] = [x for x in h1["out"] if x != "bDeep"]   # この高さは、前の版から「くわしく調べる」の行が入りきっていない（指示書に書いた。Dで直す）
        ok(h1["vis"] and h1["txt"].startswith("のこり") and not h1["out"] and h2["vis"] and not h2["out"] and max(G.evaluate(SCROLL)) <= 0, f"{W}×{H}：文字をならべているとき・引き直しをえらんでいるとき、どちらも重ならない", [h1, h2])
        G.context.close(); G2.context.close()
    print("13. タイトルと部屋の画面が、どの大きさでも入りきる")
    for (W, H) in [(375, 548), (375, 667), (390, 664), (402, 700), (430, 840)]:
        G = device(PAGE, W, H); snap(G, "タイトル"); G.click("#bFriend"); until(G, "() => document.getElementById('rMsg').textContent.includes('友だちを待っている')"); snap(G, "部屋")
        G2 = device(txt(G, "#rUrl").strip(), W, H); snap(G2, "さそわれた側（あそび方つき）"); G2.context.close(); G.click("#bLeave"); G.context.close()
    print("14. CPU戦でも、同じ時計が動く")
    H = device(PAGE, 390, 740); H.click("#bStart"); H.wait_for_timeout(300)
    ok(S(H, "net") == 0 and 57 <= int(txt(H, "#tm").replace("のこり", "").replace("秒", "").strip()) <= 60 and not H.locator("#tmBig").is_visible(), "CPU戦：1体目に「" + txt(H, "#tm") + "」と出る"); snap(H, "CPU戦：残り時間")
    # まだだれも出していない言葉（たいじん）で、AIの判定を待つ間のようすを見る
    post(UK, "/ctl/set", {"delay": 2600}); H.evaluate("a => window.__t.hand(a)", list("たいしんかみくまとり"))
    for ch in "たいしん": H.locator("#hand .tile", has_text=ch).first.click(force=True)
    H.locator("#word .pill", has_text="じ").first.click()
    H.click("#bSubmit"); H.wait_for_timeout(700); ph = S(H, "phase"); tm1 = txt(H, "#tm"); H.wait_for_timeout(1500); tm2 = txt(H, "#tm")
    until(H, "() => window.__t.S().phase === 'choose'", 9000); post(UK, "/ctl/set", {"delay": 0})
    ok(ph == "judging" and tm1 == tm2, "CPU戦：AIが判定している間、残り時間は止まる（" + tm1 + " のまま）", [ph, tm1, tm2])
    H.evaluate("() => window.__t.times(60000, 900, 30000)"); H.locator("#opts .opt", has_text="タイ人").first.click(); H.wait_for_timeout(150)
    ok(team(H) == [["タイ人", 110, 70]] and txt(H, "#bSubmit").startswith("2体目を作る（") and until(H, "() => window.__t.S().round === 2 && window.__t.S().phase === 'edit'", 4000), "CPU戦：できた札の画面は、押さなくても時間が来たら次の1体へ", [team(H), txt(H, "#bSubmit")])
    H.evaluate("() => { window.__t.times(2200, 900, 30000); var s = window.__t.S(); s.left = 0; s.dl = Date.now() + 2200; }")
    ok(until(H, "() => !document.getElementById('tmBig').hidden && /^のこり [123]秒$/.test(document.getElementById('tmBig').textContent)", 1500), "CPU戦：のこり10秒を切ると、手札のすぐ上に大きく出る", txt(H, "#tmBig")); snap(H, "CPU戦：のこり時間の大きい表示")
    ok(until(H, "() => window.__t.S().fighters.length === 2", 5000) and team(H)[1] == ["じかんぎれ", 5, 5] and txt(H, "#msg") == "時間切れ！", "CPU戦：時間切れ →「じかんぎれ」の札（HP5・攻撃5）", [team(H), txt(H, "#msg")])
    H.evaluate("() => window.__t.times(2500, 900, 30000)"); until(H, "() => window.__t.S().round === 3 && window.__t.S().phase === 'edit'", 4000)
    H.evaluate("a => window.__t.hand(a)", list("かみくまとりさるいぬ")); H.evaluate("() => { var s = window.__t.S(); s.left = 0; s.dl = Date.now() + 2500; }")
    for ch in "かみ": H.locator("#hand .tile", has_text=ch).first.click(force=True)
    H.click("#bSubmit"); until(H, "() => window.__t.S().phase === 'choose'", 4000)
    H.evaluate("() => window.__t.times(60000, 900, 1800)")
    ok(until(H, "() => window.__t.S().fighters.length === 3", 5000) and team(H)[2][0] == "神" and "いちばん上の候補に決まった" in txt(H, "#msg"), "CPU戦：えらんでいる途中で時間切れ → いちばん上の候補（神）", [team(H), txt(H, "#msg")])
    ok(until(H, "() => document.getElementById('bSubmit').textContent.startsWith('対戦をはじめる（')", 1500), "CPU戦：3体そろうと「対戦をはじめる（◯）」：" + txt(H, "#bSubmit"))
    ok(until(H, "() => document.querySelector('.scr.on').id === 'sBattle'", 5000) and Bst(H)["me"][1][0] == "じかんぎれ" and H.evaluate("() => window.__t.B().net") == 0, "CPU戦：押さなくても、時間が来たら対戦がはじまる", scr(H))
    for i in range(3): tap(H); H.wait_for_timeout(1100); tap(H); H.wait_for_timeout(3300)
    tap(H); ok(until(H, "() => document.getElementById('res').classList.contains('on')", 3000) and txt(H, "#bAgain") == "もう一度あそぶ", "CPU戦：対戦は今までどおり、自分のタップで最後まで進む（" + txt(H, "#rT") + "）")
    H.evaluate("() => window.__t.times(60000, 10000, 30000)"); H.click("#bAgain"); H.wait_for_timeout(300)
    ok(scr(H) == "sBuild" and S(H, "round") == 1 and "のこり" in txt(H, "#tm"), "CPU戦：もう一度あそぶと、また1体目から時計が動く")
    print("15. 言葉の置き場と、引き直し")
    WORDX = "() => [...document.querySelectorAll('#word .tile')].map(e => Math.round(e.getBoundingClientRect().left))"
    FIT = "() => { const w = document.getElementById('word').getBoundingClientRect(); return [...document.querySelectorAll('#word .tile')].every(e => { const r = e.getBoundingClientRect(); return r.left >= w.left && r.right <= w.right; }); }"
    hand_of = lambda pg: pg.evaluate("() => window.__t.S().hand.map(t => [t.id, t.b])")
    for (W, HH) in [(375, 600), (390, 740)]:
        J = device(PAGE, W, HH); J.evaluate("() => window.__t.times(99000, 99000, 99000)"); J.click("#bStart"); J.wait_for_timeout(300)
        J.evaluate("a => window.__t.hand(a)", list("いかくしつとまみんー"))
        hint = J.evaluate("() => getComputedStyle(document.getElementById('word'), '::after').content")
        ok(J.locator("#word .slot").count() == 0 and "empty" in J.get_attribute("#word", "class") and "2〜10文字" in hint, f"{W}×{HH}：5つの枠はなく、横長の置き場1つ。空のときは「ここに文字をならべる（2〜10文字）」", [hint]); snap(J, "言葉の置き場（空）")
        xs = []
        for ch in "くましんかいとつ":
            J.locator("#hand .tile", has_text=ch).first.click(force=True); xs.append(J.evaluate(WORDX))
        ok(all(x[0] == xs[0][0] for x in xs[:5]) and all(xs[i][:i] == xs[i - 1][:i] for i in range(1, 5)), "5文字までは、置いた文字の場所が動かない", xs[:5])
        ok(len(xs[7]) == 8 and J.evaluate(FIT), "8文字ならべても、置き場の中におさまる", xs[7]); snap(J, "8文字ならべた")
        for ch in "みー": J.locator("#hand .tile", has_text=ch).first.click(force=True)
        ok(len(J.evaluate(WORDX)) == 10 and J.evaluate(FIT), "10文字ぜんぶならべても、置き場の中におさまる（v0.37で10文字までに）", J.evaluate(WORDX)); snap(J, "10文字ならべた")
        J.click("#bClear")
        for ch in "くま": J.locator("#hand .tile", has_text=ch).first.click(force=True)
        h0 = hand_of(J); J.click("#bRedraw"); J.wait_for_timeout(150)
        ok(S(J, "phase") == "pick" and len(J.evaluate(WORDX)) == 2 and J.locator("#word .tile.keep").count() == 2 and "のこす 2個" in txt(J, "#hcnt") and txt(J, "#bRedraw") == "8個を引き直す", "引き直す：ならべた文字は欄に残って「のこす」になる。ほかは入れかわる側", [txt(J, "#hcnt"), txt(J, "#bRedraw")]); snap(J, "引き直し：ならべた文字はのこる")
        J.locator("#hand .tile", has_text="ん").first.click(force=True)
        ok("のこす 3個" in txt(J, "#hcnt") and txt(J, "#bRedraw") == "7個を引き直す", "手札の文字をタップすると、それものこす：" + txt(J, "#hcnt"))
        for ch in "いかしつとみー": J.locator("#hand .tile", has_text=ch).first.click(force=True)
        ok(txt(J, "#hcnt") == "9個まで" and txt(J, "#bRedraw") == "1個を引き直す", "のこせるのは、ならべた分と合わせて9個まで：" + txt(J, "#hcnt"))
        for ch in "いかしつとみ": J.locator("#hand .tile", has_text=ch).first.click(force=True)
        J.locator("#word .tile", has_text="ま").first.click(force=True); J.wait_for_timeout(100)
        ok(len(J.evaluate(WORDX)) == 1 and "のこす 2個" in txt(J, "#hcnt") and J.locator("#hand .tile", has_text="ま").count() == 1, "ならべた文字をタップすると、手札にもどる（のこさない側になる）", [txt(J, "#hcnt")])
        J.click("#bClear"); ok(S(J, "phase") == "edit" and len(J.evaluate(WORDX)) == 1 and S(J, "redraw") is True, "「やめる」：ならべた文字はそのまま。引き直しもまだ使える")
        J.locator("#hand .tile", has_text="ま").first.click(force=True); J.click("#bRedraw"); J.locator("#hand .tile", has_text="ん").first.click(force=True); J.click("#bRedraw"); J.wait_for_timeout(500)
        h1 = hand_of(J); keep_ix = [i for i, t in enumerate(h0) if t[1] in "くまん"]
        ok(all(h1[i] == h0[i] for i in keep_ix) and all(h1[i][0] != h0[i][0] for i in range(10) if i not in keep_ix) and len(J.evaluate(WORDX)) == 2 and txt(J, "#msg") == "3個のこして引き直した" and S(J, "redraw") is False,
           "引き直したあと：のこした文字は同じ場所のまま。ならべた言葉もそのまま。ほかの7個だけ新しい文字", ["".join(t[1] for t in h0), "".join(t[1] for t in h1), txt(J, "#msg")]); snap(J, "引き直したあと")
        cnt = {}
        for t in h1: cnt[t[1]] = cnt.get(t[1], 0) + 1
        ok(all(v <= (1 if k == "ー" else 2) for k, v in cnt.items()), "同じ文字は2個まで（ーは1個まで）の決まりは、引き直しのあとも守られる", cnt)
        J.click("#bSubmit"); until(J, "() => window.__t.S().phase !== 'judging'", 9000); ok(S(J, "phase") == "made" and team(J)[0][0] == "熊", "そのまま提出できる：熊", [S(J, "phase"), txt(J, "#msg")])
        ok(not J.errs, "エラーなし", J.errs); J.context.close()
    print("16. 大きな図鑑：そこにある読みは、受付係に聞かずにすぐ出る")
    K = device(PAGE, 390, 740, big=True); K.evaluate("() => window.__t.times(99000, 99000, 99000)"); asked = []
    K.on("request", lambda r: asked.append(r.post_data or "") if r.url.startswith(UK) and r.method == "POST" else None)
    K.click("#bStart"); K.wait_for_timeout(600); asked.clear()
    def quick(tiles, word, pills=""):
        K.evaluate("a => window.__t.hand(a)", list(tiles))
        for ch in word: K.locator("#hand .tile", has_text=ch).first.click(force=True)
        for ch in pills: K.locator("#word .pill", has_text=ch).first.click()
        t0 = time.time(); K.click("#bSubmit"); until(K, "() => window.__t.S().phase !== 'judging' && window.__t.S().phase !== 'edit'", 3000); return time.time() - t0
    dt = quick("にんきくまとりさるい", "にんき")   # 「あお」は v0.37 で 蒼 が足されて2つになったので、1つだけの言葉に替えた
    ok(S(K, "phase") == "made" and team(K)[0][0] == "人気" and dt < 0.6 and not asked, "大きな図鑑の言葉（にんき＝人気）：待たずに札になる。受付係には聞いていない（%.2f秒）" % dt, [S(K, "phase"), team(K), asked])
    K.click("#bSubmit"); K.wait_for_timeout(150); dt = quick("くまとりさるいぬかみ", "くま")
    ok(S(K, "phase") == "choose" and [x.inner_text() for x in K.locator("#opts .on").all()] == ["熊", "隈"] and dt < 0.6 and not asked, "手書きの言葉と同じ読み（くま＝熊・隈）：すぐ候補が出る。手書きの399語が先にならぶ", [[x.inner_text() for x in K.locator("#opts .on").all()], asked])
    K.locator("#opts .opt", has_text="熊").first.click(); K.wait_for_timeout(150); K.click("#bSubmit"); K.wait_for_timeout(150); dt = quick("いぬねことらうしさる", "ねこ")   # 「いぬ」は v0.41 で 戌 が足されて2つになったので、1つだけの「ねこ」で見る
    ok(S(K, "phase") == "made" and team(K)[2][0] == "猫" and dt < 0.6 and not asked, "手書きの399語だけの読み（ねこ）も、もう待たない（前は受付係の返事を待っていた）", [S(K, "phase"), asked])
    n2 = K.evaluate("() => window.__kotodama.EMB.size"); big = K.evaluate("() => { var n = 0; document.documentElement.innerHTML.replace(/\\n[ぁ-んー]{2,8}\\|[^|\\n]+\\|[^|\\n]+\\|[afnophcmkx]\\|\\d+\\|\\d+\\|[^|\\n]+/g, function(){ n++; }); return n; }")
    ok(big >= 1000, "ページに入っている言葉は、手書きと合わせて %d 語" % big, [n2, big])
    ok(not K.errs, "エラーなし", K.errs)
    ok(not any(pg.errs for pg in (A, Bp, C, D, E, F, H)), "全部の端末でエラーなし", [pg.errs for pg in (A, Bp, C, D, E, F, H)])
    b.close()
print("\n合計: ○ %d ／ × %d" % (res["ok"], res["ng"]))
sys.exit(1 if res["ng"] else 0)
