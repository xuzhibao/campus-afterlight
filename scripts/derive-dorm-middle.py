#!/usr/bin/env python3
"""Register 03/04 south sashes against the pinned R277 north image and optional TMX."""
import argparse
import hashlib
import json
import math
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image

p = argparse.ArgumentParser()
p.add_argument('--check', action='store_true')
p.add_argument('--tmx', type=Path)
args = p.parse_args()
repo = Path(__file__).resolve().parents[1]
root = repo / 'public/ember-campus/tiled-r277'
book = json.loads((root / 'r277-world.json').read_text())
im = Image.open(root / book['art']['northReference']).convert('RGB')
assert hashlib.sha256(im.tobytes()).hexdigest() == book['northReferenceRgbSha256']
groups = {7: [359, 360], 12: [388, 389, 390, 391], 13: [394, 395],
          66: list(range(659, 673)), 67: list(range(673, 678)), 448: [1171], 449: [1172], 450: [1173]}
if args.tmx:
    assert hashlib.sha256(args.tmx.read_bytes()).hexdigest() == book['sourceTmxSha256']
    tmx = ET.parse(args.tmx).getroot()
    for layer, ids in groups.items():
        for i in ids:
            obj = tmx.find(f"./objectgroup[@id='{layer}']/object[@id='{i}']")
            assert obj is not None, (layer, i)
            gid = int(obj.get('gid', '0')) & 0x0fffffff
            if not gid:
                continue
            ts = max((s for s in tmx.findall('./tileset') if int(s.attrib['firstgid']) <= gid),
                     key=lambda s: int(s.attrib['firstgid']))
            tsx = ET.parse(args.tmx.parent / ts.attrib['source']).getroot()
            image = tsx.find('image')
            if image is not None:
                assert (args.tmx.parent / ts.attrib['source']).parent.joinpath(image.attrib['source']).is_file()

def ochre(c):
    r, g, b = c
    return r > 148 and g > 94 and r > 1.13 * g and b < .82 * g

def pane(x, y):
    r, g, b = c = im.getpixel((x, y))
    return (r < 67 and g > r + 3 and b > g + 2) or ochre(c)

# R206 pitch and roof paint survive in the north image; these are the cropped
# areas of the six chamber bands actually present south of the gable eave.
bands = [(3368.82,3375.01),(3358.63,3364.91),(3348.06,3354.75),
         (3337.85,3344.57),(3327.78,3333.84),(3319.6,3323.91)]
data = []
for k, (dx, pcx) in enumerate([(0, 1800.5), (505, 2305.5)]):
    rows, pigment, brick = [], [], []
    for row, (yt, yb) in enumerate(bands):
        y = math.floor((yt + yb) / 2)
        bays = []
        for col in range(17):
            mid = 1632.28 + dx + col * 21.91 + .244 * (3372 - y)
            # The original nameplates interrupt 3+2 bays in the bottom floors.
            if row == 0 and col in [7, 8, 9] or row == 1 and col in [7, 8]:
                continue

            def score(cell):
                x, width = cell
                count = sum(pane(px,y+j) for px in range(x,x+width) for j in [-1,0,1])/3
                rims = sum(pane(px,y+j) for px in [x-2,x-1,x+width,x+width+1] for j in [-1,0,1])
                return count - .29*rims - .18*abs(x+width/2-mid) - .16*(width-12)

            x,w = max(((x, w) for x in range(math.floor(mid-9), math.ceil(mid-4)+1)
                       for w in [12,13]), key=score)
            bays.append([col, x, x+w])
            if any(ochre(im.getpixel((px, py))) for px in range(x, x+w)
                   for py in range(math.ceil(yt), math.ceil(yb))):
                pigment.append([row, col])
            if abs(mid-pcx)>56 and col%2==0:
                sx, sy = x+w+2, y-1
                px = [im.getpixel((xx, yy)) for xx in range(sx,sx+4) for yy in range(sy,sy+3)]
                if min(sum(c) for c in px) > 140 and sum(k == 1 or r > g+3 for r,g,b in px) >= 9:
                    brick.append([sx,sy])
        rows.append([yt,yb,bays])
    assert len(brick) >= 13 and len(pigment) >= 2
    data.append(dict(rows=rows,pigments=pigment,brick=brick))
# No.03's unpainted elevations get glazing from *its own* closed south panes.
# Keep a deep-blue corridor set, legible highlights on the stair landings and
# the dull higher fanlights for the baths. The two ochre source panes belong on
# the south elevation only. Rectangles start/end at texel centres: no mortar
# or neighbouring pigment can leak in with the runtime's nearest sampling.
donors = {
    'hall': [(2,5),(3,6),(0,10),(2,15),(3,9),(1,3)],
    'stair': [(3,2),(3,13),(0,1),(2,6),(1,9),(3,15)],
    'bath': [(5,10),(5,5),(5,2),(5,15)],
}
glazing = {}
for kind, addresses in donors.items():
    glazing[kind] = []
    for row, col in addresses:
        yt, yb, bays = data[0]['rows'][row]
        _, l, r = next(b for b in bays if b[0] == col)
        x0, y0, x1, y1 = l + 2, math.ceil(yt), r - 2, math.floor(yb) - 1
        pixels = [im.getpixel((x,y)) for x in range(x0,x1+1) for y in range(y0,y1+1)]
        assert [row,col] not in data[0]['pigments'] and not any(map(ochre, pixels))
        assert len(set(pixels)) >= 10 and max(.2126*r + .7152*g + .0722*b for r,g,b in pixels) < 115
        glazing[kind].append([x0+.5,y0+.5,x1+.5,y1+.5])
data[0]['returnGlass'] = glazing

content = ('// Pinned R277 source measurements. Regenerate with scripts/derive-dorm-middle.py.\n'
           + 'export const DORM_MIDDLE_SOURCE = '+json.dumps(data,separators=(',',':'))+';\n')
out = repo / 'src/ember/tiled-dorm-middle-registration.js'
if args.check:
    assert out.read_text() == content
else:
    out.write_text(content)
print('03/04:', [(sum(len(r[2]) for r in d['rows']), len(d['pigments']), len(d['brick'])) for d in data])
