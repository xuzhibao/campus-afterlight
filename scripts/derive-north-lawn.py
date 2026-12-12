"""Project the old lecture theatre ground print onto the sloped turf.

Run from the repo root with the original EmberCampus_R277 directory.
The R194 print baked a small RGB shift into the uniform terrain_01 matte.
Move that same signed shift to adjacent grass; the source plate stays intact.
"""
from pathlib import Path
from xml.etree import ElementTree
from base64 import b64decode
import sys, struct, zlib, json
from PIL import Image

archive = Path(sys.argv[1])
tmx = ElementTree.parse(archive/'Campus.tmx')
underlay = Image.open(archive/'tiles/terrain_01.png').convert('RGB')
tone = Image.open(archive/'tiles/r194_nw_open_air_stage.png')
plate = Image.open('public/ember-campus/tiled-r277/art/ground-oblique.png')
row = tmx.find("./layer[@id='1']/data")
cells = struct.unpack('<10560I', zlib.decompress(b64decode(row.text)))[264:352]
item = tmx.find("./objectgroup[@id='398']/object[@id='1121']")
assert [int(item.get(k)) for k in ['x','y','width','height','gid']] == [96,496,736,400,15553]
matte = (26,37,39)
runs, errors = [], []
for y in range(96,99):
    line = []
    for x in range(66,2746):
        tile = cells[x//32]-1
        assert underlay.getpixel(((tile%64)*32+x%32,(tile//64)*32+y%32)) == matte
        paint = tone.getpixel((x-96,y-96)) if 96<=x<832 else (0,0,0,0)
        if not paint[3]:
            assert plate.getpixel((x,y)) == matte
            continue
        assert paint[3]==255 and plate.getpixel((x,y))==paint[:3]
        grass = plate.getpixel((x,198-y))
        wanted = tuple(a+b-c for a,b,c in zip(grass,paint,matte))
        # Match the rebased mark to one existing local R194 texel.
        def candidates():
            for v in range(100,122):
                for u in range(x-22,x+23):
                    rgb = plate.getpixel((u,v))
                    gap = sum((a-b)**2 for a,b in zip(wanted,rgb))
                    yield gap,abs(u-x)+v-100,u,v
        error,_,u,v = min(candidates())
        errors.append(error)
        if not line or line[-1][0]+len(line[-1][1])!=x:
            line.append([x,[]])
        line[-1][1].append([u,v])
    runs.append(line)
assert len(errors)==228 and max(errors)<60
Path('src/ember/tiled-north-lawn-registration.js').write_text(
    '// R194 #1121: [first x, grass donors] per run on y96–98. scripts/derive-north-lawn.py\n'
    'export const THEATRE_TURF='+json.dumps(runs,separators=(',',':'))+';\n')
print('Theatre',len(errors),'pixels; RGB RMS',round((sum(errors)/len(errors)/3)**.5,2),'maximum squared error',max(errors))
