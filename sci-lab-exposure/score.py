# original score from the cue map: strings bed, a harp note for each lamp, glockenspiel for the finished case.
# 66 BPM, D minor → F major at the register. → out/score.wav
# usage: $LIB/.venv/bin/python score.py    (LIB in the environment)
import os, sys, json, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); LIB = os.environ['LIB']; sys.path.insert(0, LIB)
from core.audio import sampler as S
TL = json.load(open(os.path.join(HERE, 'timeline.json'))); DUR = TL['dur']
BEAT = 60 / TL['bpm']
S.seed(3)
E = []
def n(t, inst, p, d, v, pan=0, **k): E.append(dict(t=t, inst=inst, pitch=p, dur=d, vel=v, pan=pan, **k))
def pad(t, d, chord, v=.26, bass=None, att=1.2, rel=1.0):
    for i, p in enumerate(chord): n(t, 'violas' if i < 2 else 'violins', p, d, v, [-.35, .1, .35][i % 3], attack=att, release=rel)
    if bass: n(t, 'cellos', bass, d, v * 1.25, -.15, attack=att, release=rel)

lamps = TL['lamps']; sil0, sil1 = TL['silence']
# I. the worry: a low D, a single harp note when the lamp lights
n(.35, 'cellos', 'D2', 7.2, .30, -.15, attack=1.6, release=1.2)
n(lamps['case'][0], 'harp', 'A4', 3.0, .42, .1)
pad(1.6, 6.0, ['F3', 'A3', 'D4'], .2, att=2.0)
for t, p in [(3.6, 'F4'), (5.4, 'E4'), (6.6, 'D4')]: n(t, 'harp', p, 2.4, .26, .25)
# II. the hand-over: Bb under the superimposition, then Gm → A as the lamps light the plan
pad(7.3, 3.8, ['F3', 'Bb3', 'D4'], .24, 'Bb1', att=1.4)
pad(10.9, 1.9, ['G3', 'Bb3', 'D4'], .26, 'G1', att=.6)
pad(12.7, 1.9, ['E3', 'A3', 'C#4'], .28, 'A1', att=.6, rel=.5)
for t, p in zip(lamps['work'], ['D5', 'F5', 'A5']): n(t, 'harp', p, 2.4, .46, .2)
for i, p in enumerate(['A3', 'D4', 'F4', 'A4']): n(lamps['work'][0] + .5 + i * BEAT / 2, 'harp', p, 1.4, .2, -.25)
# III. near-silence, then the click: the finished case in F major, glockenspiel for each glint
pad(sil1 + .05, 4.2, ['F3', 'A3', 'C4'], .24, 'F1', att=1.5)
for t, p in zip(lamps['final'], ['C6', 'A5', 'F6']): n(t, 'glockenspiel', p, 2.0, .3, .3)
# IV. register: Bb → C → F, a harp arpeggio landing with the second click
r0, r1 = TL['register']
pad(r0, 1.9, ['F3', 'Bb3', 'D4'], .26, 'Bb1', att=.8)
pad(r0 + 1.8, 1.7, ['E3', 'G3', 'C4'], .28, 'C2', att=.6)
pad(r1 - .25, 8.2, ['F3', 'A3', 'C4', 'F4'], .30, 'F1', att=.5, rel=2.0)
for i, p in enumerate(['F3', 'A3', 'C4', 'F4', 'A4', 'C5']): n(r1 - .25 + i * BEAT / 3, 'harp', p, 2.5, .34, -.2 + i * .08)
# V. the title: a held F, the theme's last notes on harp and glockenspiel
t0 = TL['title'][0]
pad(t0 + 1.2, 5.0, ['A3', 'C4', 'F4'], .22, 'F1', att=1.0, rel=2.0)
n(t0, 'glockenspiel', 'C6', 2.5, .24, .3); n(t0 + BEAT, 'glockenspiel', 'A5', 2.5, .2, .3)
for t, p in [(t0 + 2 * BEAT, 'F5'), (t0 + 3.5 * BEAT, 'A4'), (t0 + 5 * BEAT, 'F4')]: n(t, 'harp', p, 3.0, .3, .1)

mix = S.render(E, DUR + 1, master=False)
t = np.arange(len(mix)) / S.SR
g = np.ones(len(mix))
fd = (t > sil0 - .5) & (t <= sil0); g[fd] = np.clip((sil0 - t[fd]) / .5, 0, 1) ** 1.5
g[(t > sil0) & (t < sil1)] = 0                                          # the near-silence is music-free
fo = t > DUR - 1.4; g[fo] *= np.clip((DUR - .1 - t[fo]) / 1.3, 0, 1)
mix = (mix * g[:, None])[:int(DUR * S.SR)]
mix /= np.abs(mix).max() + 1e-9; mix *= .8
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'score.wav'), mix.astype(np.float32), S.SR)
print('score', len(mix) / S.SR, 's')
print('\n'.join(S.credits(sorted({e['inst'] for e in E}))))
