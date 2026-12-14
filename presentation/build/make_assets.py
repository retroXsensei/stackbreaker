import os
import sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
OUT = os.path.join(ROOT, "build", "img")
os.makedirs(OUT, exist_ok=True)

TINTS = {
    "hero": None,
    "crimson": (255, 46, 91),
    "cyan": (34, 211, 238),
    "emerald": (16, 229, 138),
    "amber": (245, 185, 66),
}
DARKNESS = {"hero": 0.92, "crimson": 0.70, "cyan": 0.72, "emerald": 0.72, "amber": 0.72}
FLIPS = {"hero": None, "crimson": "h", "cyan": "v", "emerald": "hv", "amber": "h"}


def compose(name):
    img = Image.open(os.path.join(ASSETS, "bg-shader.png")).convert("RGB")
    flip = FLIPS[name]
    if flip and "h" in flip:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    if flip and "v" in flip:
        img = img.transpose(Image.FLIP_TOP_BOTTOM)
    a = np.asarray(img).astype(np.float32) / 255.0
    h, w, _ = a.shape
    tint = TINTS[name]
    if tint:
        lum = (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2])[..., None]
        t = np.array(tint, dtype=np.float32)[None, None, :] / 255.0
        a = a * 0.40 + lum * t * 2.8 * 0.60
    a *= DARKNESS[name]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx - w * 0.5) / (w * 0.5)
    ny = (yy - h * 0.5) / (h * 0.5)
    d = np.sqrt(nx * nx * 0.85 + ny * ny)
    vig = np.clip(1.0 - (d - 0.35) * 0.62, 0.30, 1.0)
    a *= vig[..., None]
    if name == "hero":
        left = np.clip(0.42 + xx / w * 1.1, 0.42, 1.0)
        a *= left[..., None]
    else:
        left = np.clip(0.55 + xx / w * 0.6, 0.55, 1.0)
        a *= left[..., None]
    scan = np.ones((h, 1), dtype=np.float32)
    scan[::4] = 0.80
    a *= scan[..., None]
    base = np.array([7, 8, 13], dtype=np.float32) / 255.0
    a = np.maximum(a, base * 0.9)
    out = Image.fromarray(np.clip(a * 255.0, 0, 255).astype(np.uint8))
    out.save(os.path.join(OUT, f"bg-{name}.jpg"), quality=92, subsampling=0)
    lum = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    lin = np.where(lum <= 0.04045, lum / 12.92, ((lum + 0.055) / 1.055) ** 2.4)
    p99 = float(np.percentile(lin, 99))
    ivory = 0.85
    print(f"bg-{name}: p99 luminance {p99:.4f} -> ivory contrast {(ivory + 0.05) / (p99 + 0.05):.1f}:1")


CROPS = {
    "crop-combat": ("screen-combat.png", (300, 50, 1620, 1065)),
    "crop-title": ("screen-title.png", (540, 355, 1380, 775)),
    "crop-map": ("screen-map.png", (432, 210, 1490, 918)),
    "crop-stack": ("screen-xray-stack.png", (1182, 96, 1910, 650)),
    "crop-trees": ("screen-xray-trees.png", (1414, 106, 1910, 730)),
    "crop-hash": ("screen-xray-graph-hash.png", (1196, 562, 1906, 1064)),
    "crop-split": ("screen-xray-stack.png", (0, 0, 1920, 1080)),
}


def crops():
    for name, (src, box) in CROPS.items():
        im = Image.open(os.path.join(ASSETS, src)).convert("RGB").crop(box)
        im.save(os.path.join(OUT, f"{name}.png"), optimize=True)
        print(f"{name}: {im.size[0]}x{im.size[1]} aspect {im.size[0] / im.size[1]:.4f}")


if __name__ == "__main__":
    for n in TINTS:
        compose(n)
    crops()
