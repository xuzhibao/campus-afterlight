#!/usr/bin/env python3
"""Register 08's six painted southern window courses to its R277 world wall.
Usage: python scripts/derive-dorm-south-windows.py [--check] [--tmx /path/to/Campus.tmx]
The runtime directly samples the unmodified north raster, not a new JPEG or a copied facade tile.
"""
from pathlib import Path
import argparse, json, hashlib, math
from xml.etree import ElementTree as ET
from PIL import Image
root=Path(__file__).resolve().parents[1]
arg=argparse.ArgumentParser();arg.add_argument('--check',action='store_true');arg.add_argument('--tmx',type=Path);args=arg.parse_args()
base=root/'public/ember-campus/tiled-r277'
data=json.loads((base/'r277-world.json').read_text())
art=Image.open(base/data['art']['northReference']).convert('RGB')
assert art.size==(2816,3840)
digest=hashlib.sha256(art.tobytes()).hexdigest()
assert digest==data['northReferenceRgbSha256']=='22012a5424e253027696272bf352080d0344f068cbac405d33f6f9dd6db6d331'
if args.tmx:
 assert hashlib.sha256(args.tmx.read_bytes()).hexdigest()==data['sourceTmxSha256']
 tmx=ET.parse(args.tmx).getroot()
 assert tmx.find(".//objectgroup[@id='7']/object[@id='364']") is not None
 assert tmx.find(".//objectgroup[@id='513']/object[@id='1236']") is not None
# Sample the main glass colour at each course, fitting the two edges independently.
# A different seam might cross a pane in one row; use three adjacent scanlines.
# Grey-green panes and fixed warm pigments are kept in the same glass material.
def glass(x,y):
 r,g,b=art.getpixel((x,y))
 return (r<58 and g>r+6 and b>=g+4) or (r>165 and g>100 and r>g*1.16 and b<g*.82) or (g>43 and g>b+7 and r<=g+4)
def sig(x,y):
 return sum(glass(x,y+j) for j in [-1,0,1])/3
rows=[]
H=[(3469,3466.12,3473.26),(3459,3455.90,3463.32),(3448,3445.68,3452.42),(3438,3435.48,3443.10),(3429,3425.33,3432.30),(3419,3417.62,3422.31)]
for i,(y,top,bottom) in enumerate(H):
 intervals=[]
 for j in range(14):
  if i==0 and j in (6,7): intervals.append(None);continue
  predicted=1243.94+j*64/3+(3474.50-y)*.24
  choices=[]
  for left in range(math.floor(predicted-8),math.ceil(predicted-4)+1):
   for wid in (12,13):
    right=left+wid
    inner=sum(sig(x,y) for x in range(left,right))
    edges=sum(sig(x,y) for x in [left-2,left-1,right,right+1])
    score=inner-.56*edges-.4*abs((left+wid/2)-predicted)-.38*(wid-12)
    choices.append((score,-abs((left+wid/2)-predicted),left,right))
  _,_,a,b=max(choices); intervals.append([a,b])
 rows.append(dict(sourceY=y,top=top,bottom=bottom,bays=intervals))
# The original has three isolated, bright ochre panes. One is one pixel high:
# keep its lower-edge stripe inside the physical glass rather than on the sill.
def ochre(rgb):
 r,g,b=rgb
 return r>165 and g>100 and r>1.15*g and b<.82*g
accents=[]
for i,row in enumerate(rows):
 for j,v in enumerate(row['bays']):
  if not v:continue
  pixels=[(x,y) for y in range(math.ceil(row['top']),math.ceil(row['bottom'])) for x in range(*v) if ochre(art.getpixel((x,y)))]
  if pixels:accents.append([i,j,[min(x for x,y in pixels),min(y for x,y in pixels),max(x for x,y in pixels),max(y for x,y in pixels)]])
assert [a[:2] for a in accents]==[[0,5],[3,11],[5,8]]
payload={'northRgbSha256':digest,'rowsBottomUp':rows,'fixedOchrePanes':accents}
js=('// Generated from original R277 window colours. Regenerate with scripts/derive-dorm-south-windows.py.\n'
    +'export const DORM_SOUTH_REGISTRATION='+json.dumps(payload,separators=(',',':'))+';\n')
out=root/'src/ember/tiled-dorm-south-registration.js'
if args.check: assert out.read_text()==js,'window edge registration changed'
else:out.write_text(js)
print('R277 dorm 08: '+', '.join(str(sum(r is not None for r in row['bays'])) for row in rows)+' openings by rising course; exact original '+digest[:14]+'.')
