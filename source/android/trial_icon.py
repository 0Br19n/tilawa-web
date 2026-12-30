# the trial copy's icon: the app's own, its green turned to blue, so the two are told apart on the phone
import sys, glob, colorsys, numpy as np
from PIL import Image
for f in glob.glob(sys.argv[1] + "/mipmap-*dpi/ic_launcher*.png"):
    if f.endswith(("_fg.png", "_mono.png")): continue
    a = np.asarray(Image.open(f).convert("RGBA")).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = (g >= r) & (g >= b * .9)  # (the letters are gold: red above green)
    v = np.maximum(np.maximum(r, g), b)
    o = a.copy(); k = np.where(green, 1.0, 0.0)
    for i, c in enumerate((.35, .62, 1.75)): o[..., i] = np.where(green, np.clip(v * c + (6 if i == 2 else 0), 0, 255), a[..., i])
    Image.fromarray(o.astype("uint8"), "RGBA").save(f)
