# 測る言葉の一覧（hakaru.json）を作る。図鑑の言葉から、ジャンルごと・強さの段ごとに、かたよりなく選ぶ（基準の言葉と、頼み方の文章に出てくる言葉はのぞく）。
# 受付係（第5版）の「測る」が、この読みを1つずつ、答えを見せずにAIに聞く。返ってきた数字を、図鑑の数字とくらべる（くらべる道具は work_c/hakaru_cmp.py）。
# 公開するのは読みの一覧だけ（数字は入れない）。答え（図鑑の表記と数字）は hakaru_key.json に書く（公開しない）。
# 使い方: uketsuke/ の中で python3 make_hakaru.py
import json, random, collections
random.seed(20261213)
rows, by_r = [], collections.defaultdict(set)
for f in ("../game/zukan.txt", "../game/zukan2.txt"):
    for l in open(f, encoding="utf-8"):
        p = l.rstrip("\n").split("|")
        if l.startswith("#") or len(p) != 7: continue
        rows.append((p[0], p[1], p[3], int(p[4]), int(p[5]), f.endswith("a19_ue.txt"))); by_r[p[0]].add(p[1])
names_r = collections.defaultdict(set)
for r, n, g, hp, atk, _ in rows: names_r[n].add(r)
text = "\n".join(json.load(open("prompt5.json", encoding="utf-8"))["judge"]) + "\n".join(json.load(open("prompt5_tameshi.json", encoding="utf-8"))["judge"])
ue_names = set()
for l in open("../game/z2/a19_ue.txt", encoding="utf-8"):
    p = l.rstrip("\n").split("|")
    if not l.startswith("#") and len(p) == 7: ue_names.add(p[1])
def ok(r, n, g, hp, atk):
    if not (3 <= len(r) <= 8) or len(by_r[r]) != 1 or len(names_r[n]) != 1: return False   # その読みの言葉は1つだけ、その表記の読みも1つだけ
    if n in text or n in ue_names: return False
    if g == "p" and hp == 90 and atk == 60: return False        # 人の属性は、決まりで 90/60 に固定
    if any(ch in n for ch in "（）"): return False                # 表記を書き分けたもの（千鳥（忍術）など）は、AIの表記と合わない
    return True
pick = []
for g in "afnophcmkx":
    xs = sorted([x for x in rows if x[2] == g and ok(*x[:5])], key=lambda x: x[3] + x[4])
    k = 22; step = len(xs) / k
    for i in range(k):
        seg = xs[int(i * step):int((i + 1) * step)]
        if seg: pick.append(random.choice(seg))
ue = [x for x in rows if x[1] in ue_names]
seen = set(); out = []
for x in pick + ue:
    if x[0] in seen: continue
    seen.add(x[0]); out.append(x)
random.shuffle(out)
json.dump({"v": 1, "ys": [x[0] for x in out]}, open("hakaru.json", "w", encoding="utf-8"), ensure_ascii=False)
json.dump({x[0]: {"name": x[1], "g": x[2], "hp": x[3], "atk": x[4], "ue": 1 if x[3] + x[4] > 950 else 0} for x in out}, open("hakaru_key.json", "w", encoding="utf-8"), ensure_ascii=False)
c = collections.Counter(x[2] for x in out); print(len(out), "語", dict(c), "／950の上", sum(1 for x in out if x[3] + x[4] > 950))
