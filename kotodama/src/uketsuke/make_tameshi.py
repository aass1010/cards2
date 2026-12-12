# ためしの頼み方（prompt5_tameshi.json）を作る。強さの段を「種類の名前」で説明するのをやめ、ジャンルごとに、弱い〜強いの基準の言葉を並べる。
# 基準の言葉の数字は、図鑑から入れる（打ちまちがいをなくす。図鑑の数字を変えたら、これを回し直す）。
# 書く時の決まり（指示書 12月13日 0時13分）：「〜しない」で書かず、やることを書く／種類の名前で強さを説明しない／見本は強い方と弱い方を同じ数だけ／950の上は数字を書かせない。
# 使い方: uketsuke/ の中で python3 make_tameshi.py
import json
Z = {}
for f in ("../game/zukan.txt", "../game/zukan2.txt"):
    for l in open(f, encoding="utf-8"):
        p = l.rstrip("\n").split("|")
        if l.startswith("#") or len(p) != 7: continue
        Z.setdefault(p[1], (int(p[4]), int(p[5])))
LADDER = [
    ("どうぶつ", "蟻 鼠 鳩 猫 犬 鹿 馬 狼 パンダ 熊 ライオン 象 シャチ 恐竜 ティラノサウルス"),
    ("たべもの", "飴 豆腐 おにぎり ラーメン カレー ステーキ 餅"),
    ("しぜん", "花 雨 石 雲 川 森 炎 砂漠 嵐 山 雷 台風 月 海 地球 太陽 宇宙"),
    ("もの", "紙 傘 椅子 スマホ 剣 車 船 飛行機 城 ロケット 戦車"),
    ("ひと", "赤ちゃん 子供 人 先生 社長 警察 兵士 王 忍者 侍 騎士 魔法使い 将軍 皇帝 横綱 勇者"),
    ("れきし", "卑弥呼 石川五右衛門 坂本龍馬 沖田総司 豊臣秀吉 徳川家康 織田信長 宮本武蔵 関羽 呂布"),
    ("キャラ", "野比のび太 江戸川コナン ピカチュウ マリオ 我妻善逸 伏黒恵 竈門炭治郎 ミカサ リヴァイ うずまきナルト ルフィ 五条悟"),
    ("でんせつ", "スライム 河童 幽霊 天狗 鬼 悪魔 竜 魔王 神"),
    ("ものごと", "あくび 寝坊 宿題 仕事 試験 税金 戦争 時間 世界 無限"),
    ("そのた（国・県・市）", "熱海 鳥取 長崎 奈良 横浜 京都 東京 日本 アジア アメリカ"),
]
lines = []
for g, ws in LADDER:
    xs = [(w, Z[w]) for w in ws.split()]   # 図鑑にない言葉があれば、ここで止まる
    assert [sum(v) for _, v in xs] == sorted(sum(v) for _, v in xs), ("弱い順になっていない", g, [(w, sum(v)) for w, v in xs])
    lines.append(g + ": " + "、".join("%s %d/%d" % (w, v[0], v[1]) for w, v in xs))
REFS = sorted(set(w for _, ws in LADDER for w in ws.split()))
c = json.load(open("prompt5.json", encoding="utf-8")); J = c["judge"]
a = [i for i, l in enumerate(J) if l.startswith("強さ: ")][0]; b = [i for i, l in enumerate(J) if l.startswith("ue（950の上の段）")][0]
ue_line, zokusei = J[b], J[b - 1] if J[b - 1].startswith("国籍、民族") else J[b + 1]
assert zokusei.startswith("国籍、民族")
new = [
    "強さ: hp と atk を5きざみの整数で決める。その言葉がさすものに人が持つイメージ（大きさ、力、こわさ、影響の大きさ）を、下の「基準の言葉」とくらべて決める。",
    "決め方: まず genre を決める。次に、その genre の基準の言葉（弱い順にならべてある。数字は hp/atk）の中で、いま決める言葉が、どの2つの間に入るかを考えて、その2つの間の数字にする。いちばん弱い基準より弱ければ、それより小さい数字にする。いちばん強い基準より強ければ、それより大きい数字（合計950まで）にする。どの genre にも、弱いものから強いものまである。",
] + lines + [
    "作品の登場人物は、名前が広く知られていれば、わき役でも合計600前後から、主役は合計700〜880にする。歴史上の人物は、だれでも知っている英雄や名将なら合計650〜880、名前を聞けば分かるくらいの人は合計450〜650にする。",
    "動詞・形容詞・副詞・あいさつなどは、その言葉から思いうかぶ動きやようすの強さで決める（ねる 250/5、たべる 150/100、たたかう 200/350、こわす 100/400、あかい 60/80、つよい 300/350、ゆっくり 200/10、ありがとう 300/20）。会社・店・商品は、身近さと大きさで決める（合計150〜600）。",
    "hp と atk の配分は、そのものらしくする（象は hp が高い、蜂は atk が高い）。",
    zokusei,
    ue_line.replace("上の目安（合計950まで）", "基準の言葉の大きさ（合計950まで）"),
]
end = max(b, J.index(zokusei)) + 1
c["judge"] = J[:a] + new + J[end:]; c["v"] = 11
txt = "\n".join(c["judge"])
assert all(k in txt for k in ("<<r>>", "<<known>>", "<<deep>>", "note（ひとこと）", "part")) and len(txt) < 16000 and "950が上限" not in txt and "最強格" not in txt and "天体、人の力" not in txt, len(txt)
json.dump(c, open("prompt5_tameshi.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(REFS, open("kijun_words.json", "w", encoding="utf-8"), ensure_ascii=False)
print("prompt5_tameshi.json", len(txt), "字 ／基準の言葉", len(REFS))
