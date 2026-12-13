# v0.70：虹（2026-12-13 まさちゃん「片方の数値 もしくは両方の数値 枠虹にかえる？ どっちがいいかな いま上限が金でしょ」→「進めて」）
#   HPか攻撃の片方でも1000以上（4けた）の札は、帯と枠が虹。そうでない札は今までどおり（合計900以上は金）。星の数は合計で決まるまま（5つまで）。
#   この検査の出力には、本物の札の数字を出さない。区切りの確かめには、検査用の作り物の言葉を使う。
# 先に: python3 build.py
from playwright.sync_api import sync_playwright
PAGE = "file:///home/claude/game/test/index.html"
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)[:300]))
# 2文字の読み（文字数ボーナスなし）にして、区切りちょうどを確かめる
ADD = [["ぬぴ", "虹の一", "🌈", "k", 1000, 5, "HPが千"], ["ぬぺ", "虹の二", "🌈", "k", 5, 1000, "攻撃が千"], ["ぬぽ", "金の三", "🥇", "k", 995, 995, "どちらも千の手前"]]
LOOK = """() => { var c = document.querySelector('#stage .card'), t = c.querySelector('.top'), cs = getComputedStyle(c), ts = getComputedStyle(t), S = window.__t.S(), f = S.fighters[S.fighters.length - 1];
  return {niji:c.dataset.niji === '1', star:c.dataset.star, band:ts.backgroundImage.indexOf('linear-gradient') >= 0 && ts.animationName.indexOf('nijiband') >= 0, gold:ts.backgroundImage.indexOf('repeating-linear-gradient') >= 0,
          border:cs.backgroundImage.split('linear-gradient').length >= 3 && cs.borderTopColor === 'rgba(0, 0, 0, 0)', fstar:f.star, big:Math.max(f.hp, f.atk) >= 1000}; }"""
OVER = "() => { var bad = []; document.querySelectorAll('.scr.on *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width && (r.right > window.innerWidth + 1 || r.left < -1 || r.bottom > window.innerHeight + 1)) bad.push(el.id || el.className); }); return bad.slice(0, 4); }"
def make(pg, rd, name=None):
    fill = [c for c in "くまはなとりさ" if c not in rd][:10 - len(rd)]
    pg.evaluate("a => { var S = window.__t.S(); S.redraw = true; S.phase = 'edit'; window.__t.hand(a); }", list(rd) + fill); pg.wait_for_timeout(120)
    for ch in rd: pg.locator("#hand .tile:not(.used)", has_text=ch).first.click(force=True); pg.wait_for_timeout(50)
    pg.click("#bSubmit"); pg.wait_for_timeout(900)
    if pg.evaluate("() => window.__t.S().phase") == "choose":
        (pg.locator("#opts .opt:not(.used)", has_text=name) if name else pg.locator("#opts .opt:not(.used)")).first.click(); pg.wait_for_timeout(900)
    pg.wait_for_timeout(400)
def start(pg):
    pg.goto(PAGE); pg.wait_for_timeout(700); pg.evaluate("() => window.__t.times(99000, 99000, 99000)")
    pg.evaluate("a => { var K = window.__kotodama; a.forEach(function(p){ K.BIG.set(p[0], [{r:p[0], name:p[1], emoji:p[2], g:p[3], hp:p[4], atk:p[5], note:p[6], gloss:''}]); }); }", ADD)
    pg.click("#bStart"); pg.wait_for_timeout(300)
# 図鑑から：片方が1000以上になる本物の言葉を1つ、合計900以上でどちらも1000未満の本物の言葉を1つ
r5 = lambda x: int(x / 5.0 + 0.5) * 5
real_niji = real_gold = None
for f in ("zukan2.txt",):
    for l in open(f, encoding="utf-8"):
        p = l.rstrip("\n").split("|")
        if l.startswith("#") or len(p) != 7 or any(ch in p[0] for ch in "ーぁぃぅぇぉ"): continue
        ln = len(p[0]); m = 2.0 if ln >= 10 else 1 + max(0, ln - 2) / 10; hp, atk = r5(int(p[4]) * m), r5(int(p[5]) * m)
        if not real_niji and max(hp, atk) >= 1000 and ln <= 8: real_niji = (p[0], p[1])
        if not real_gold and hp + atk >= 900 and max(hp, atk) < 1000 and 3 <= ln <= 5: real_gold = (p[0], p[1])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    for w, h in ((393, 852), (320, 568)):
        pg = b.new_page(viewport={"width": w, "height": h}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        print(f"{w}×{h}")
        start(pg); make(pg, "ぬぴ", "虹の一"); a = pg.evaluate(LOOK); o1 = pg.evaluate(OVER)
        ok(a["niji"] and a["band"] and a["border"] and not a["gold"] and not o1, "HPがちょうど1000の札は、帯も枠も虹。はみ出しなし", [a, o1])
        ok(a["star"] == "5" and a["fstar"] == 5, "星は今までどおり合計で決まる（5つまで）", a)
        pg.click("#bSubmit"); pg.wait_for_timeout(1000); make(pg, "ぬぺ", "虹の二"); a2 = pg.evaluate(LOOK)
        ok(a2["niji"] and a2["band"], "攻撃がちょうど1000の札も虹（片方だけでよい）", a2)
        pg.click("#bSubmit"); pg.wait_for_timeout(1000); make(pg, "ぬぽ", "金の三"); a3 = pg.evaluate(LOOK)
        ok(not a3["niji"] and a3["gold"] and not a3["band"] and a3["star"] == "5", "どちらも995の札は虹にならない。今までどおり金", a3)
        pg.click("#bSubmit"); pg.wait_for_timeout(3500)
        mini = pg.evaluate("() => { var B = window.__t.B(); return {stage:B && B.stage, cards:Array.from(document.querySelectorAll('.scr.on .card, .scr.on .mini')).map(function(c){ return c.dataset.niji === '1'; })}; }")
        ok(mini["stage"] in ("intro", "shown") and not pg.evaluate(OVER), "対戦の画面まで進む。はみ出しなし", mini)
        pg.mouse.click(w / 2, h / 2); pg.wait_for_timeout(1600)
        bt = pg.evaluate("() => Array.from(document.querySelectorAll('.scr.on .card')).map(function(c){ return [c.querySelector('.nm') ? c.querySelector('.nm').textContent : '', c.dataset.niji === '1']; })")
        ok(any(x[0] == "虹の一" and x[1] for x in bt), "対戦の画面の札も虹になる", bt)
        # 本物の言葉
        if real_niji and real_gold:
            start(pg); make(pg, real_niji[0], real_niji[1]); r1 = pg.evaluate(LOOK)
            ok(r1["niji"] == r1["big"] and r1["niji"], "図鑑の言葉でも、片方が1000以上なら虹", {"niji": r1["niji"]})
            pg.click("#bSubmit"); pg.wait_for_timeout(1000); make(pg, real_gold[0], real_gold[1]); r2 = pg.evaluate(LOOK)
            ok(not r2["niji"] and r2["gold"] and not r2["big"], "図鑑の言葉で、合計900以上でも4けたがなければ金のまま", {"niji": r2["niji"], "gold": r2["gold"]})
        else: ok(False, "図鑑から、確かめ用の言葉が見つからない", [real_niji, real_gold])
        ok(not errs, "ページのエラーなし", errs[:2]); pg.close()
    b.close()
print(f"合計: ○ {n[0]} ／ × {n[1]}")
