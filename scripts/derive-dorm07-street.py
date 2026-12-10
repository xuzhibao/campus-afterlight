#!/usr/bin/env python3
"""Register the visible south sashes of #363 against the accepted native art."""
import argparse, hashlib, json, math
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('--tmx',type=Path);p.add_argument('--check',action='store_true');args=p.parse_args()
root=Path(__file__).resolve().parents[1];base=root/'public/ember-campus/tiled-r277';world=json.loads((base/'r277-world.json').read_text())
im=Image.open(base/world['art']['northReference']).convert('RGB')
assert hashlib.sha256(im.tobytes()).hexdigest()==world['northReferenceRgbSha256']
if args.tmx:
 assert hashlib.sha256(args.tmx.read_bytes()).hexdigest()==world['sourceTmxSha256'];m=ET.parse(args.tmx).getroot()
 for layer,ids in [(7,[363]),(41,[570,571]),(416,[1139]),(417,[1140]),(418,[1141])]:
  assert all(m.find(f".//objectgroup[@id='{layer}']/object[@id='{i}']") is not None for i in ids)
def amber(rgb):
 r,g,b=rgb;return r>165 and g>95 and r>g*1.16 and b<g*.82
def pane(x,y):
 r,g,b=im.getpixel((x,y));return r<60 and g>r+4 and b>g+2 or amber((r,g,b))
# Include only windows visible outside the two existing painted porches and plaques.
windows=[];ochres=[];bricks=[]
for floor,(yt,yb) in enumerate([(3738.76,3744.89),(3728.49,3734.76),(3717.70,3724.72),(3707.87,3714.62),(3697.77,3703.88),(3689.65,3693.86)]):
 y=math.floor((yt+yb)/2);bays=[]
 for col in range(41):
  mid=1617.9+21.90*col+.242*(3748-y)
  if floor<=2 and any(abs(mid-c)<(38 if floor<=1 else 30) for c in [1805,2315]):continue
  if floor==3 and any(abs(mid-c)<19 for c in [1802,2312]):continue
  def score(ch):
   a,w=ch;return sum(pane(x,y+j) for x in range(a,a+w) for j in (-1,0,1))/3-.38*sum(pane(x,y+j) for x in [a-1,a-2,a+w,a+w+1] for j in [-1,0,1])-.2*abs(a+w/2-mid)-.22*(w-12)
  a,w=max(((a,w) for a in range(math.floor(mid-8),math.ceil(mid-4)+1) for w in [12,13]),key=score)
  bays.append([col,a,a+w]);och=[(x,v) for x in range(a,a+w) for v in range(math.ceil(yt),math.ceil(yb)) if amber(im.getpixel((x,v)))]
  if och:ochres.append([floor,col,min(x for x,v in och),min(v for x,v in och),max(x for x,v in och),max(v for x,v in och)])
  if col%3==0:
   sx=a+w+2;sy=y-1
   if all(abs(sx-c)>43 for c in [1802,2312]) and sum(im.getpixel((x,v))[0]>im.getpixel((x,v))[1]+5 for x in range(sx,sx+4) for v in range(sy,sy+3))>=11:bricks.append([sx,sy])
 windows.append([yt,yb,bays])
assert len(ochres)>=5 and len(bricks)>=15
out=root/'src/ember/tiled-dorm07-registration.js';data=dict(nativeRgb=world['northReferenceRgbSha256'],rows=windows,ochres=ochres,brickPatches=bricks)
s='// Native R277 south elevation of #363; scripts/derive-dorm07-street.py --check.\nexport const DORM07_NATIVE='+json.dumps(data,separators=(',',':'))+';\n'
if args.check:assert out.read_text()==s
else:out.write_text(s)
print([len(x[2]) for x in windows],len(ochres),len(bricks))
