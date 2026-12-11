# つかんで動かしている間、「はなすとここに入る」場所が見える。まわりの文字がよける（v0.43）
# 先に: node ../sim/daiyaku.js 8787 ／ python3 build.py
import json
from playwright.sync_api import sync_playwright
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    cx = b.new_context(viewport={"width": 390, "height": 740}, device_scale_factor=2); K = cx.new_page(); errs = []
    K.on("pageerror", lambda e: errs.append(str(e)))
    K.goto("file:///home/claude/game/test/index.html"); K.wait_for_timeout(1500)
    K.evaluate("() => { window.__t.times(99000, 99000, 99000); }")
    K.click("#bStart"); K.wait_for_timeout(500)
    K.evaluate("a => window.__t.hand(a)", list("かみくまとりさるいぬ"))
    def tap(ch): K.locator("#hand .tile", has_text=ch).first.click(force=True); K.wait_for_timeout(80)
    def row(): return K.evaluate("""() => [...document.querySelectorAll("#word .cell")].map(c => c.classList.contains("drop") ? "わく" : c.dataset.id ? c.querySelector(".tile").textContent : "").filter(x => x)""")
    def word(): return K.evaluate("() => { var S = window.__t.S(); return S.word.map(id => S.hand.find(t => t.id === id).b).join(''); }")
    def center(sel, ch=None):
        loc = K.locator(sel, has_text=ch).first if ch else K.locator(sel).first
        bb = loc.bounding_box(); return bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2
    def slot_x(j, m):   # はなしたあとに m 文字になるときの、j 番目のますのまんなか
        return K.evaluate("""a => { const r = document.getElementById("word").getBoundingClientRect(), W = document.getElementById("sBuild").clientWidth - 32, n = Math.max(a[1], 5);
            const ts = Math.min(60, Math.floor((W - 32) / 5), Math.floor((W - 10 - (n - 1) * 6) / n)); return r.left + (r.width - (n * ts + (n - 1) * 6)) / 2 + a[0] * (ts + 6) + ts / 2; }""", [j, m])
    wy = lambda: K.locator("#word").bounding_box()["y"] + 30
    tap("か"); tap("み")
    ok(row() == ["か", "み"] and word() == "かみ", "タップで2文字ならべた（今までどおり）", row())
    # 手札の「く」をつかんで、置き場へ
    x0, y0 = center("#hand .tile", "く"); K.mouse.move(x0, y0); K.mouse.down(); K.mouse.move(x0, y0 - 30, steps=3)
    ok(K.locator(".tile.ghost").count() == 1, "つかむと、指についてくる札が出る")
    K.mouse.move(slot_x(0, 3), wy(), steps=8); K.wait_for_timeout(250)
    ok(row() == ["わく", "か", "み"], "置き場の左はしへ持っていくと、先頭に黄色いわくが出て「か」「み」が右へよける", row())
    K.mouse.move(slot_x(2, 3), wy(), steps=8); K.wait_for_timeout(250)
    ok(row() == ["か", "み", "わく"], "右はしへ動かすと、わくは最後に移る", row())
    K.mouse.move(slot_x(1, 3), wy(), steps=8); K.wait_for_timeout(250)
    ok(row() == ["か", "わく", "み"], "「か」と「み」のあいだへ動かすと、あいだが開く", row())
    box = K.evaluate("""() => { const d = document.querySelector("#word .dropc").getBoundingClientRect(), g = document.querySelector(".tile.ghost").getBoundingClientRect(); return [Math.round(d.left + d.width / 2), Math.round(g.left + g.width / 2), Math.round(g.bottom - d.top), Math.round(d.height), getComputedStyle(document.querySelector("#word .dropc")).borderTopStyle, document.querySelector(".tile.ghost").classList.contains("dock")]; }""")
    ok(abs(box[0] - box[1]) <= 2 and box[2] < box[3] * 0.5 and box[4] == "dashed" and box[5], "持っている札は、わくの真上にぴたっと寄る。わく（点線）は半分以上見えている", box)
    K.screenshot(path="shots/t18_a.png")
    K.mouse.move(x0, y0, steps=8); K.wait_for_timeout(250)
    gp = K.evaluate("""() => { const g = document.querySelector(".tile.ghost"), r = g.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), g.classList.contains("dock")]; }""")
    ok(row() == ["か", "み"] and abs(gp[0] - x0) <= 3 and not gp[1], "手札のほうへもどすと、わくは消えて元の並びにもどる。札はまた指についてくる", [row(), gp, x0])
    K.mouse.move(slot_x(1, 3), wy(), steps=8); K.wait_for_timeout(200); K.mouse.up(); K.wait_for_timeout(250)
    ok(word() == "かくみ" and row() == ["か", "く", "み"] and K.locator(".tile.ghost").count() == 0 and K.locator("#word .cell.drop").count() == 0, "はなすと、わくのあった場所に入る：" + word(), [word(), row()])
    # 置き場の「み」（3番目）をつかんで、先頭へ
    x1, y1 = center("#word .tile", "み"); K.mouse.move(x1, y1); K.mouse.down(); K.mouse.move(x1, y1 - 14, steps=3); K.mouse.move(slot_x(0, 3), wy(), steps=8); K.wait_for_timeout(300)
    st = K.evaluate("""() => [...document.querySelectorAll("#word .cell[data-id]")].map(c => [c.querySelector(".tile").textContent, Math.round(new DOMMatrix(getComputedStyle(c).transform).m41), c.classList.contains("landing")])""")
    step = K.evaluate("() => parseFloat(getComputedStyle(document.getElementById('word')).getPropertyValue('--t')) + 6")
    ok(st == [["か", round(step), False], ["く", round(step), False], ["み", round(-2 * step), True]], "置き場の中で動かすと、ほかの文字が1ますずつよけて、入る場所にわくが出る", st)
    K.screenshot(path="shots/t18_b.png")
    K.mouse.up(); K.wait_for_timeout(250)
    ok(word() == "みかく", "はなすと、その場所に入る：" + word(), word())
    # 置き場の「か」を手札へもどす
    x2, y2 = center("#word .tile", "か"); K.mouse.move(x2, y2); K.mouse.down(); K.mouse.move(x2, y2 + 14, steps=3); hx, hy = center("#hand .tile", "ま"); K.mouse.move(hx, hy, steps=8); K.wait_for_timeout(300)
    st = K.evaluate("""() => ({cells: [...document.querySelectorAll("#word .cell[data-id]")].map(c => [c.querySelector(".tile").textContent, Math.round(new DOMMatrix(getComputedStyle(c).transform).m41), c.classList.contains("going")]), back: document.querySelectorAll("#hand .slot.back").length})""")
    ok(st["cells"] == [["み", 0, False], ["か", 0, True], ["く", 0, False]] and st["back"] == 1, "置き場の外へ出すと、よけていた文字は元にもどり、手札の「もどる場所」が光る", st)
    K.screenshot(path="shots/t18_c.png")
    K.mouse.up(); K.wait_for_timeout(250)
    ok(word() == "みく" and K.locator("#hand .tile", has_text="か").count() == 1 and K.locator("#hand .slot.back").count() == 0, "はなすと手札にもどる：" + word(), word())
    # タップは今までどおり
    tap("と"); a = word(); K.locator("#word .tile", has_text="と").first.click(force=True); K.wait_for_timeout(100)
    ok(a == "みくと" and word() == "みく", "タップで足す・タップでもどす、は今までどおり", [a, word()])
    # 6文字目を持ってくると、文字札が小さくなった形で見える
    for ch in "かまと": tap(ch)
    t5 = K.evaluate("() => parseFloat(getComputedStyle(document.getElementById('word')).getPropertyValue('--t'))")
    x3, y3 = center("#hand .tile", "り"); K.mouse.move(x3, y3); K.mouse.down(); K.mouse.move(x3, y3 - 30, steps=3); K.mouse.move(slot_x(2, 6), wy(), steps=8); K.wait_for_timeout(300)
    t6 = K.evaluate("() => parseFloat(getComputedStyle(document.getElementById('word')).getPropertyValue('--t'))")
    fit = K.evaluate("() => [...document.querySelectorAll('#word .cell')].every(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })")
    ok(word() == "みくかまと" and row() == ["み", "く", "わく", "か", "ま", "と"] and t6 < t5 and fit, "6文字目を持ってくると、入ったあとの大きさ（%d→%dpx）で見える。はみ出さない" % (t5, t6), [row(), t5, t6, fit])
    K.mouse.up(); K.wait_for_timeout(250)
    ok(word() == "みくりかまと", "はなすと6文字になる：" + word(), word())
    ok(not errs, "エラーなし", errs)
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
