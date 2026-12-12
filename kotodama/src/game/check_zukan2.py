# 大きな図鑑（手で書いた第2部）の点検。z2/*.txt を名前の順につなげて zukan2.txt を作り、決まりに合わない行があれば止める。
#   python3 check_zukan2.py        点検して zukan2.txt を書き出す
import glob, os, sys, collections, unicodedata
BASE = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん"
MAP = {}
for a, b in zip("がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ", "かきくけこさしすせそたちつてとはひふへほはひふへほ"): MAP[a] = b
for a, b in zip("ぁぃぅぇぉゃゅょっ", "あいうえおやゆよつ"): MAP[a] = b
# のばす音の決まり（v0.48）：前の文字と母音が同じ「あいうえお」の札は、「ー」の代わりになる（こおすたあ＝こーすたー）。
# 「ー」の札は1組に1枚までなので、図鑑の読みに「ー」が2つ以上あるときは、残りを母音の札で作れるかを見る（同じ札は2枚まで）
BOIN = {}
for _v, _ks in (("あ", "あかさたなはまやらわがざだばぱぁゃ"), ("い", "いきしちにひみりぎじぢびぴぃ"), ("う", "うくすつぬふむゆるぐずづぶぷぅゅ"), ("え", "えけせてねへめれげぜでべぺぇ"), ("お", "おこそとのほもよろをごぞどぼぽぉょ")):
    for _k in _ks: BOIN[_k] = _v
def yomi_bad(r):
    if not (2 <= len(r) <= 10): return "長さ"
    if r[0] in "ーんっ": return "はじまり"
    if "ーー" in r: return "ーが続いている"
    base = collections.Counter(); bars = []   # bars：それぞれの「ー」の代わりになる母音（前が「ん」「っ」なら、代わりはない）
    for k, ch in enumerate(r):
        if ch == "ー": bars.append(BOIN.get(r[k - 1])); continue
        b = MAP.get(ch, ch)
        if b not in BASE: return "文字 " + ch
        base[b] += 1
    for k, v in base.items():
        if v > 2: return "同じ文字が3個 " + k
    for tile in range(-1, len(bars)):   # tile：「ー」の札を使う場所（-1 は、使わない）
        cnt = collections.Counter(base); ok = True
        for k, v in enumerate(bars):
            if k == tile: continue
            if v is None: ok = False; break
            cnt[v] += 1
            if cnt[v] > 2: ok = False; break
        if ok: return ""
    return "ーが%d個あって、札で作れない（ーの札は1枚。残りは同じ母音の札で代わりにするが、足りない）" % len(bars)
hand = collections.defaultdict(list)
same = {}   # 同じ表記なら、どの読みでも同じ札（絵・ジャンル・数字・ひとことまで同じ）。2026-12-11 まさちゃんの決まり：「結果の漢字が一緒なら全く同じものなので同じ点数。ちがうのは打った文字数の％だけ」。意味がちがう言葉は、表記を書き分ける（例：空（から）、平和（麻雀））
handbad = 0
for line in open("zukan.txt", encoding="utf-8"):
    p = line.rstrip("\n").split("|")
    if len(p) == 7:
        hand[p[0]].append(p[1])
        h0 = same.setdefault(p[1], (tuple(p[2:]), "手書きの図鑑 " + p[0]))
        if h0[0] != tuple(p[2:]): handbad += 1; print("× 手書きの図鑑の中で、同じ表記なのに中身がちがう:", line.strip(), "（", h0[1], "）")
out, seen, bad, warn = [], {}, 0, 0
done = set(); per = collections.Counter(); genres = collections.Counter(); files = sorted(glob.glob("z2/*.txt"))
for f in files:
    for n, line in enumerate(open(f, encoding="utf-8"), 1):
        line = line.rstrip("\n").strip()
        if not line or line.startswith("#"): continue
        p = line.split("|"); where = f"{f}:{n}"
        def err(msg):
            global bad; bad += 1; print("×", where, msg, line)
        if len(p) == 2 and p[1] == "=":
            if p[0] not in hand: err("手書きの図鑑にない読みに「=」")
            if p[0] in done: err("同じ読みの印が2回")
            done.add(p[0]); out.append(line); continue
        if len(p) != 7: err("区切りの数"); continue
        r, name, emo, g, hp, atk, note = p
        y = yomi_bad(r)
        if y: err("読み：" + y); continue
        if not name or not note or not emo: err("空の欄"); continue
        if all(ord(c) < 0x2000 for c in emo): err("絵文字でない")
        if any(c in "|`$\\<>" for c in name + note): err("使えない記号")
        if g not in "afnophcmkx" or len(g) != 1: err("ジャンル")
        try: hp, atk = int(hp), int(atk)
        except ValueError: err("数値"); continue
        if hp % 5 or atk % 5 or hp < 5 or atk < 5: err("5きざみでない")
        # 2026-12-13：合計950の上限をなくした（まさちゃんの決まり）。ただし、打ちまちがい（450 のつもりで 4500）を止めるために、
        # 950をこえる行は、名前に「_ue」が入ったファイルにだけ書ける。HP・攻撃はそれぞれ 4995 まで（2倍になっても4けた）。
        if hp > 4995 or atk > 4995: err("HP・攻撃は4995まで（こわれた数字の止め）")
        if hp + atk > 950 and "_ue" not in os.path.basename(f): err("合計が950をこえる行は、名前に _ue が入ったファイルにだけ書ける")
        if (r, name) in seen: err("同じ読みと表記が2回（前は " + seen[(r, name)] + "）")
        if name in hand.get(r, []): err("手書きの図鑑にもうある")
        if note in ("ひとつ", "ひとまず", "ひとはこ", "おなじ", "よみちがい", "かり", "あとで"): err("書きかけの行")
        if len(note) > 12: err("ひとことが長い（" + str(len(note)) + "字）")
        elif len(note) > 10: warn += 1
        if len(name) > 14: err("表記が長い")
        s0 = same.setdefault(name, (tuple(p[2:]), where + " " + r))
        if s0[0] != tuple(p[2:]): err("同じ表記なのに札の中身がちがう（" + s0[1] + " では " + "|".join(s0[0]) + "）。同じものなら写す。意味がちがうなら表記を書き分ける")
        seen[(r, name)] = where; done.add(r); per[r] += 1; genres[g] += 1; out.append(line)
many = [r for r in per if per[r] + len(hand.get(r, [])) > 8]
for r in many: print("△ 候補が8つをこえる（うしろは出ない）:", r, per[r] + len(hand.get(r, [])))
left = sorted(set(hand) - done)
print("言葉", len(seen), "／読み", len(done), "（うち、手書きの図鑑の読み", len(done & set(hand)), "／", len(hand), "）／ジャンル", dict(sorted(genres.items())), "／ひとこと11〜12字", warn)
if "-v" in sys.argv: print("まだ見ていない手書きの読み:", " ".join(left))
bad += handbad
if bad: print("× 直すところ:", bad); sys.exit(1)
open("zukan2.txt", "w", encoding="utf-8").write("\n".join(out) + "\n")
print("zukan2.txt に書き出した:", len(out), "行")
