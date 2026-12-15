# crop the user's Instagram screenshots (no UI, no corner watermark) and grade them black & white
import sys, numpy as np
from PIL import Image, ImageOps, ImageFilter
U, O = sys.argv[1], sys.argv[2]
def bw(im, gamma=1.0, lift=0.0):
    g = np.asarray(ImageOps.grayscale(im), np.float32) / 255
    g = np.clip(g, 0, 1) ** gamma; g = lift + (1 - lift) * g
    g = g * g * (3 - 2 * g) * .35 + g * .65            # soft S-curve
    # faint split: cool shadows, warm highlights
    r = g + .018 * (g - .5); b = g - .018 * (g - .5)
    return Image.fromarray((np.stack([r, g, b], 2).clip(0, 1) * 255).astype(np.uint8))
def save(name, im, **k): bw(im, **k).save(f'{O}/{name}.jpg', quality=93); print(name, im.size)
a = Image.open(f'{U}/3ccf40f6-image.jpg')   # lower anterior crowns on a model (1/2)
b = Image.open(f'{U}/250b6ec2-image.jpg')   # lower anterior crowns, closer (1/4)
c = Image.open(f'{U}/b80e444b-image.jpg')   # upper arch, wide
d = Image.open(f'{U}/3b74163c-image.jpg')   # upper arch with the red margin mark
e = Image.open(f'{U}/ef6bc38a-image.jpg')   # upper arch, centred
save('work',  b.crop((0, 1040, 1320, 1400)), gamma=1.05)          # the lab at work: close crowns on the die model
save('case',  d.crop((0, 12, 1190, 549)), gamma=1.25)             # the hard case: model, margin mark (darker)
save('final', e.crop((0, 16, 1190, 499)), gamma=.95)              # the finished case
save('final2', c.crop((0, 16, 1190, 542)), gamma=.95)
save('lower', a.crop((0, 1080, 1180, 1430)), gamma=1.0)
logo = a.crop((535, 602, 775, 842)).convert('RGB')                  # the Sci Lab mark, on its own black
logo.save(f'{O}/logo.png'); print('logo', logo.size)
# the finished case, keyed for the outside (light) and for the registered print; 200 px feathered top, 1300 px black below
f = np.asarray(Image.open(f'{O}/final.jpg').convert('RGB'), np.float32) / 255
h, w = f.shape[:2]; TOP, BOT = 200, 1300
def keyed(img, name, below):
    out = np.zeros((h + TOP + BOT, w, 4), np.float32); out[TOP:TOP + h, :, :3] = img; out[TOP:TOP + h, :, 3] = 1
    out[:TOP, :, :3] = img[0]; out[TOP + h:, :, :3] = below; out[TOP + h:, :, 3] = 1
    a = np.clip((np.arange(h + TOP + BOT) - 40) / (TOP + 110 - 40), 0, 1); a = a * a * (3 - 2 * a)
    out[:, :, 3] *= a[:, None]
    # soft sides
    sx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / 90, 0, 1); out[:, :, 3] *= (sx * sx * (3 - 2 * sx))[None, :]
    Image.fromarray((out * 255).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{O}/{name}.png'); print(name)
keyed(.74 + .26 * f, 'final_out', np.array([.8, .8, .79]))
keyed(f, 'final_reg', f[-1].mean(0))
