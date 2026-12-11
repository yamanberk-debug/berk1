"""Yer tutucu (placeholder) görselleri ve şeffaf logoyu üretir.

Çalıştırma:  python3 tools/make_assets.py
Çıktı:       assets/gen/*.png

Gerçek çalışan görüntüleri footage/ klasörüne konduğunda build.py onları
otomatik kullanır; buradaki görseller sadece eksik dosyaların yerine geçer.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, "assets", "ref")
OUT = os.path.join(ROOT, "assets", "gen")
os.makedirs(OUT, exist_ok=True)

FONT_B = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_M = "/usr/share/fonts/opentype/inter/Inter-Medium.otf"

COPPER = (205, 122, 72)
TEAL = (38, 140, 150)
DEEP = (8, 28, 34)

# 6 iş akışı adımı (Sahne 3) -> (dosya adı, başlık, kaynak stok görsel)
STEPS = [
    ("01_laboratuvar", "LABORATUVARDA ÇALIŞAN EKİP", "laboratuvar.jpg"),
    ("02_uretim", "ÜRETİM HATTINDA BİR ÇALIŞAN", "kapsuller.jpg"),
    ("03_kalite_kontrol", "KALİTE KONTROL SÜRECİ", "laboratuvar.jpg"),
    ("04_saha", "SAHADA SAĞLIK PROFESYONELLERİYLE", "dijital_saglik.jpg"),
    ("05_dijital_donusum", "TEKNOLOJİ VE DİJİTAL DÖNÜŞÜM", "dijital_saglik.jpg"),
    ("06_merkez_ofis", "MERKEZ OFİSTE BİRLİKTE ÇALIŞMA", None),
]
N_FACES = 15


def cover(im, w, h, focus=(0.5, 0.5)):
    sw, sh = im.size
    s = max(w / sw, h / sh)
    im = im.resize((int(sw * s + 0.5), int(sh * s + 0.5)), Image.LANCZOS)
    x = int((im.width - w) * focus[0])
    y = int((im.height - h) * focus[1])
    return im.crop((x, y, x + w, y + h))


def gradient(w, h, c1, c2, angle=30):
    im = Image.new("RGB", (w, h))
    px = im.load()
    a = math.radians(angle)
    dx, dy = math.cos(a), math.sin(a)
    for y in range(h):
        for x in range(w):
            t = ((x / w) * dx + (y / h) * dy) / (abs(dx) + abs(dy))
            t = min(1, max(0, t))
            px[x, y] = tuple(int(c1[i] * (1 - t) + c2[i] * t) for i in range(3))
    return im


def label(im, idx, title, fname):
    d = ImageDraw.Draw(im, "RGBA")
    w, h = im.size
    d.rectangle([0, h - 120, w, h], fill=(0, 0, 0, 150))
    d.rectangle([0, h - 120, 10, h], fill=COPPER + (255,))
    d.text((40, h - 108), f"ÖRNEK GÖRSEL · {idx:02d}", font=ImageFont.truetype(FONT_M, 24), fill=(230, 170, 120))
    d.text((40, h - 78), title, font=ImageFont.truetype(FONT_B, 40), fill=(255, 255, 255))
    d.text((w - 40, 30), f"footage/{fname}.mp4", font=ImageFont.truetype(FONT_M, 22),
           fill=(255, 255, 255, 170), anchor="ra")
    return im


def make_steps():
    for i, (fname, title, src) in enumerate(STEPS, 1):
        if src:
            im = Image.open(os.path.join(REF, src)).convert("RGB")
            focus = (0.5, 0.35) if i != 3 else (0.2, 0.85)
            im = cover(im, 1280, 720, focus)
            if i == 3:  # kalite kontrol: soğuk ton
                im = Image.blend(im, Image.new("RGB", im.size, (40, 120, 160)), 0.25)
            if i == 5:
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
        else:  # merkez ofis: soyut ekip silueti
            im = gradient(1280, 720, (24, 70, 80), (200, 120, 70), 20)
            d = ImageDraw.Draw(im, "RGBA")
            rnd = random.Random(6)
            for k in range(7):
                x = 150 + k * 165 + rnd.randint(-20, 20)
                s = rnd.uniform(0.8, 1.15)
                d.ellipse([x - 45 * s, 250 - 50 * s, x + 45 * s, 250 + 40 * s], fill=(255, 255, 255, 70))
                d.rounded_rectangle([x - 85 * s, 310, x + 85 * s, 720], 80, fill=(255, 255, 255, 55))
            d.rectangle([0, 520, 1280, 720], fill=(10, 30, 35, 90))
        label(im, i, title, fname)
        im.save(os.path.join(OUT, f"{fname}.png"))


def make_faces():
    rnd = random.Random(42)
    for i in range(1, N_FACES + 1):
        c1 = COPPER if i % 2 else TEAL
        c2 = DEEP
        im = gradient(600, 600, tuple(min(255, int(c * 1.2)) for c in c1), c2, rnd.randint(0, 90))
        d = ImageDraw.Draw(im, "RGBA")
        hx = 300 + rnd.randint(-25, 25)
        d.ellipse([hx - 105, 150, hx + 105, 380], fill=(255, 255, 255, 90))
        d.ellipse([hx - 210, 400, hx + 210, 820], fill=(255, 255, 255, 70))
        d.text((300, 540), f"YÜZ {i:02d}", font=ImageFont.truetype(FONT_B, 34),
               fill=(255, 255, 255, 220), anchor="mm")
        im.save(os.path.join(OUT, f"yuz_{i:02d}.png"))


def make_logo():
    im = Image.open(os.path.join(REF, "eczacibasi_logo.png")).convert("RGB")
    w, h = im.size
    out = Image.new("RGBA", (w, h))
    src, dst = im.load(), out.load()
    for y in range(h):
        for x in range(w):
            r, g, b = src[x, y]
            a = min(255, int((255 - min(r, g, b)) * 1.55))  # beyazdan uzaklık = opaklık
            if a <= 3:
                dst[x, y] = (0, 0, 0, 0)
                continue
            af = a / 255.0
            # beyaz zeminden ayrıştır (un-premultiply)
            rr = int(min(255, max(0, (r - 255 * (1 - af)) / af)))
            gg = int(min(255, max(0, (g - 255 * (1 - af)) / af)))
            bb = int(min(255, max(0, (b - 255 * (1 - af)) / af)))
            dst[x, y] = (rr, gg, bb, a)
    bbox = out.getbbox()
    out = out.crop(bbox)
    out.save(os.path.join(OUT, "logo_alpha.png"))
    # koyu zemin için: yazı kısmı beyaz, simge bakır kalır
    light = out.copy()
    px = light.load()
    for y in range(light.height):
        for x in range(light.width):
            r, g, b, a = px[x, y]
            if a and abs(r - g) < 40 and abs(g - b) < 40:  # kahverengi yazı -> beyaz
                px[x, y] = (255, 255, 255, a)
    light.save(os.path.join(OUT, "logo_beyaz.png"))


def make_glow():
    """Yumuşak ışık lekesi (bokeh / parıltı sprite)."""
    im = Image.new("L", (256, 256), 0)
    d = ImageDraw.Draw(im)
    d.ellipse([64, 64, 192, 192], fill=255)
    im = im.filter(ImageFilter.GaussianBlur(28))
    im.save(os.path.join(OUT, "glow.png"))


if __name__ == "__main__":
    make_steps()
    make_faces()
    make_logo()
    make_glow()
    print("ok ->", OUT)
