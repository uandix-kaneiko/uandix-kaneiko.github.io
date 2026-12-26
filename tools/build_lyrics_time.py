"""가사 흐름 시간표 만들기 (대략값).
music/env/<id>.txt(초당 15칸 소리 크기)를 보고, 노래가 시작·끝나는 곳과 연 사이의 쉼을 찾아
가사 줄마다 나올 시간을 어림합니다. 결과: music/lrc/<id>.json  [[초, "가사 줄"], ...]
music/lrc/<id>.json 에 "exact": true 가 있으면(직접 맞춘 시간표) 덮어쓰지 않습니다.
사용: python3 tools/build_lyrics_time.py [곡id ...]"""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = "0123456789abcdefghijklmnopqrstuvwxyz"; R = 15
def smooth(v, w):
    out = []; s = 0; q = []
    for x in v:
        q.append(x); s += x
        if len(q) > w: s -= q.pop(0)
        out.append(s / len(q))
    h = w // 2
    return out[h:] + [out[-1]] * h
def build(t):
    p = os.path.join(ROOT, "music/env", t["id"] + ".txt")
    if not os.path.exists(p) or not t.get("lyrics"): return None
    e = [A.index(c) / 35 for c in open(p).read().strip() if c in A]
    sm = smooth(e, R)  # 1초
    srt = sorted(sm); p90 = srt[int(len(srt) * .9)]; thr = p90 * .5
    n = len(sm)
    start = next((i for i in range(int(R * 2), n) if all(sm[j] > thr for j in range(i, min(n, i + R * 2)))), int(R * 8))
    end = next((i for i in range(n - 1, 0, -1) if sm[i] > thr), n - 1)
    stanzas = [[l.strip() for l in s.split("\n") if l.strip()] for s in t["lyrics"].strip().split("\n\n")]
    stanzas = [s for s in stanzas if s]
    w = [sum(len(l) + 6 for l in s) for s in stanzas]; W = sum(w)
    # 연 경계: 비례 위치 근처(±6초)의 가장 조용한 곳
    sm2 = smooth(e, int(R * 1.5)); bounds = [start]; acc = 0
    for k in range(len(stanzas) - 1):
        acc += w[k]; guess = start + (end - start) * acc / W
        lo, hi = int(max(bounds[-1] + R * 6, guess - R * 6)), int(min(end - R * 4, guess + R * 6))
        b = min(range(lo, hi), key=lambda i: sm2[i]) if hi > lo else int(guess)
        bounds.append(b)
    bounds.append(end)
    out = []
    for k, s in enumerate(stanzas):
        a, b = bounds[k], bounds[k + 1]
        if k > 0: a += int(R * 1.2)  # 쉼 뒤에 노래가 다시 시작
        lw = [len(l) + 6 for l in s]; L = sum(lw); c = 0
        for l, x in zip(s, lw):
            out.append([round((a + (b - a) * c / L) / R, 1), l]); c += x
    return out
d = json.load(open(os.path.join(ROOT, "data/music.json")))
want = set(sys.argv[1:])
for t in d["tracks"]:
    if want and t["id"] not in want: continue
    dst = os.path.join(ROOT, "music/lrc", t["id"] + ".json")
    if os.path.exists(dst):
        try:
            if json.load(open(dst)).get("exact"): print("keep", t["id"]); continue
        except Exception: pass
    r = build(t)
    if r: json.dump({"id": t["id"], "exact": False, "lines": r}, open(dst, "w"), ensure_ascii=False); print("ok", t["id"], len(r), r[0][0], r[-1][0])
