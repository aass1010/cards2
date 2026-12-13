# v0.65：合計950の上限をなくした（2026-12-13 まさちゃんの決まり）
#   図鑑の言葉もAIの言葉も、合計950をこえてよい。HP・攻撃はそれぞれ4995まで（こわれた数字の止め。強さの上限ではない）。
#   図鑑では、950をこえる行は名前に _ue が入ったファイルにだけ書ける（打ちまちがいの止め）。
#   この検査の出力には、札の数字を出さない（まさちゃんに数字を言わない決まり）。
# 先に: python3 build.py
import glob, os
from playwright.sync_api import sync_playwright
PAGE = "file:///home/claude/game/test/index.html"
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:300]))
# 図鑑のファイルを読む
over, bad_file, big = [], [], []
for f in sorted(glob.glob("z2/*.txt")):
    for l in open(f, encoding="utf-8"):
        p = l.rstrip("\n").split("|")
        if l.startswith("#") or len(p) != 7: continue
        hp, atk = int(p[4]), int(p[5])
        if hp + atk > 950:
            over.append((p[0], p[1], hp, atk))
            if "_ue" not in os.path.basename(f): bad_file.append((f, p[1]))
        if hp > 4995 or atk > 4995: big.append(p[1])
print("1. 図鑑")
ok(len(over) >= 3, "合計950をこえる言葉が図鑑に入っている", len(over))   # v0.78：賢いAIの票でそろえて、数がへった（数はまさちゃんに言わない）
ok(not bad_file, "950をこえる行は、名前に _ue が入ったファイルにだけある", bad_file[:3])
ok(not big, "HP・攻撃が4995をこえる行はない", big[:3])
hand_over = [l for l in open("zukan.txt", encoding="utf-8") if not l.startswith("#") and len(l.split("|")) >= 7 and int(l.split("|")[4]) + int(l.split("|")[5]) > 950]
ok(not hand_over, "手書きの図鑑（399語）は今までどおり950まで", hand_over[:2])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    for w, h in ((390, 760), (320, 568)):
        pg = b.new_page(viewport={"width": w, "height": h}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        pg.goto(PAGE); pg.wait_for_timeout(700); pg.evaluate("() => window.__t.times(99000, 99000, 99000)")
        print(f"2. ページ（{w}×{h}）")
        r = pg.evaluate("""a => { var K = window.__kotodama, miss = [], low = [];
          a.forEach(function(x){ var e = K.knownOf(x[0]).filter(function(e){ return e.name === x[1]; })[0]; if (!e) miss.push(x[1]); else if (e.hp !== x[2] || e.atk !== x[3]) low.push(x[1]); });
          return {miss:miss, low:low}; }""", [list(x) for x in over])
        ok(not r["miss"] and not r["low"], "950をこえる言葉が、図鑑のファイルと同じ数字でページに入っている", r)
        # いちばん文字数の少ないものと多いものを、じっさいに札にする
        ws = sorted(over, key=lambda x: len(x[0])); picks = [ws[0], ws[-1]]
        pg.click("#bStart"); pg.wait_for_timeout(300)
        for i, (rd, name, hp, atk) in enumerate(picks):
            fill = [c for c in "くまはなとりさ" if c not in rd][:10 - len(rd)]
            pg.evaluate("a => { var S = window.__t.S(); S.redraw = true; S.phase = 'edit'; window.__t.hand(a); }", list(rd) + fill); pg.wait_for_timeout(120)
            for ch in rd: pg.locator("#hand .tile:not(.used)", has_text=ch).first.click(force=True); pg.wait_for_timeout(50)
            pg.click("#bSubmit"); pg.wait_for_timeout(800)
            if pg.evaluate("() => window.__t.S().phase") == "choose":
                pg.locator("#opts .opt:not(.used)", has_text=name).first.click(); pg.wait_for_timeout(800)
            c = pg.evaluate("() => { var S = window.__t.S(), c = S.fighters[S.fighters.length - 1]; return {name:c.name, hp:c.hp, atk:c.atk, total:c.total, star:c.star}; }")
            ln = len(rd); m = 2.0 if ln >= 10 else 1 + max(0, ln - 2) / 10
            r5 = lambda x: int(x / 5.0 + 0.5) * 5
            ok(c["name"] == name and c["hp"] == r5(hp * m) and c["atk"] == r5(atk * m) and c["total"] == c["hp"] + c["atk"] and c["star"] == 5, f"札にできる。数字は もとの数×文字数ボーナス、星は5つ（{ln}文字の言葉）", {"name": c["name"]})
            over_x = pg.evaluate("() => { var bad = []; document.querySelectorAll('.scr.on *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width && (r.right > window.innerWidth + 1 || r.left < -1)) bad.push(el.className); }); return bad.slice(0, 4); }")
            ok(not over_x, "札の画面で、はみ出しがない", over_x)
            pg.click("#bSubmit"); pg.wait_for_timeout(900)
        # 3体目はふつうの言葉。対戦まで進める
        pg.evaluate("a => { var S = window.__t.S(); S.redraw = true; S.phase = 'edit'; window.__t.hand(a); }", list("くまはなとりさかみい")); pg.wait_for_timeout(120)
        for ch in "くま": pg.locator("#hand .tile:not(.used)", has_text=ch).first.click(force=True)
        pg.click("#bSubmit"); pg.wait_for_timeout(900)
        if pg.evaluate("() => window.__t.S().phase") == "choose": pg.locator("#opts .opt:not(.used)").first.click(); pg.wait_for_timeout(900)
        pg.click("#bSubmit"); pg.wait_for_timeout(3500)
        st = pg.evaluate("() => { var B = window.__t.B(); return B ? B.stage : null; }")
        ok(st in ("intro", "shown"), "3体そろって対戦が始まる", st)
        seen_over = []
        for k in range(16):
            pg.mouse.click(w / 2, h / 2); pg.wait_for_timeout(2100)
            seen_over += pg.evaluate("() => { var bad = []; document.querySelectorAll('.scr.on *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width && (r.right > window.innerWidth + 1 || r.left < -1)) bad.push(el.className); }); return bad.slice(0, 3); }")
            if pg.evaluate("() => window.__t.B().stage") == "result": break
        res = pg.evaluate("() => { var B = window.__t.B(), K = window.__kotodama; return {stage:B.stage, res:B.res, exp:B.me.map(function(m, i){ return K.duelResult(m, B.op[i]); })}; }")
        ok(res["stage"] == "result" and res["res"] == res["exp"], "対戦が最後まで進み、勝ち負けは今までどおりの計算", res)
        ok(not seen_over, "対戦の画面で、4けたの数字が出ても、はみ出しがない", seen_over[:3])
        ok(not errs, "ページのエラーなし", errs[:2])
        if w == 390:
            print("3. AIから受け取る言葉")
            r = pg.evaluate("""() => { var K = window.__kotodama;
              function names(l){ return K.tidy(l, "てすとよみ").map(function(e){ return e.name; }); }
              return {a:names([{name:"ためし甲", emoji:"🧪", g:"k", hp:1200, atk:800, note:"a"}]), b:names([{name:"ためし乙", emoji:"🧪", g:"k", hp:5000, atk:100, note:"a"}]),
                      c:names([{name:"ためし丙", emoji:"🧪", g:"k", hp:1203, atk:800, note:"a"}]), d:names([{name:"ためし丁", emoji:"🧪", g:"k", hp:300, atk:200, note:"a"}]),
                      e:names([{name:"ためし戊", emoji:"🧪", g:"k", hp:4995, atk:4995, note:"a"}]), f:names([{name:"ためし己", emoji:"🧪", g:"k", hp:100, atk:5000, note:"a"}])}; }""")
            ok(r["a"] == ["ためし甲"] and r["d"] == ["ためし丁"] and r["e"] == ["ためし戊"], "合計950をこえる言葉も受け取る（今までは捨てていた）", r)
            ok(r["b"] == [] and r["f"] == [] and r["c"] == [], "こわれた数字（4995より上、5きざみでない）は今までどおり捨てる", r)
            src = open("script.js", encoding="utf-8").read()
            ok("var RULE = 9," in src and 't:"hi", v:RULE' in src, "友だち対戦の決まりの番号は9（前の版とは対戦しない）")
        pg.close()
    b.close()
print(f"合計: ○ {n[0]} ／ × {n[1]}")
