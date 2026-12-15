# burned-in subtitle cues → subtitles_ar.srt (same timing rule as main.js buildSubs)
import json, os, sys
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(f'{H}/timeline.json')); D = json.load(open(f'{H}/voice/out/dur.json'))
L = {l['id']: l['text'] for l in json.load(open(f'{H}/voice/lines.json'))}
ids = TL['sub']; out = []
for j, i in enumerate(ids):
    t0 = TL['vo'][i] - .1; end = TL['vo'][i] + D[i]; nxt = TL['vo'][ids[j + 1]] - .25 if j + 1 < len(ids) else 1e9
    out.append({'t0': round(t0, 3), 't1': round(min(nxt, max(t0 + 1.8, end + .6) + .4), 3), 'text': L[i]})
json.dump(out, open(f'{H}/out/cues.json', 'w'), ensure_ascii=False, indent=1)
