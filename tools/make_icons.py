"""App icons in the Tyko style: deep black, neon hood, glowing eyes."""
from PIL import Image, ImageDraw, ImageFilter
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "public")
LIME, TEAL, EYE, BG = (124, 255, 79), (25, 198, 163), (47, 245, 208), (11, 11, 15)


def head(size, pad):
    s = size - 2 * pad
    P = lambda x, y: (pad + x * s / 200, pad + y * s / 200)
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    w = max(2, int(s * 0.025))
    for pts in ([(44, 74), (30, 18), (80, 48)], [(156, 74), (170, 18), (120, 48)]):
        d.polygon([P(*p) for p in pts], fill=BG, outline=TEAL, width=w)
    d.ellipse([P(24, 30), P(176, 190)], fill=(20, 23, 30), outline=LIME, width=w)
    d.ellipse([P(40, 60), P(160, 174)], fill=(5, 6, 8))
    for cx in (76, 124):
        d.ellipse([P(cx - 13, 99), P(cx + 13, 133)], fill=EYE)
        d.ellipse([P(cx - 7, 106), P(cx + 7, 126)], fill=(6, 48, 42))
    glow = layer.filter(ImageFilter.GaussianBlur(s * 0.02))
    return Image.alpha_composite(glow, layer)


def make(size, name, maskable=False):
    bg = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    m = Image.new("L", (size, size), 0)
    if maskable:
        m.paste(255, [0, 0, size, size])
    else:
        ImageDraw.Draw(m).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
    bg.paste(Image.new("RGBA", (size, size), BG + (255,)), (0, 0), m)
    img = Image.alpha_composite(bg, head(size, int(size * (0.2 if maskable else 0.1))))
    img.save(os.path.join(OUT, name))


make(192, "icon-192.png")
make(512, "icon-512.png")
make(512, "icon-maskable-512.png", maskable=True)
print("icons ok")
