#!/usr/bin/env python3
"""Derive the visible south window courses and brick swatches, not a speculative north elevation."""
import argparse,hashlib,json,math
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('--tmx',type=Path);p.add_argument('--check',action='store_true');args=p.parse_args()
root=Path(__file__).resolve().parents[1];base=root/'public/ember-campus/tiled-r277';world=json.loads((base/'r277-world.json').read_text())
im=Image.open(base/world['art']['northReference']).convert('RGB')
sha=hashlib.sha256(im.tobytes()).hexdigest();assert sha==world['northReferenceRgbSha256']
if args.tmx:
 assert hashlib.sha256(args.tmx.read_bytes()).hexdigest()==world['sourceTmxSha256'];tmx=ET.parse(args.tmx).getroot()
 assert tmx.find(".//objectgroup[@id='7']/object[@id='365']") is not None
 assert tmx.find(".//objectgroup[@id='514']/object[@id='1237']") is not None
def ochre(p):
 r,g,b=p;return r>165 and g>100 and r>g*1.15 and b<g*.82
def pane(x,y):
 r,g,b=im.getpixel((x,y));return r<60 and g>=r+5 and b>=g+3 or ochre((r,g,b)) or g>b+8 and r<=g+4
def weight(x,y):return sum(pane(x,y+j) for j in [-1,0,1])/3
heights=[(3713,3710.12,3717.26),(3703,3699.90,3707.32),(3692,3689.68,3696.42),(3682,3679.48,3687.1),(3673,3669.33,3676.3),(3663,3661.62,3666.31)]
rows=[];accents=[];swatches=[]
for i,(y,yt,yb) in enumerate(heights):
 bays=[]
 for j in range(14):
  if i==0 and j in (6,7):bays.append(None);continue
  pred=1243.94+j*64/3+(3718.50-y)*.24
  choices=[]
  for a in range(math.floor(pred-8),math.ceil(pred-4)+1):
   for w in (12,13):
    b=a+w;score=sum(weight(x,y) for x in range(a,b))-.56*sum(weight(x,y) for x in [a-2,a-1,b,b+1])-.4*abs((a+b)/2-pred)-.38*(w-12)
    choices.append((score,-abs((a+b)/2-pred),a,b))
  _,_,a,b=max(choices);bays.append([a,b]);px=[(x,yy) for yy in range(math.ceil(yt),math.ceil(yb)) for x in range(a,b) if ochre(im.getpixel((x,yy)))]
  if px:accents.append([i,j,[min(x for x,y in px),min(y for x,y in px),max(x for x,y in px),max(y for x,y in px)]])
 # Asset paint between high-contrast window sashes: used as mortar & brick texture for the north reconstruction.
 for j in (1,3,5,8,10,12):
  if not (bays[j] and bays[j+1]):continue
  x=int((bays[j][1]+bays[j+1][0])/2);y0=int(math.ceil(yt+1))
  for x0 in [x-2,x-3,x-1]:
   patch=[im.getpixel((xx,yy)) for xx in range(x0,x0+5) for yy in range(y0,y0+4)]
   if sum(r>g+7 and r>=b+5 for r,g,b in patch)>=17:
    swatches.append([x0,y0,x0+4,y0+3]);break
 rows.append({'sourceY':y,'top':yt,'bottom':yb,'bays':bays})
assert [sum(b is not None for b in row['bays']) for row in rows]==[12,14,14,14,14,14]
assert len(swatches)>14 and (accents and all((i,j)!=(0,5) for i,j,b in accents))
out=root/'src/ember/tiled-dorm09-registration.js'
js='// Source: Dorm 09 footprint #365 and R222 #1237. Rebuild with scripts/derive-dorm09-court.py.\nexport const DORM09_SOURCE='+json.dumps(dict(sha=sha,rows=rows,accents=accents,swatches=swatches),separators=(',',':'))+';\n'
if args.check:assert out.read_text()==js
else:out.write_text(js)
print('R277 #365: 82 south openings;',len(swatches),'native brick samples; ochre',accents)
