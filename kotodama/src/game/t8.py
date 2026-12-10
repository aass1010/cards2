import glob, os
from playwright.sync_api import sync_playwright
from PIL import Image
STUB = "window.claude = { use: function(name){ if (name !== 'sample') return Promise.resolve(null); var f = function(){ return Promise.resolve({text:'',truncated:false}); }; f.json = function(){ return new Promise(function(res){ setTimeout(function(){ res({list:[],sure:true}); }, 150); }); }; return Promise.resolve(f); }};"
STRESS = ".v,.n,.pt,.s,.rr b,.dmgf,.big,.rt,.logo,.th,.wn{letter-spacing:.24em}"
CHECK = open("t3.py", encoding="utf-8").read().split('CHECK = """')[1].split('"""')[0].replace("if (e.classList.contains('pn')) return;", "if (e.classList.contains('pn') || e.classList.contains('dmgf') || e.closest('.tres')) return;").replace("'.card,.mini,.pip,.pocket,.opt,.btn,.rr div'", "'.card,.mini,.pip,.side,.opt,.btn,.rr div'")
def run(W, H, tag):
    for f in glob.glob(f"shots/{tag}_*.png"): os.remove(f)
    n = [0]; errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox","--disable-background-networking","--disable-sync","--disable-component-update","--no-first-run","--autoplay-policy=no-user-gesture-required"])
        pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        pg.add_init_script(STUB)
        pg.goto("file:///home/claude/game/test/index.html"); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }");   # 前からある検査は、大きな図鑑なし・時計ゆるめで（受付係とのやりとりや見た目を見るため） pg.add_style_tag(content=STRESS); pg.wait_for_timeout(300)
        def snap(label):
            n[0] += 1; pg.screenshot(path=f"shots/{tag}_{n[0]:02d}.png")
            bad = pg.evaluate(CHECK); print(("OK  " if not bad else "BAD ") + label, bad if bad else "")
        tap = lambda ch: pg.locator("#hand .tile", has_text=ch).first.click(force=True)
        hand = lambda a: pg.evaluate("a => window.__t.hand(a)", a)
        pg.click("#bStart"); pg.wait_for_timeout(300)
        for w in ["くま", "かみ", "いぬ"]:
            hand(list("くまかみいぬとりさる"))
            for ch in w: tap(ch)
            pg.click("#bSubmit"); pg.wait_for_timeout(500)
            if pg.locator("#opts").is_visible(): pg.locator("#opts .opt").first.click(); pg.wait_for_timeout(300)
            pg.click("#bSubmit"); pg.wait_for_timeout(300)
        # fix the CPU team so the three duels are: loss, win, draw
        pg.evaluate("""() => { var K = window.__kotodama, S = window.__t.S(); S.cpu = [K.mk(K.EMB.get('りゅう')[0], 'りゅう'), K.mk(K.EMB.get('ねこ')[0], 'ねこ'), K.mk(K.EMB.get('いぬ')[0], 'いぬ')]; window.__t.B().op = S.cpu; }""")
        snap("battle intro")
        c = lambda: pg.mouse.click(W/2, H/2)
        for i in range(3):
            c(); pg.wait_for_timeout(420); n[0] += 1; pg.screenshot(path=f"shots/{tag}_{n[0]:02d}.png")
            mid = pg.evaluate("() => { var c = window.__t.B().cm._card; return c._vals[0].el.textContent + '/' + c._vals[1].el.textContent; }")
            pg.wait_for_timeout(700)
            st2 = pg.evaluate("() => { var B = window.__t.B(), c = B.cm._card; return [B.stage, c.className, c._vals[0].el.textContent + '/' + c._vals[1].el.textContent, document.getElementById('bHint').textContent]; }")
            print("   counting:", mid, "-> settled:", st2); snap(f"pair {i+1} shown")
            c(); pg.wait_for_timeout(1150); n[0] += 1; pg.screenshot(path=f"shots/{tag}_{n[0]:02d}.png")
            ov = pg.evaluate("""() => { function R(e){ var r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; } function hitT(a, b){ return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
              var out = []; document.querySelectorAll('.dmgf').forEach(function(d){ var a = R(d); ['#bMsg', '#bHint', '#cdO .card', '#cdM .card', '.side.me', '.side.cpu'].forEach(function(q){ var e = document.querySelector(q); if (e && e.textContent.trim() !== '' && hitT(a, R(e))) out.push(d.textContent + ' overlaps ' + q); });
                if (a[0] < 0 || a[2] > innerWidth) out.push(d.textContent + ' off screen'); }); return out; }""")
            print("   damage numbers:", pg.locator(".dmgf").all_inner_texts(), "| overlaps:", ov or "none")
            pg.wait_for_timeout(1950); snap(f"pair {i+1} judged")
            ov2 = pg.evaluate("""() => { function R(e){ var r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; } function hitT(a, b){ return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
              var out = []; document.querySelectorAll('.dmgf').forEach(function(d){ var a = R(d); ['#bMsg', '#bHint'].forEach(function(q){ var e = document.querySelector(q); if (e && e.textContent.trim() !== '' && hitT(a, R(e))) out.push(d.textContent + ' overlaps ' + q); }); }); return out; }""")
            print("   after verdict overlaps:", ov2 or "none")
            info = pg.evaluate("""() => { var B = window.__t.B(), i = B.i; return {me: B.me[i].name + ' ' + B.me[i].hp + '/' + B.me[i].atk, op: B.op[i].name + ' ' + B.op[i].hp + '/' + B.op[i].atk,
              meHP: B.cm._hpVal.textContent, opHP: B.co._hpVal.textContent, meBar: Math.round(B.cm._card._hpBar.getBoundingClientRect().width) + 'px long, ' + B.cm._hpFill.style.width + ' left', opBar: Math.round(B.co._card._hpBar.getBoundingClientRect().width) + 'px long, ' + B.co._hpFill.style.width + ' left', res: B.res.slice(), msg: document.getElementById('bMsg').textContent, hint: document.getElementById('bHint').textContent}; }""")
            print("  ", info)
        c(); pg.wait_for_timeout(600); snap("final"); print("  final:", pg.inner_text("#rT"), pg.inner_text("#rM"), pg.inner_text("#rO"), "|", pg.inner_text("#rS"), "| snd:", pg.evaluate("() => window.__t.snd()"))
        b.close()
    print("errors:", errs)
    fs = sorted(glob.glob(f"shots/{tag}_*.png")); ims = [Image.open(f).convert("RGB").resize((W, H)) for f in fs]
    s = Image.new("RGB", ((W + 8) * len(ims), H), "#666")
    for i, im in enumerate(ims): s.paste(im, (i * (W + 8), 0))
    s.save(f"shots/sheet_{tag}.png")
run(390, 740, "h"); run(375, 600, "i")
