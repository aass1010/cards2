# 点検で × がついた行を、その場で消す（手書きの図鑑と重なる行・作れない読みの行）
import re, subprocess, sys, collections
out = subprocess.run([sys.executable, "check_zukan2.py"], capture_output=True, text=True).stdout
bad = collections.defaultdict(set)
for m in re.finditer(r"^× (z2/[^:]+):(\d+) (.*)$", out, re.M):
    bad[m.group(1)].add(int(m.group(2)))
    print("消す", m.group(3))
for f, ns in bad.items():
    L = open(f, encoding="utf-8").read().split("\n")
    L = [l for i, l in enumerate(L, 1) if i not in ns]
    open(f, "w", encoding="utf-8").write("\n".join(L))
