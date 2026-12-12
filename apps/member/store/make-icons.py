# Draws each site's app icons. With store/<slug>/mark.png (the square mark the owner uploaded as the
# "App icon" in Owner Admin, a transparent PNG) the icon is that mark on iconBackground (default white).
# Otherwise: the two linked rings from the website logo in the site's colors from store/apps.js.
# No site name, hearts or anything else on the icon, so it stays discreet on a home screen.
# Run from apps/member: python3 store/make-icons.py   (needs Pillow)
import json, os, re, subprocess
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
apps = json.loads(subprocess.check_output(['node', '-e', f"console.log(JSON.stringify(require({json.dumps(os.path.join(HERE, 'apps.js'))})))"]))

def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def rings(size, scale, colors, bg=None):
    """Two overlapping rings centred in a size x size canvas; scale = ring diameter as a share of the canvas."""
    ss = 4
    S = size * ss
    im = Image.new('RGBA', (S, S), bg + (255,) if bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = S * scale / 2 / 1.4  # each ring; the pair is about 1.4 rings wide
    w = max(2, int(r * 0.30))
    cy = S / 2
    for cx, col in ((S / 2 - r * 0.4, colors[0]), (S / 2 + r * 0.4, colors[1])):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col + (255,), width=w)
    return im.resize((size, size), Image.LANCZOS)

def placed(mark, size, scale, bg=None, mono=False):
    """The mark centred in a size x size canvas, its longer side scale x the canvas."""
    im = Image.new('RGBA', (size, size), bg + (255,) if bg else (0, 0, 0, 0))
    m = mark.copy()
    if mono:  # Android themed icons: a single-color silhouette
        m = Image.merge('RGBA', [Image.new('L', m.size, 0)] * 3 + [m.split()[3]])
    k = size * scale / max(m.size)
    m = m.resize((max(1, round(m.width * k)), max(1, round(m.height * k))), Image.LANCZOS)
    im.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
    return im

for slug, a in apps.items():
    out = os.path.join(HERE, slug)
    os.makedirs(out, exist_ok=True)
    mark_path = os.path.join(out, 'mark.png')
    if os.path.exists(mark_path):
        mark = Image.open(mark_path).convert('RGBA')
        bg = rgb(a.get('iconBackground', '#FFFFFF'))
        # iOS: 1024 px, no transparency (Apple rounds the corners itself).
        placed(mark, 1024, 0.74, bg=bg).convert('RGB').save(os.path.join(out, 'icon.png'))
        placed(mark, 512, 0.5).save(os.path.join(out, 'android-icon-foreground.png'))
        Image.new('RGBA', (512, 512), bg + (255,)).save(os.path.join(out, 'android-icon-background.png'))
        placed(mark, 432, 0.5, mono=True).save(os.path.join(out, 'android-icon-monochrome.png'))
        print('wrote', out, '(from mark.png)')
        continue
    ground, accent, second = rgb(a['ground']), rgb(a['accent']), rgb(a['second'])
    rings(1024, 0.72, (accent, second), bg=ground).convert('RGB').save(os.path.join(out, 'icon.png'))
    # Android adaptive icon: the launcher crops to the middle ~66%, so the rings stay inside that.
    rings(512, 0.46, (accent, second)).save(os.path.join(out, 'android-icon-foreground.png'))
    Image.new('RGBA', (512, 512), ground + (255,)).save(os.path.join(out, 'android-icon-background.png'))
    rings(432, 0.46, ((0, 0, 0), (0, 0, 0))).save(os.path.join(out, 'android-icon-monochrome.png'))
    print('wrote', out)
