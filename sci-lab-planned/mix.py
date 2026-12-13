# voice + score + foley (synthesized from the page's events) → out/mix.wav, 48 kHz stereo
# usage: $LIB/.venv/bin/python mix.py   (LIB in the environment; needs out/score.wav, voice/out/*.wav, events.json)
import os, sys, json, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); LIB = os.environ['LIB']; sys.path.insert(0, LIB)
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
from scipy.ndimage import uniform_filter1d
SR = 48000
TL = json.load(open(os.path.join(HERE, 'timeline.json'))); EVJ = json.load(open(os.path.join(HERE, 'events.json')))
DUR = TL['dur']; N = int(DUR * SR); rng = np.random.default_rng(5)
def filt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def noise(n): return rng.standard_normal(n)
def pink(n):
    w = np.fft.rfft(noise(n)); f = np.arange(len(w)); f[0] = 1; return np.fft.irfft(w / np.sqrt(f), n) * 20
def norm(x, p=1.0): return x / (np.abs(x).max() + 1e-9) * p
def pan2(x, pan):
    if np.ndim(pan) == 0: pan = np.full(len(x), pan)
    return np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.414
def put(buf, t, x):
    i = int(t * SR); j = min(len(buf), i + len(x))
    if j > i: buf[i:j] += x[:j - i]
IRn = int(1.4 * SR); IR = np.stack([noise(IRn), noise(IRn)], 1) * np.exp(-np.arange(IRn) / SR * 4.2)[:, None]
IR = np.stack([filt(IR[:, 0], 'low', 4500), filt(IR[:, 1], 'low', 4500)], 1); IR /= np.sqrt((IR ** 2).sum(0))
def verb(x2, wet=.25):
    y = np.stack([fftconvolve(x2[:, k], IR[:, k])[:len(x2)] for k in (0, 1)], 1); return x2 * (1 - wet) + y * wet

# ---------- foley ----------
def brush(d, g, p0, p1, bright=0, wet=0):
    n = int(d * SR); p = np.arange(n) / n
    x = filt(noise(n), 'band', [1400 + 600 * bright, 7000]) * (.6 + .4 * np.abs(np.sin(np.arange(n) / SR * 2 * np.pi * (7 + 4 * rng.random()))))
    x += filt(pink(n), 'band', [250, 1400]) * (.5 + .4 * wet)
    return pan2(norm(x * np.sin(np.pi * p) ** .8, .5) * g, p0 + (p1 - p0) * p)
def pen(d, g):                       # pencil/pen on paper: scratchy bursts, one per letter stroke
    n = int(d * SR); x = np.zeros(n); k = 0
    while k < n:
        L = int(rng.uniform(.05, .16) * SR); L = min(L, n - k)
        seg = filt(noise(L), 'band', [2200, 9000]) * np.sin(np.pi * np.arange(L) / L) ** .6 * rng.uniform(.5, 1)
        x[k:k + L] += seg; k += L + int(rng.uniform(.01, .06) * SR)
    return pan2(norm(x, .45) * g, rng.uniform(-.2, .2))
def tick(g):                         # a pencil tap: the marker set
    n = int(.08 * SR); t = np.arange(n) / SR
    x = filt(noise(n), 'band', [1800, 6000]) * np.exp(-t * 70) + np.sin(2 * np.pi * 1100 * t) * np.exp(-t * 90) * .4
    return norm(x, .6) * g
def dabs(d, g):                      # the scan: many tiny dabs
    n = int(d * SR); x = np.zeros(n)
    for _ in range(int(d * 22)):
        i = int(rng.uniform(0, n - 2000)); L = int(rng.uniform(.015, .04) * SR)
        x[i:i + L] += filt(noise(L), 'band', [2500, 8000]) * np.hanning(L) * rng.uniform(.3, 1)
    return pan2(norm(x, .4) * g, np.linspace(-.6, .6, n))
def whoosh(d, g):                    # paper air on the pull-back
    n = int(d * SR); p = np.arange(n) / n
    x = filt(pink(n), 'band', [200, 3000]) * np.sin(np.pi * p ** .7) ** 2
    return verb(pan2(norm(x, .4) * g, np.linspace(.4, -.4, n)), .3)
def slide(d, g):                     # the sheet sliding onto the stack, then landing
    n = int(d * SR); p = np.arange(n) / n
    x = filt(noise(n), 'band', [600, 5000]) * (np.sin(np.pi * np.clip(p / .85, 0, 1)) ** 1.5)
    land = np.zeros(n); k = int(.86 * n); L = n - k; tt = np.arange(L) / SR
    land[k:] = filt(noise(L), 'low', 1200) * np.exp(-tt * 28) * 1.6
    return pan2(norm(x + land, .5) * g, .1)
def stamp(g):                        # a rubber stamp: a dull thud with a short knock
    n = int(1.0 * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(85 * (1 + .6 * np.exp(-t * 35))) / SR) * np.exp(-t * 11)
    x += filt(noise(n), 'low', 900) * np.exp(-t * 60) * .7 + filt(noise(n), 'band', [1500, 4000]) * np.exp(-t * 120) * .25
    return verb(pan2(norm(x, .8) * g, .15), .2)
def mist(d, g):
    n = int(d * SR); p = np.arange(n) / n
    return verb(pan2(norm(filt(pink(n), 'band', [300, 6000]) * p ** 1.6 * np.minimum(1, (1 - p) / .1), .35) * g, 0), .4)

sfx = np.zeros((N, 2))
for e in EVJ['ev']:
    T, ty = e['t'], e['type']
    if ty == 'brush': put(sfx, T, brush(e['d'], .55, e.get('pan0', -.5), e.get('pan1', .5), e.get('bright', 0), e.get('wet', 0)))
    elif ty == 'pen': put(sfx, T, pen(e['d'], .42))
    elif ty == 'pencil': put(sfx, T, pen(e['d'], .22))
    elif ty == 'tick': put(sfx, T, pan2(tick(.5), e.get('pan', 0)))
    elif ty == 'dabs': put(sfx, T, dabs(e['d'], .4))
    elif ty == 'whoosh': put(sfx, T, whoosh(e['d'], .45))
    elif ty == 'slide': put(sfx, T, slide(e['d'], .55))
    elif ty == 'stamp': put(sfx, T, stamp(2.2))
    elif ty == 'mist': put(sfx, T, mist(e['d'], .4))
# room tone: quiet, the whole film (paper only during the silence)
room = filt(pink(N), 'low', 900) * .5 + filt(noise(N), 'band', [2000, 6000]) * .05
amb = pan2(norm(room, .03), 0)

# ---------- voice: compress, then place ----------
def load(path):
    x, sr = sf.read(path, dtype='float64')
    if x.ndim > 1: x = x.mean(1)
    if sr != SR: x = resample_poly(x, SR, sr)
    return x
def comp(x, thr=.2, ratio=3.5):
    env = uniform_filter1d(np.abs(x), int(.012 * SR)); g = np.where(env > thr, (thr + (env - thr) / ratio) / np.maximum(env, 1e-9), 1.0)
    return x * uniform_filter1d(g, int(.004 * SR))
vo = np.zeros((N, 2)); vmask = np.zeros(N)
for k, t0 in TL['vo'].items():
    x = load(os.path.join(HERE, 'voice', 'out', k + '.wav')); x = filt(x, 'high', 80)
    x = comp(norm(x, .9)); put(vo, t0, pan2(x, 0)); i = int(t0 * SR); vmask[i:i + len(x)] = 1
vo = verb(vo, .12)

# ---------- music, ducked ~4 dB under the voice ----------
mus, sr = sf.read(os.path.join(HERE, 'out', 'score.wav'), dtype='float64')
if sr != SR: mus = resample_poly(mus, SR, sr, axis=0)
mus = np.vstack([mus, np.zeros((max(0, N - len(mus)), 2))])[:N]
duck = uniform_filter1d(vmask, int(.35 * SR)); gdb = -4.5 * duck
mus = mus * (10 ** (gdb / 20))[:, None]

# ---------- balance by RMS: voice ~10 dB over music, foley under the voice ----------
def rms(x, m=None):
    x = x if m is None else x[m > .5]; return np.sqrt(np.mean(x ** 2)) + 1e-12
rv = rms(vo.mean(1), vmask); rm = rms(mus.mean(1), vmask)
mus *= (rv / rm) * 10 ** (-10 / 20)
sfx *= rv / (rms(sfx.mean(1), (np.abs(sfx).sum(1) > 1e-4).astype(float)) + 1e-12) * 10 ** (-13 / 20)
mix = vo + mus + sfx + amb * (rv / .03) * 10 ** (-38 / 20)
mix /= np.abs(mix).max() + 1e-9; mix *= .89
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR)
print('mix', len(mix) / SR, 's  peak', np.abs(mix).max())
