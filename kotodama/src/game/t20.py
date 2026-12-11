# v0.50：減る数字（❤️ −110）は、くらった間だけ見せて消す（2026-12-12 まさちゃんの案）
#   出るのは今までどおり（攻撃の数字が光るのと同時）。HPゲージが減りきるところまで見せて、勝ち負けの札が付く前に消える。
# 先に: python3 build.py
import time
from playwright.sync_api import sync_playwright
W, H = 390, 844
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:400]))
def run(p, reduce):
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    cx = b.new_context(viewport={"width": W, "height": H}, reduced_motion="reduce" if reduce else "no-preference"); pg = cx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto("file:///home/claude/game/test/index.html"); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }")
    tap = lambda ch: pg.locator("#hand .tile", has_text=ch).first.click(force=True)
    pg.click("#bStart"); pg.wait_for_timeout(300)
    for w in ["くま", "かみ", "いぬ"]:
        pg.evaluate("a => window.__t.hand(a)", list("くまかみいぬとりさる"))
        for ch in w: tap(ch)
        pg.click("#bSubmit"); pg.wait_for_timeout(500)
        if pg.locator("#opts").is_visible(): pg.locator("#opts .opt").first.click(); pg.wait_for_timeout(300)
        pg.click("#bSubmit"); pg.wait_for_timeout(300)
    # 1体目：じぶん＝亀（220/20）、あいて＝蜂（10/110）。大きいマイナス（−110）を受けた亀のほうが勝つ組
    pg.evaluate("""() => { var K = window.__kotodama, S = window.__t.S(), B = window.__t.B(); var me = K.mk(K.EMB.get('かめ')[0], 'かめ'), op = K.mk(K.EMB.get('はち')[0], 'はち');
      S.fighters[0] = me; S.cpu[0] = op; B.me[0] = me; B.op[0] = op; }""")
    c = lambda: pg.mouse.click(W / 2, H / 2)
    dm = lambda: [x.replace("\n", "") for x in pg.locator(".dmgf").all_inner_texts()]
    def clash():
        c(); t0 = time.time()
        def at(ms):
            while (time.time() - t0) * 1000 < ms: pg.wait_for_timeout(10)
        return at
    tag = "（動きをへらす設定）" if reduce else ""
    c(); pg.wait_for_timeout(1400)
    at = clash()
    at(450); a0 = dm()
    at(1150); a1 = dm(); vis = pg.evaluate("() => Array.from(document.querySelectorAll('.dmgf')).map(d => { var r = d.getBoundingClientRect(); return r.width > 20 && r.height > 10 && getComputedStyle(d).opacity > 0.9; })")
    at(1950); a2 = dm(); lab = pg.evaluate("() => Array.from(document.querySelectorAll('#cdM .st.hp .lb, #cdO .st.hp .lb')).map(e => e.textContent)")
    ok(a0 == [], "ぶつかった直後は、まだ出ていない" + tag, a0)
    ok(sorted(a1) == ["❤️−110", "❤️−20"] and (reduce or all(vis)), "くらった時に、減る数字が出る（❤️ −20 と ❤️ −110）" + tag, [a1, vis])
    ok(sorted(a2) == ["❤️−110", "❤️−20"] and len(lab) == 2 and all("のこりHP" in x for x in lab), "HPゲージが減っている間は、出たまま" + tag, [a2, lab])
    at(2500); a3 = dm(); stage3 = pg.evaluate("() => window.__t.B().stage")
    ok(a3 == [] and stage3 == "clashing", "勝ち負けが出る前に、消えている" + tag, [a3, stage3])
    at(3150); a4 = dm()
    st = pg.evaluate("() => { var B = window.__t.B(); return [B.stage, document.getElementById('bMsg').textContent, B.cm._hpVal.textContent, B.co._hpVal.textContent, document.querySelectorAll('.badge').length, !!document.querySelector('#cdM .st.hp.best')]; }")
    ok(a4 == [] and st == ["judged", "じぶんの勝ち！", "110", "-10", 2, True], "勝ち負けが出た時：減る数字はなく、のこりHP（110 と -10）・勝ち負けの札・黄色い枠がある" + tag, [a4, st])
    # 2体目でも同じ
    c(); pg.wait_for_timeout(1500)
    at = clash()
    at(1200); b1 = dm()
    at(3150); b2 = dm(); st2 = pg.evaluate("() => window.__t.B().stage")
    ok(len(b1) == 2 and b2 == [] and st2 == "judged", "2体目でも：くらった時に出て、勝ち負けの時には消えている" + tag, [b1, b2, st2])
    ok(not errs, "エラーなし" + tag, errs)
    b.close()
with sync_playwright() as p:
    run(p, False)
    run(p, True)
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
