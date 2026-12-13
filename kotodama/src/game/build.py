import json, sys, os, re
W = {"あ": 16, "い": 47, "う": 62, "え": 12, "お": 21, "か": 49, "き": 36, "く": 29, "け": 15, "こ": 35, "さ": 23, "し": 61, "す": 18, "せ": 11, "そ": 13, "た": 34, "ち": 17, "つ": 28, "て": 13, "と": 32, "な": 18, "に": 10, "ぬ": 4, "ね": 10, "の": 13, "は": 27, "ひ": 21, "ふ": 17, "へ": 5, "ほ": 17, "ま": 24, "み": 22, "む": 9, "め": 10, "も": 13, "や": 21, "ゆ": 18, "よ": 22, "ら": 23, "り": 24, "る": 10, "れ": 7, "ろ": 13, "わ": 9, "ん": 62, "ー": 14}
z = open("zukan.txt", encoding="utf-8").read().strip()
assert "`" not in z and "${" not in z and "\\" not in z
# 大きな図鑑（手で書いた第2部）。check_zukan2.py を通ったものだけを入れること
z2 = open("zukan2.txt", encoding="utf-8").read().strip() if os.path.exists("zukan2.txt") else ""
assert "`" not in z2 and "${" not in z2 and "\\" not in z2
script = open("script.js", encoding="utf-8").read().rstrip()
t = open("template.html", encoding="utf-8").read().replace("__SCRIPT__", script.replace("/*__SOUND__*/", open("sound.js", encoding="utf-8").read().rstrip()))
assert t.count("`__ZUKAN2__`") == 1 and t.count("`__ZUKAN__`") == 1 and t.count("__WEIGHTS__") == 1 and t.count('"__UKETSUKE__"') == 1 and t.count('"__NTFY__"') == 1 and t.count("`__SKIP__`") == 1
# 受付係の図鑑にあっても、候補に出さない「読み|表記」（図鑑の言葉の、書き方ちがい など）。uke_skip.txt（# で始まる行は、覚え書き）
sk = [l.strip() for l in open("uke_skip.txt", encoding="utf-8") if l.strip() and not l.startswith("#")] if os.path.exists("uke_skip.txt") else []
zr = set(l.split("|")[0] for l in (z + "\n" + z2).split("\n") if "|" in l)
for l in sk:
    assert re.fullmatch(r"[ぁ-ゖー]{1,10}\|[^|`\\$\s]{1,16}", l), "uke_skip.txt の形がちがう: " + l
    assert l.split("|")[0] in zr, "uke_skip.txt：図鑑にない読み（書いても何も起きない）: " + l
assert len(sk) == len(set(sk)), "uke_skip.txt に同じ行が2つある"
# 受付係の場所：config.json の uketsuke（まさちゃんがGoogleで公開したときに出るURL）。空なら、手書きの図鑑だけで遊ぶページになる
conf = json.load(open("config.json", encoding="utf-8")) if os.path.exists("config.json") else {}
uk = conf.get("uketsuke", "")
assert uk == "" or re.fullmatch(r"https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec", uk), "受付係のURLの形がちがう"
assert "sk-ant-" not in t, "鍵らしい文字がページに入っている"
# ゲームマスターの博士の顔（hakase.png。まさちゃんが用意した絵の、顔のところを132pxに小さくしたもの）。ページ1枚で動くように、絵もページの中に入れる
import base64
hk = base64.b64encode(open("hakase.png", "rb").read()).decode()
assert t.count("__HAKASE__") == 1 and len(hk) < 20000
t = t.replace("__HAKASE__", hk)
filled = t.replace("`__SKIP__`", "`" + "\n".join(sk) + "`").replace("`__ZUKAN2__`", "`" + z2 + "`").replace("__ZUKAN__", z).replace("__WEIGHTS__", json.dumps(W, ensure_ascii=False))
# 友だち対戦の通り道：config.json の ntfy（札の卓と同じ ntfy.sh）。空なら、友だち対戦のボタンを出さない
nt = conf.get("ntfy", "https://ntfy.sh")
assert nt == "" or re.fullmatch(r"https://[a-z0-9.-]+", nt), "通り道のURLの形がちがう"
out = filled.replace('"__UKETSUKE__"', json.dumps(uk)).replace('"__NTFY__"', json.dumps(nt))
os.makedirs("dist", exist_ok=True); os.makedirs("test", exist_ok=True)
open("dist/index.html", "w", encoding="utf-8").write(out)
ver = re.search(r'class="ver">\s*(v\d+\.\d+)', out).group(1)
open("dist/version.txt", "w", encoding="utf-8").write(ver + "\n")   # ページが「新しい版が出ているか」を見るための、小さなファイル
# 検査用：受付係の代役（sim/daiyaku.js）につなぐ。小さな窓口（__t）も足す
tout = filled.replace('"__UKETSUKE__"', json.dumps(os.environ.get("KOTODAMA_TEST_URL", "http://127.0.0.1:8787/exec"))).replace('"__NTFY__"', json.dumps(os.environ.get("KOTODAMA_TEST_NTFY", "http://127.0.0.1:8788")))
hook = 'PICKWAIT = 0; /* 検査用ページでは、「引き直す」の2回押しの止め（本番は0.35秒）を、はじめは切っておく。t27 が pickwait(350) で入れて確かめる */ AG_READY = true; /* 検査用ページでは、おまけの引き直しを「使える」にしておく（本番は、いったん外してある。作りがこわれていないかを t32 が見つづける） */ try { agOn = localStorage.getItem(AG_KEY) === "1"; } catch (e){ agOn = false; } agPaint(); /* 検査用ページでは、おまけの引き直しを、はじめは「なし」にしておく（前からの検査が、今までの決まりのまま回るように）。t32 が「あり」を押して確かめる。本番のはじめは「あり」 */ window.__t = {pickwait:function(n){ PICKWAIT = n; }, snd:function(){ return {state: AC && AC.state, bgm: bgmName, mode: sndMode, timer: !!bgmTimer}; }, S:function(){return S;}, B:function(){return B;}, N:function(){return N;}, gm:function(i){ GMI = i; }, big:function(on){ if (!on){ BIG.clear(); NAMEIDX = null; Object.keys(DONE).forEach(function(k){ delete DONE[k]; }); } }, times:function(w, m, g, h){ T_WORD = w; T_MADE = m; T_GO = g; if (h != null) T_HURRY = h; }, hand:function(a){ S.hand = a.map(function(b){ return {id:++uid, b:b, v:0, kept:false}; }); S.word = []; S.gone = []; /* 検査が手札を入れ直した時は、「この1体で手放した文字」の覚えも空にする */ render(); }, pk:function(a){ S.pk = [0, 1].map(function(i){ return a && a[i] ? {id:++uid, b:a[i], v:0} : null; }); S.word = S.word.filter(function(id){ return !!findTile(id); }); S.arm = -1; render(); }, save:saveReg, load:loadReg, opts:function(list, r, link){ S.opts = list; S.optR = r; S.deepR = link ? r : ""; S.phase = "choose"; setMsg("えらぶまで、強さは見えない"); render(); }};\n})();'
i = tout.rindex("})();")
open("test/index.html", "w", encoding="utf-8").write(tout[:i] + hook + tout[i + 5:])
print("built", len(out.encode("utf-8")), "bytes", "| 受付係:", uk or "（まだなし）")

# 受付係のプログラム：手書きの図鑑の表記（読み → 表記）と、判定テストの読みを入れて作る
base = {}
for line in z.split("\n"):
    p = line.split("|"); assert len(p) == 7, line
    base.setdefault(p[0], []).append(p[1])
nhand = sum(len(v) for v in base.values())
base_hand = {k: list(v) for k, v in base.items()}   # 検査用：手書きの図鑑の表記だけ
for line in open("zukan2.txt", encoding="utf-8").read().split("\n"):   # 大きな図鑑の表記も知らせる（くわしく調べるとき、同じ言葉をAIが出し直さないように）
    p = line.split("|")
    if len(p) == 7 and p[1] not in base.setdefault(p[0], []): base[p[0]].append(p[1])
tb = script[script.index("var TESTS = ["):]; tb = tb[:tb.index("];")]
tests = re.findall(r'\["([ぁ-んー]+)",\[', tb)
assert len(tests) >= 61 and len(set(tests)) == len(tests) and nhand == len(z.split("\n")), (len(tests), len(base))
g = open("../uketsuke/uketsuke.template.gs", encoding="utf-8").read()
assert g.count("__BASE__") == 1 and g.count("__TEST_YOMI__") == 1 and g.count("__CONF_DEFAULT__") == 1
# AIへの頼み方（uketsuke/prompt5.json。受付係 第5版から。第4版までは prompt.json）。GitHubに置くものと同じ中身を、読めないときのために内蔵もする
assert "PICKWAIT = 350" in open("script.js", encoding="utf-8").read(), "本番の2回押しの止めが 0.35秒でなくなっている"
assert 'agOn = localStorage.getItem(AG_KEY) !== "0"' in open("script.js", encoding="utf-8").read(), "本番のおまけの引き直しのはじめが「あり」でなくなっている"
assert "var AG_READY = false;" in open("script.js", encoding="utf-8").read(), "おまけの引き直しが、本番で出るようになっている（まさちゃんが「戻そう」と言うまでは false。戻す時は、この行も直す）"
pj = json.load(open("../uketsuke/prompt5.json", encoding="utf-8"))
assert isinstance(pj.get("ue"), list) and len(pj["ue"]) == 3 and all(1 < x <= 4 for x in pj["ue"]) and '"ue":0' in "\n".join(pj["judge"]), "prompt5.json に、950の上の段（ue）の決まりがない"
assert "<<r>>" in "\n".join(pj["judge"]) and "<<known>>" in "\n".join(pj["judge"]) and "<<deep>>" in "\n".join(pj["judge"])
g = g.replace("__CONF_DEFAULT__", json.dumps(pj, ensure_ascii=False, separators=(",", ":")))
g_hand = g.replace("__BASE__", json.dumps(base_hand, ensure_ascii=False, separators=(",", ":"))).replace("__TEST_YOMI__", json.dumps(tests, ensure_ascii=False, separators=(",", ":")))
g = g.replace("__BASE__", json.dumps(base, ensure_ascii=False, separators=(",", ":"))).replace("__TEST_YOMI__", json.dumps(tests, ensure_ascii=False, separators=(",", ":")))
assert "sk-ant-" not in g.replace("sk-ant- で始まる", "").replace("/^sk-ant-/", ""), "鍵らしい文字が受付係のプログラムに入っている"
open("../uketsuke/uketsuke.gs", "w", encoding="utf-8").write(g)
# 図鑑の表記の一覧（読み → 表記）を、読みのはじめの文字ごとに分けて dist/base/ に置く（公開する）。受付係（第4版から）は、ここを読む。
# こうしておけば、図鑑に言葉を足しても、受付係を貼り直さなくてよい。ファイル名は、はじめの文字の番号（あ＝3042.json）
import shutil
shutil.rmtree("dist/base", ignore_errors=True); os.makedirs("dist/base")
shard = {}
for ch in "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽぁぃぅぇぉゃゅょっ": shard["%x" % ord(ch)] = {}   # 言葉が1つもない文字にも、空の一覧を置く（受付係が「読めなかった」とまちがえて、何度も読みに来ないように）
for k, v in base.items(): shard.setdefault("%x" % ord(k[0]), {})[k] = v
big = 0
for code, o in shard.items():
    t = json.dumps(o, ensure_ascii=False, separators=(",", ":")); big = max(big, len(t))
    open("dist/base/%s.json" % code, "w", encoding="utf-8").write(t)
assert big < 30000, ("受付係が覚えておける大きさ（1つ3万字まで）をこえた。分け方を細かくすること", big)
# 検査用（貼らない）：手書きの図鑑の表記だけを知っている受付係。前からの検査は、こちらで回す。ちがいは BASE の1行だけ
d = [i for i, (x, y) in enumerate(zip(g.split("\n"), g_hand.split("\n"))) if x != y]
assert len(g.split("\n")) == len(g_hand.split("\n")) and len(d) == 1 and g.split("\n")[d[0]].startswith("const BASE = "), d
open("../sim/uketsuke.test.gs", "w", encoding="utf-8").write(g_hand)
print("uketsuke.gs", len(g.encode("utf-8")), "bytes |", len(base), "読み", len(tests), "テスト語 | 一覧", len(shard), "こ（いちばん大きいもの", big, "字）")
