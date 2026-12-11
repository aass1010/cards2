# 図鑑の世代：受付係の図鑑が作り直されたら、電話に覚えた前の判定を捨てる（第3版）
# 先に: node ../sim/daiyaku.js 8787 ／ python3 build.py
import json, urllib.request
from playwright.sync_api import sync_playwright
BASE = "http://127.0.0.1:8787"
def ctl(p, o=None): return json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/ctl/" + p, data=json.dumps(o or {}).encode(), method="POST")).read())
n = [0, 0]
def ok(c, label, extra=None):
    n[0 if c else 1] += 1; print(("  ○ " if c else "  × ") + label + ("" if c or extra is None else "  → " + str(extra)))
ctl("reset")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--no-first-run"])
    cx = b.new_context(viewport={"width": 390, "height": 740}); K = cx.new_page(); errs = []
    K.on("pageerror", lambda e: errs.append(str(e)))
    K.goto("file:///home/claude/game/test/index.html"); K.wait_for_timeout(2500)
    g1 = K.evaluate("() => localStorage.getItem('kotodama.gen.v1')")
    ok(bool(g1) and "." in g1, "ページは、受付係の図鑑の世代の番号を覚える：" + str(g1))
    K.evaluate("() => localStorage.setItem('kotodama.shared.v2', JSON.stringify({'てすとの': {t: Date.now(), l: []}}))")
    K.reload(); K.wait_for_timeout(2500)
    ok(K.evaluate("() => !!localStorage.getItem('kotodama.shared.v2')") and K.evaluate("() => localStorage.getItem('kotodama.gen.v1')") == g1, "世代が同じ間は、覚えた判定をそのまま使う")
    r = json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/exec", data=json.dumps({"op": "reset"}).encode(), method="POST")).read())   # 受付係に図鑑をよけさせる（シートの名前を変えてよけるのと同じ。新しいシートは番号が変わる）
    ok(r.get("ok") == 1, "受付係が図鑑をよけた", r)
    K.reload(); K.wait_for_timeout(2500)
    g2 = K.evaluate("() => localStorage.getItem('kotodama.gen.v1')")
    ok(g2 and g2 != g1 and K.evaluate("() => localStorage.getItem('kotodama.shared.v2')") is None, "図鑑が作り直されたら、覚えた前の判定を捨てる：" + str(g1) + " → " + str(g2))
    ok(not errs, "エラーなし", errs)
    b.close()
print("\n合計: ○ %d ／ × %d" % (n[0], n[1]))
