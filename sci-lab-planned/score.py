# original score from the cue map: felt piano, kalimba, glockenspiel, soft strings. 72 BPM, 4/4, F major. → out/score.wav
# usage: $LIB/.venv/bin/python score.py    (LIB in the environment)
import os, sys, json, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); LIB = os.environ['LIB']; sys.path.insert(0, LIB)
from core.audio import sampler as S
from scipy.signal import butter, sosfilt
TL = json.load(open(os.path.join(HERE, 'timeline.json'))); DUR = TL['dur']
BEAT = 60 / TL['bpm']; BAR = 4 * BEAT
b = lambda bar, beat=1: (bar - 1) * BAR + (beat - 1) * BEAT          # bar and beat, 1-based
S.seed(7)
E = []
def n(t, inst, p, d, v, pan=0, **k): E.append(dict(t=t, inst=inst, pitch=p, dur=d, vel=v, pan=pan, **k))

CH = {'F': ['F3', 'A3', 'C4'], 'Dm': ['D3', 'F3', 'A3'], 'Bb': ['Bb2', 'D3', 'F3'], 'Gm': ['G2', 'Bb2', 'D3'], 'C': ['C3', 'E3', 'G3'], 'Am': ['A2', 'C3', 'E3']}
ROOT = {'F': 'F2', 'Dm': 'D2', 'Bb': 'Bb1', 'Gm': 'G1', 'C': 'C2', 'Am': 'A1'}
ARP = {'F': ['F4', 'A4', 'C5', 'A4'], 'Dm': ['D4', 'F4', 'A4', 'F4'], 'Bb': ['Bb3', 'D4', 'F4', 'D4'], 'Gm': ['G3', 'Bb3', 'D4', 'Bb3'], 'C': ['C4', 'E4', 'G4', 'E4'], 'Am': ['A3', 'C4', 'E4', 'C4']}

# bars 1–2: the question. Single felt-piano notes, lots of air.
for t, p, v in [(b(1), 'A4', .38), (b(1, 3), 'C5', .32), (b(2), 'F4', .36), (b(2, 3), 'G4', .30), (b(2, 4.5), 'A4', .26)]:
    n(t, 'piano', p, 2.2, v, -.1)
n(b(1), 'piano', 'F2', 6.0, .22, -.2)
# bars 3–8: scan, plan, bite. Kalimba ostinato, piano on the downbeat, strings as a pad.
prog = ['F', 'Dm', 'Bb', 'C', 'Gm', 'Bb']
for i, c in enumerate(prog):
    bar = 3 + i
    n(b(bar), 'piano', ROOT[c], BAR * .95, .30, -.15)
    for p in CH[c]: n(b(bar), 'piano', p, BAR * .9, .22, -.1)
    for k in range(8):                                   # eighth notes
        p = ARP[c][k % 4]; v = .42 if k % 2 == 0 else .30
        n(b(bar) + k * BEAT / 2, 'kalimba', p, .9, v, .25 if k % 2 else -.05)
    n(b(bar), 'cellos', ROOT[c].replace('1', '2') if ROOT[c].endswith('1') else ROOT[c].replace('2', '3'), BAR, .28, .2, attack=.6)
# bar 8: build into the design: violins swell, glockenspiel answers
n(b(8), 'violins', 'A4', BAR - .3, .42, .3, attack=2.2)
n(b(8), 'violins', 'F4', BAR - .3, .38, -.3, attack=2.2)
n(b(8), 'cellos', 'D3', BAR - .3, .40, .2, attack=1.4)
for k, p in enumerate(['C6', 'A5', 'F5']): n(b(8, 2 + k), 'glockenspiel', p, 1.4, .28, .35)
# silence 26.667–28.333 (bar 9, beats 1–2): nothing sounds.
# bar 9 beat 3 → bar 10: the full theme at the pull-back
theme = [(b(9, 3), 'F', 'C5'), (b(10, 1), 'C', 'E5'), (b(10, 3), 'Dm', 'F5'), (b(11, 1), 'Bb', 'D5')]
for t, c, mel in theme:
    dur = 2 * BEAT
    n(t, 'piano', ROOT[c], dur * .95, .34, -.15)
    for p in CH[c]: n(t, 'piano', p, dur * .9, .26, -.1)
    n(t, 'piano', mel, dur * .9, .44, .05)
    for k in range(4): n(t + k * BEAT / 2, 'kalimba', ARP[c][k], .9, .34, .25)
    n(t, 'violins', mel.replace('5', '4'), dur, .36, .3, attack=.4)
    n(t, 'cellos', ROOT[c].replace('1', '2') if ROOT[c].endswith('1') else ROOT[c].replace('2', '3'), dur, .34, .2, attack=.3)
# bar 11 (33.33): near-silence, a held Bb chord, very soft, under the page landing and the stamp (34.17)
for p, pan in [('Bb3', -.3), ('D4', .3), ('F4', 0)]: n(b(11, 1) + .05, 'violins', p, 1.6, .18, pan, attack=.3, release=1.2)
# bar 11 beat 3 (35.0) → end: resolve on F under the end card
n(b(11, 3), 'piano', 'F2', 8.0, .30, -.2)
for p in ['F3', 'A3', 'C4', 'F4']: n(b(11, 3), 'piano', p, 7.8, .24, -.1)
n(b(11, 3), 'piano', 'A5', 4.0, .30, .1); n(b(12, 1), 'piano', 'C6', 3.0, .22, .1); n(b(12, 3), 'piano', 'F5', 4.0, .2, .1)
for p, pan in [('F4', -.3), ('A4', .3), ('C5', 0)]: n(b(11, 3), 'violins', p, 7.5, .26, pan, attack=1.0, release=1.5)
n(b(11, 3), 'cellos', 'F2', 7.5, .30, .2, attack=1.0, release=1.5)
for k, p in enumerate(['C6', 'A5', 'F6']): n(b(11, 4) + k * BEAT, 'glockenspiel', p, 2.0, .22, .35)

mix = S.render(E, DUR + 1, master=False)
# felt piano: soften the top
sos = butter(2, 5200, 'low', fs=S.SR, output='sos'); mix = sosfilt(sos, mix, axis=0)
t = np.arange(len(mix)) / S.SR
g = np.ones(len(mix)); s0, s1 = TL['silence']
fd = (t > s0 - .4) & (t <= s0); g[fd] = np.clip((s0 - t[fd]) / .4, 0, 1) ** 1.5   # bar 8 rings out, then
g[(t > s0) & (t < s1 - .02)] = 0                                        # the silence is absolute
fo = (t > DUR - 1.6); g[fo] *= np.clip((DUR - .1 - t[fo]) / 1.5, 0, 1)   # out by the end
mix = (mix * g[:, None])[:int(DUR * S.SR)]
mix /= np.abs(mix).max() + 1e-9; mix *= .8
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'score.wav'), mix.astype(np.float32), S.SR)
print('score', len(mix) / S.SR, 's')
print('\n'.join(S.credits(sorted({e['inst'] for e in E}))))
