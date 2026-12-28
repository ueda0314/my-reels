"""声の聞き比べ。同じ文を何人かの声で読ませた mp3 を作る。 usage: python3 pipeline/voice_samples.py <出力フォルダ> [番号,番号,...]
番号は VOICEVOX の話者番号。書かなければ、よく使われる6人"""
import json, os, subprocess, sys, urllib.parse, urllib.request

URL = os.environ.get("VOICEVOX_URL", "http://localhost:50021")
op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
TEXT = "この料理、何か分かる？ 材料を1つずつ鍋に入れていくから、当ててみてね。"
call = lambda path, body=None, m="POST": op.open(urllib.request.Request(URL + path, data=body, method=m, headers={"Content-Type": "application/json"}), timeout=120).read()
speed = json.load(open("settings.json", encoding="utf-8"))["voice"]["speed"]
names = {s["id"]: f"{p['name']}（{s['name']}）" for p in json.loads(call("/speakers", m="GET")) for s in p["styles"]}
ids = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 and sys.argv[2].strip() else [8, 14, 2, 3, 13, 11]
os.makedirs(sys.argv[1], exist_ok=True)
for n, i in enumerate(ids, 1):
    if i not in names:
        sys.exit(f"番号 {i} の声はありません")
    q = json.loads(call(f"/audio_query?speaker={i}&text=" + urllib.parse.quote(f"{n}番、{names[i].split('（')[0]}。{TEXT}")))
    q["speedScale"] = speed
    wav = call(f"/synthesis?speaker={i}", json.dumps(q).encode())
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", "-", "-b:a", "128k", f"{sys.argv[1]}/{n}.mp3"], input=wav, check=True)
    print(f"{n}番: {names[i]} … 番号 {i}")
