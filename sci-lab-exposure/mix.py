# voice + score + foley (synthesized from the page's events: shutter, lamps, the lab, air) → out/mix.wav, 48 kHz stereo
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
def shutter(g):                      # a camera shutter: two quick mechanical clicks and a short body
    n = int(.35 * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for t0, a in [(0, 1), (.055, .7)]:
        i = int(t0 * SR); L = n - i; tt = np.arange(L) / SR
        x[i:] += (filt(noise(L), 'band', [1800, 9000]) * np.exp(-tt * 260) + np.sin(2 * np.pi * 620 * tt) * np.exp(-tt * 140) * .35) * a
    x += filt(noise(n), 'low', 700) * np.exp(-t * 45) * .3
    return verb(pan2(norm(x, .8) * g, .05), .18)
def air(d, g, p0=-.3, p1=.3, lo=200, hi=2500):   # a soft swell of air (superimposition, push through the window)
    n = int(d * SR); p = np.arange(n) / n
    x = filt(pink(n), 'band', [lo, hi]) * np.sin(np.pi * p ** .8) ** 2
    return verb(pan2(norm(x, .4) * g, np.linspace(p0, p1, n)), .35)
def lampon(g, pan):                  # a filament warming: a quiet low swell
    n = int(1.4 * SR); t = np.arange(n) / SR
    x = filt(pink(n), 'band', [90, 600]) * (1 - np.exp(-t * 6)) * np.exp(-t * 1.6)
    return pan2(norm(x, .3) * g, pan)
def lab(t0, t1, g):                  # the lab inside the window: a hum, and a milling whine heard through a wall
    n = int((t1 - t0) * SR); t = np.arange(n) / SR; p = t / t[-1]
    hum = np.sin(2 * np.pi * 100 * t) * .4 + np.sin(2 * np.pi * 200 * t) * .15 + filt(pink(n), 'low', 300) * .3
    f = 2600 + 300 * np.sin(2 * np.pi * .35 * t)
    whine = np.sin(2 * np.pi * np.cumsum(f) / SR) * (.5 + .5 * np.sin(2 * np.pi * .7 * t) ** 2)
    whine = filt(whine + filt(noise(n), 'band', [2000, 4000]) * .4, 'low', 1400) * .5
    env = np.minimum(1, p / .25) * np.minimum(1, (1 - p) / .2)
    return pan2(norm(hum + whine, .35) * env * g, .1)
def fizz(d, g):                      # the title developing: a very faint wash
    n = int(d * SR); p = np.arange(n) / n
    return verb(pan2(norm(filt(noise(n), 'band', [3000, 9000]) * np.sin(np.pi * p) ** 2, .2) * g, 0), .4)

sfx = np.zeros((N, 2))
for e in EVJ['ev']:
    T, ty = e['t'], e['type']
    if ty == 'shutter': put(sfx, T, shutter(1.6))
    elif ty == 'lamp': put(sfx, T, lampon(.45, e.get('pan', 0)))
    elif ty == 'super': put(sfx, T, air(e['d'] + .6, .45))
    elif ty == 'push': put(sfx, T, air(e['d'] + .4, .7, .3, -.3, 150, 3500))
    elif ty == 'develop': put(sfx, T, fizz(e['d'], .25))
put(sfx, TL['super'][0], lab(TL['super'][0], TL['push'][1], .5))
# room tone: quiet, the whole film; it is all there is in the near-silence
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
