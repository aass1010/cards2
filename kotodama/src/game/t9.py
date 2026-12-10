import glob, os
from playwright.sync_api import sync_playwright
from PIL import Image
STUB = "window.claude = { use: function(name){ if (name !== 'sample') return Promise.resolve(null); var f = function(){ return Promise.resolve({text:'',truncated:false}); }; f.json = function(){ return new Promise(function(res){ setTimeout(function(){ res({list:[],sure:true}); }, 150); }); }; return Promise.resolve(f); }};"
STRESS = ".v,.n,.pt,.s,.rr b,.dmgf,.big,.rt,.logo,.th,.wn{letter-spacing:.24em}"
CHECK = open("t3.py", encoding="utf-8").read().split('CHECK = """')[1].split('"""')[0].replace("if (e.classList.contains('pn')) return;", "if (e.classList.contains('pn') || e.classList.contains('dmgf') || e.closest('.tres')) return;").replace("'.card,.mini,.pip,.pocket,.opt,.btn,.rr div'", "'.card,.mini,.pip,.side,.opt,.btn,.rr div'")
W, H = 375, 600
for f in glob.glob("shots/j_*.png"): os.remove(f)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox","--disable-background-networking","--disable-sync","--disable-component-update","--no-first-run","--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2); errs = []; n = [0]
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.add_init_script(STUB)
    pg.goto("file:///home/claude/game/test/index.html"); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }");   # 前からある検査は、大きな図鑑なし・時計ゆるめで（受付係とのやりとりや見た目を見るため） pg.add_style_tag(content=STRESS); pg.wait_for_timeout(300)
    def snap(label):
        n[0] += 1; pg.screenshot(path=f"shots/j_{n[0]:02d}.png"); bad = pg.evaluate(CHECK); print(("OK  " if not bad else "BAD ") + label, bad if bad else "")
    S = lambda expr: pg.evaluate("() => { var S = window.__t.S(); return " + expr + "; }")
    pg.click("#bStart"); pg.wait_for_timeout(300)
    pg.evaluate("a => window.__t.hand(a)", list("あいうえおかきくけこ"))
    snap("edit with 3 buttons"); print("  buttons:", [pg.inner_text(x) for x in ("#bClear", "#bRedraw", "#bSubmit")], "| header hidden in edit:", pg.evaluate("() => getComputedStyle(document.getElementById('hhd')).visibility"), "| redraw colour:", pg.evaluate("() => getComputedStyle(document.getElementById('bRedraw')).backgroundColor"))
    al = pg.evaluate("() => [Math.round(document.getElementById('hhd').getBoundingClientRect().left), Math.round(document.querySelector('#hand .tile').getBoundingClientRect().left)]"); print("  header left edge vs first tile left edge:", al)
    pg.locator("#hand .tile", has_text="あ").click(force=True); print("  word before redraw:", S("S.word.length"))
    pg.click("#bRedraw"); pg.wait_for_timeout(150)
    print("  phase:", S("S.phase"), "| word kept in place:", S("S.word.length"), "| header:", pg.inner_text("#hhd").replace("\n", " "), "| header visible:", pg.evaluate("() => getComputedStyle(document.getElementById('hhd')).visibility"), "| buttons:", pg.inner_text("#bClear"), pg.inner_text("#bRedraw"), "submit hidden:", not pg.locator("#bSubmit").is_visible())
    for ch in "かきく": pg.locator("#hand .tile", has_text=ch).first.click(force=True)
    pg.wait_for_timeout(100); snap("pick mode, 3 kept"); print("  header:", pg.inner_text("#hhd").replace("\n", " "), "| button:", pg.inner_text("#bRedraw"))
    pos0 = S("S.hand.map(function(t){return t.b;}).join('')")
    for ch in "いうえおけこ": pg.locator("#hand .tile", has_text=ch).first.click(force=True)   # 「あ」は言葉の欄にならべてあるので、もう「のこす」になっている
    print("  kept after trying all 10:", S("S.hand.filter(function(t){return t.keep;}).length"), "| header:", pg.inner_text("#hcnt"))
    for ch in "いうえおけ": pg.locator("#hand .tile", has_text=ch).first.click(force=True)   # un-keep, back to か き く（＋言葉の欄の「あ」）
    print("  kept now:", S("S.hand.filter(function(t){return t.keep;}).map(function(t){return t.b;}).join('')"))
    pg.click("#bRedraw"); pg.wait_for_timeout(450)
    hand = S("S.hand.map(function(t){return t.b;}).join('')")
    print("  after redraw:", hand, "| n:", len(hand), "| あ か き く stayed in place:", all(hand[pos0.index(c)] == c for c in "あかきく"), "| word still:", S("S.word.length"), "| sorted:", S("(function(){ var o='あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんー'; var a=S.hand.map(function(t){return o.indexOf(t.b);}); return a.every(function(x,i){return i===0||a[i-1]<=x;}); })()"), "| phase:", S("S.phase"), "| redraw left:", S("S.redraw"), "| button visible:", pg.locator("#bRedraw").is_visible(), "| msg:", pg.inner_text("#msg"))
    snap("after redraw")
    # cancel path + redraw-all path in round 2
    pg.evaluate("a => window.__t.hand(a)", list("くまかみいぬとりさる"))
    for ch in "くま": pg.locator("#hand .tile", has_text=ch).first.click(force=True)
    pg.click("#bSubmit"); pg.wait_for_timeout(500); pg.click("#bSubmit"); pg.wait_for_timeout(300)
    print("  round:", S("S.round"), "| redraw again available:", S("S.redraw"), pg.locator("#bRedraw").is_visible())
    pg.click("#bRedraw"); pg.locator("#hand .tile").first.click(force=True); pg.click("#bClear"); pg.wait_for_timeout(100)
    print("  after cancel: phase", S("S.phase"), "| kept:", S("S.hand.filter(function(t){return t.keep;}).length"), "| redraw still:", S("S.redraw"))
    ids = S("S.hand.map(function(t){return t.id;})")
    pg.click("#bRedraw"); pg.click("#bRedraw"); pg.wait_for_timeout(400)
    ids2 = S("S.hand.map(function(t){return t.id;})")
    print("  redraw all: new tiles", len(set(ids2) - set(ids)), "of", len(ids2), "| msg:", pg.inner_text("#msg"))
    print("  cpu team totals with redraw (mean of 2000):", pg.evaluate("() => { var a = 0; for (var i = 0; i < 2000; i++) a += window.__kotodama.cpuTeam().reduce(function(s, f){ return s + f.total; }, 0); return Math.round(a / 2000); }"))
    b.close()
print("errors:", errs)
ims = [Image.open(f).convert("RGB").resize((W, H)) for f in sorted(glob.glob("shots/j_*.png"))]
s = Image.new("RGB", ((W + 8) * len(ims), H), "#666")
for i, im in enumerate(ims): s.paste(im, (i * (W + 8), 0))
s.save("shots/sheet_j.png")
