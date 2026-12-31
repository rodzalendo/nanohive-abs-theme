# The installed app's icon as it comes out of the box: the NanoHive logo in our gold on our
# dark. A server with its own logo, colour or base theme gets one drawn from those instead,
# by theme3/phone.js (same measures, keep in step).
#   python build3/icons/app.py     (needs Pillow, writes theme3/icons/app-nano-*.png, app-logo.png)
# "any" is a rounded tile. "mask" fills the square, because Android cuts its own shape out of
# it: only the middle 80% is safe, so the logo is smaller there. iPhones round the corners
# themselves.
import os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'theme3', 'icons')
GOLD, DARK = (224, 194, 122), (24, 21, 18)
BIG = 2048

logo = Image.open(os.path.join(ROOT, 'docs', 'media', 'logo-gold.png')).convert('RGBA').getchannel('A')
logo = logo.crop(logo.point(lambda v: 255 if v > 40 else 0).getbbox())


def tile(diagonal, corner):
    img = Image.new('RGBA', (BIG, BIG), DARK + (255,))
    k = BIG * diagonal / (logo.width ** 2 + logo.height ** 2) ** 0.5
    w, h = round(logo.width * k), round(logo.height * k)
    img.paste(GOLD + (255,), ((BIG - w) // 2, (BIG - h) // 2), logo.resize((w, h), Image.LANCZOS))
    if corner:
        cut = Image.new('L', (BIG, BIG), 0)
        ImageDraw.Draw(cut).rounded_rectangle((0, 0, BIG - 1, BIG - 1), round(BIG * corner), fill=255)
        img.putalpha(cut)
    return img


def save(img, name, size, flat=False):
    img = img.resize((size, size), Image.LANCZOS)
    (img.convert('RGB') if flat else img).save(os.path.join(OUT, name + '.png'), optimize=True)


whole = tile(0.91, 0.22)
save(whole, 'app-nano-192', 192)
save(whole, 'app-nano-512', 512)
save(tile(0.74, 0), 'app-nano-mask', 512, True)
save(tile(0.88, 0), 'app-nano-ios', 180, True)

# the bare shape, for phone.js to paint
bare = Image.new('RGBA', logo.size, GOLD + (0,))
bare.putalpha(logo)
bare.save(os.path.join(OUT, 'app-logo.png'), optimize=True)
