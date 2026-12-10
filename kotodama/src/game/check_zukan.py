import sys, collections, json
BASE = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん"
MAP = {}
for a, b in zip("がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ", "かきくけこさしすせそたちつてとはひふへほはひふへほ"): MAP[a] = b
for a, b in zip("ぁぃぅぇぉゃゅょっ", "あいうえおやゆよつ"): MAP[a] = b
seen = {}; bad = 0; tiers = collections.Counter(); genres = collections.Counter(); lens = collections.Counter()
rows = []
for n, line in enumerate(open("zukan.txt", encoding="utf-8"), 1):
    line = line.rstrip("\n")
    if not line: continue
    p = line.split("|")
    if len(p) != 7: print("FIELDS", n, line); bad += 1; continue
    r, name, emo, g, hp, atk, note = p
    hp, atk = int(hp), int(atk)
    for ch in r:
        if ch != "ー" and MAP.get(ch, ch) not in BASE: print("CHAR", n, r, ch); bad += 1
    if (r, name) in seen: print("DUP", n, r, name); bad += 1
    seen[(r, name)] = n
    if hp % 5 or atk % 5 or hp < 5 or atk < 5: print("NUM", n, r, hp, atk); bad += 1
    if hp + atk > 950: print("TOTAL", n, r, hp + atk); bad += 1
    if len(r) < 2 or len(r) > 8: print("LEN", n, r); bad += 1
    if len(note) > 10: print("NOTE long", n, r, note, len(note))
    if g not in "afnophcmxk": print("GENRE", n, r, g); bad += 1
    t = hp + atk
    mult = 1 + 0.1 * min(4, max(0, len(r) - 2)); ft = round(t * mult)
    tiers[1 if ft < 180 else 2 if ft < 400 else 3 if ft < 650 else 4 if ft < 900 else 5] += 1
    genres[g] += 1; lens[len(r)] += 1
    rows.append(r)
print("entries", len(seen), "bad", bad)
print("stars", sorted(tiers.items()), "genres", sorted(genres.items()), "lens", sorted(lens.items()))
# kana weights from the general word list + zukan readings
freq = collections.Counter()
words = open("../sim/words.txt", encoding="utf-8").read().split() + rows
for w in set(words):
    for ch in w:
        if ch == "ー": continue
        b = MAP.get(ch, ch)
        if b in BASE: freq[b] += 1
tot = sum(freq.values())
w = {k: max(4, round(1000 * freq[k] / tot)) for k in BASE}
print(json.dumps(w, ensure_ascii=False))
