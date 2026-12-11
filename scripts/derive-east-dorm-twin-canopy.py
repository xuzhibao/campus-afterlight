"""Separate the two original stems joined in R277 layer-3 component 339."""
from pathlib import Path
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public/ember-campus/tiled-r277'
data = json.loads((ROOT/'sprites.json').read_text())
pair = next(t for t in data['sprites'] if t['id'] == 'canopy-component-339')
sx, sy, w, h = pair['crop']
source = Image.open(ROOT/pair['file']).convert('RGBA').crop((sx, sy, sx+w, sy+h))
assert (w,h) == (48,40) and pair['pixelRect'] == [2609,3288,48,40]
west, east = [Image.new('RGBA', (w,h)) for _ in range(2)]
# The smaller west crown is in front. Rounded edges meet over a few native
# texels; retain that tiny shared pigment on both leaves when they part.
# Limits for source rows 10..21, taken against the two crown silhouettes.
west_r = [12,18,19,20,21,22,23,23,23,24,23,22]
east_l = [20,20,20,20,20,19,19,20,21,22,23,24]
for y in range(h):
    for x in range(w):
        p = source.getpixel((x,y))
        if not p[3]: continue
        if y>=10 and x <= (west_r[y-10] if y<=21 else 23):
            west.putpixel((x,y),p)
        if y<10 or x >= (east_l[y-10] if y<=21 else 24):
            east.putpixel((x,y),p)
assert Image.alpha_composite(east,west).tobytes() == source.tobytes()
# Include a clean one-texel gutter on all four sides. Each crown's pixel
# rectangle retains its original map-space offset before either is raised.
page = Image.new('RGBA', (64,64))
page.paste(west.crop((0,10,25,40)),(1,1))
page.paste(east.crop((19,0,48,36)),(32,1))
page.save(ROOT/'art/look/east-dorm-twin-canopy.png',optimize=True)
assert west.getbbox()[1] == 10 and east.getbbox()[3] == 36
