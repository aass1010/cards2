# えらぶ画面（候補2〜8つ）が、どの大きさの画面でも、上の札や下のボタンに重ならないかを調べる。受付係には届かない状態で動かす。
import sys, json
from playwright.sync_api import sync_playwright
STRESS = ".v,.n,.pt,.s,.rr b,.dmgf,.big,.rt,.logo,.th,.wn{letter-spacing:.24em}"
CHECK = open("t3.py", encoding="utf-8").read().split('CHECK = """')[1].split('"""')[0].replace("if (e.classList.contains('pn')) return;", "if (e.classList.contains('pn') || e.classList.contains('dmgf') || e.closest('.tres')) return;").replace("'.card,.mini,.pip,.pocket,.opt,.btn,.rr div'", "'.card,.mini,.pip,.side,.opt,.btn,.rr div'")
# 見えている部品どうしが重なっていないか（上から：札の帯、見出し、候補、知らせ、リンク、手札、ボタン）
OVER = """() => { function R(q){ var e = document.querySelector(q); if (!e) return null; var s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.hidden) return null; var r = e.getBoundingClientRect(); return r.height ? [q, Math.round(r.top), Math.round(r.bottom)] : null; }
  var a = ['#pips', '#ask', '#opts', '#word', '#cardwrap', '#msg', '#bDeep', '#handbox', '#acts'].map(R).filter(Boolean), bad = [];
  for (var i = 1; i < a.length; i++) if (a[i][1] < a[i - 1][2] - 1) bad.push(a[i - 1][0] + '(' + a[i - 1][2] + ') と ' + a[i][0] + '(' + a[i][1] + ') が重なる');
  var st = document.getElementById('stage'); if (st.scrollHeight > st.clientHeight + 1) bad.push('stage があふれている ' + st.scrollHeight + '>' + st.clientHeight);
  if (document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth) bad.push('ページがスクロールする');
  return bad; }"""
NAMES = [["神","⛩️","神様"],["紙","📄","書くもの"],["髪","💇","頭の毛"],["上","⬆️","うえのほう"],["加味","🧂","足しあわせること"],["守","🏯","国司の長官"],["香美","🗾","高知の市"],["虎杖悠仁（呪術廻戦）","🦷","とても長い説明がここに入る"]]
ng = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--disable-sync", "--disable-component-update", "--no-first-run"])
    for (W, H) in [(375, 548), (375, 600), (390, 664), (402, 700), (390, 740), (430, 840)]:
        pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        pg.goto("file:///home/claude/game/test/index.html"); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }");   # 前からある検査は、大きな図鑑なし・時計ゆるめで（受付係とのやりとりや見た目を見るため） pg.add_style_tag(content=STRESS); pg.wait_for_timeout(300)
        pg.click("#bStart"); pg.wait_for_timeout(250)
        line = []
        for n in range(2, 9):
            for link in ([True, False] if n < 8 else [False]):
                pg.evaluate("([l, link]) => { window.__t.opts(l.map(function(x){ return {name:x[0], emoji:x[1], g:'k', hp:50, atk:50, note:'', gloss:x[2]}; }), 'かみ', link); }", [NAMES[8 - n:] if n < 8 else NAMES, link])
                pg.wait_for_timeout(60)
                if link != pg.locator("#bDeep").is_visible(): ng += 1; print("  × リンクの出かたが想定とちがう", W, H, n, link)
                bad = pg.evaluate(OVER) + pg.evaluate(CHECK)
                tight = pg.evaluate("() => document.getElementById('sBuild').classList.contains('tight')")
                line.append(f"{n}{'+' if link else ''}{'*' if tight else ''}{'*' if pg.evaluate("() => document.getElementById('sBuild').classList.contains('tight2')") else ''}{'×' if bad else ''}")
                if bad: ng += 1; print(f"  × {W}×{H} 候補{n}{' リンクあり' if link else ''}: {bad}")
                if (W, H, n, link) in [(375, 600, 3, True), (375, 600, 8, False), (402, 700, 7, True), (375, 548, 7, True)]: pg.screenshot(path=f"shots/c_{W}x{H}_{n}.png")
        # えらぶのをやめたら、手札が戻るか
        pg.click("#bClear"); pg.wait_for_timeout(80)
        back = pg.evaluate("() => !document.getElementById('sBuild').classList.contains('tight') && getComputedStyle(document.getElementById('handbox')).display !== 'none'")
        if not back: ng += 1
        print(f"{W}×{H}: " + " ".join(line) + ("  | やめると手札が戻る" if back else "  | × 手札が戻らない"))
        pg.close()
    b.close()
print("（数字＝候補の数、+＝「ほかの意味をさがす」あり、*＝手札をかくした、**＝さらに候補の札をつめた、×＝重なり）")
print("重なり:", ng); sys.exit(1 if ng else 0)
