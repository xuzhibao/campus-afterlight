#!/usr/bin/env python3
"""Re-register the visible R277 #361 and #362 south sashes. Native 32px grid is never rewritten."""
import argparse,hashlib,json,math
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image
parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');parser.add_argument('--tmx',type=Path);args=parser.parse_args()
repo=Path(__file__).resolve().parents[1];src=repo/'public/ember-campus/tiled-r277';w=json.loads((src/'r277-world.json').read_text())
im=Image.open(src/w['art']['northReference']).convert('RGB');assert hashlib.sha256(im.tobytes()).hexdigest()==w['northReferenceRgbSha256']
if args.tmx:
 assert hashlib.sha256(args.tmx.read_bytes()).hexdigest()==w['sourceTmxSha256'];m=ET.parse(args.tmx).getroot()
 for layer,ids in {7:[361,362],415:[1138],40:[560,561,563,564],41:[568,569],235:[958],236:[959],259:[982],260:[983],352:[1075],353:[1076]}.items():
  for i in ids:assert m.find(f".//objectgroup[@id='{layer}']/object[@id='{i}']") is not None
def ochre(px):
 r,g,b=px;return r>165 and g>95 and r>1.16*g and b<g*.82
def pane(x,y):
 r,g,b=im.getpixel((x,y));return (r<62 and g>r+3 and b>g+2) or ochre((r,g,b))
data=[]
for k,(dx,pcx) in enumerate([(0,1802.5),(505,2310.5)]):
 rows=[];och=[];bricks=[]
 for row,(yt,yb) in enumerate([(3548.82,3555.01),(3538.63,3544.91),(3528.06,3534.75),(3517.85,3524.57),(3507.78,3513.84),(3499.6,3503.91)]):
  y=math.floor((yt+yb)/2);bays=[]
  for col in range(17):
   mid=1632.28+dx+col*21.91+.244*(3552-y)
   # Register only visible sashes; the two surviving R18 front doors and their nameplates occupy this part of the print.
   if (row<2 and mid+6>pcx-32 and mid-6<pcx+32) or (row==2 and mid+6>pcx-13 and mid-6<pcx+14):continue
   def score(c):
    l,wi=c
    return sum(pane(x,y+j) for x in range(l,l+wi) for j in [-1,0,1])/3-.30*sum(pane(x,y+j) for x in [l-2,l-1,l+wi,l+wi+1] for j in [-1,0,1])-.17*abs(l+wi/2-mid)-.16*(wi-12)
   l,wi=max(((l,wi) for l in range(math.floor(mid-9),math.ceil(mid-4)+1) for wi in [12,13]),key=score);bays.append([col,l,l+wi])
   gold=[(x,z) for x in range(l,l+wi) for z in range(math.ceil(yt),math.ceil(yb)) if ochre(im.getpixel((x,z)))]
   if gold:och.append([row,col])
   if abs(mid-pcx)>45 and col%2==0:
    sx=l+wi+2;sz=y-1
    rgb=[im.getpixel((x,v)) for x in range(sx,sx+4) for v in range(sz,sz+3)]
    if min(sum(c) for c in rgb)>140 and sum((k==1 or r>g+5) for r,g,b in rgb)>=11:bricks.append([sx,sz])
  rows.append([yt,yb,bays])
 assert len(bricks)>10 and len(och)>0
 data.append({'rows':rows,'pigments':och,'brick':bricks})
s='// Measured visible sashes and material donors from R277. See scripts/derive-dorm-pair.py.\nexport const DORM_PAIR_SOURCE='+json.dumps(data,separators=(',',':'))+';\n'
p=repo/'src/ember/tiled-dorm-pair-registration.js'
if args.check:assert p.read_text()==s
else:p.write_text(s)
print([(sum(len(r[2]) for r in v['rows']),v['pigments'],len(v['brick'])) for v in data])
