"""곡마다 소리 크기 흐름(초당 15칸)을 music/env/<id>.txt 로 만듭니다. 0~z 36단계."""
import json, subprocess, array, math, pathlib
R = 15; SR = 6000; A = "0123456789abcdefghijklmnopqrstuvwxyz"
root = pathlib.Path(__file__).resolve().parent.parent
d = json.load(open(root / "data/music.json")); T = d["tracks"] if isinstance(d, dict) else d
for t in T:
    f = root / t["file"].split("?")[0]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"], capture_output=True).stdout
    s = array.array("h", raw); n = SR // R
    rms = [math.sqrt(sum(x * x for x in s[i:i + n]) / max(1, len(s[i:i + n]))) for i in range(0, len(s), n)]
    ref = sorted(rms)[int(len(rms) * .97)] or 1
    out = "".join(A[min(35, int(min(1, v / ref) ** .8 * 35))] for v in rms)
    (root / f"music/env/{t['id']}.txt").write_text(out)
    print(t["id"], len(out))
