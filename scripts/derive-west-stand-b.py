#!/usr/bin/env python3
"""Rebuild the closed B stand's sheet + fixtures from the editable R277 TMX, not a screenshot."""
import argparse, hashlib, json
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]; game=root/'public/ember-campus/tiled-r277'
pa=argparse.ArgumentParser();pa.add_argument('tmx',type=Path);pa.add_argument('--check',action='store_true');a=pa.parse_args()
m=ET.parse(a.tmx).getroot(); sha=lambda p:hashlib.sha256(p).hexdigest()
assert sha(a.tmx.read_bytes())==json.loads((game/'r277-world.json').read_text())['sourceTmxSha256']
sets=[(int(t.get('firstgid')),t.get('source')) for t in m.findall('tileset')]
layers={465:22,466:22,474:23,831:139,832:139,833:140,834:140,835:140,963:240,1146:423,1147:424,1148:425,1149:426}
objects={};src=[]
for layer in m.findall('objectgroup'):
 for obj in layer.findall('object'):
  oid=int(obj.get('id'))
  if oid not in layers:continue
  assert int(layer.get('id'))==layers[oid];gid=int(obj.get('gid'));fg,fil=next(s for s in reversed(sets) if s[0]<=gid)
  ts=a.tmx.parent/fil;e=ET.parse(ts).getroot();W,H,C=(int(e.get(k)) for k in ('tilewidth','tileheight','columns'));u=(gid-fg)%C*W;v=(gid-fg)//C*H
  im=Image.open(ts.parent/e.find('image').get('source')).convert('RGBA').crop((u,v,u+W,v+H))
  x=int(obj.get('x'));z=int(obj.get('y'))-H
  objects[oid]=(im,x,z);src.append([oid,layers[oid],gid,[x,z],sha(im.tobytes())])
assert len(objects)==len(layers)
L,T=448,2532;W,H=192,320;atlas=Image.new('RGBA',(512,384));ground=Image.new('RGBA',(W,H))
def onto(dst,oid):
 im,x,z=objects[oid]; dst.alpha_composite(im,(x-L,z-T))
# The upper concourse is continuous in #1146. Start B at a native board joint
# with a lower continuation in the old terrain, below the first B roof, not at the A stand.
for i in (1146,963):onto(ground,i)
atlas.paste(ground,(0,0)); projected=Image.new('RGBA',(W,H))
for i in [1147,1148]:onto(projected,i)
atlas.paste(projected,(192,0))
def sample(oid,b):
 im,x,z=objects[oid];return im.crop((b[0]-x,b[1]-z,b[2]-x,b[3]-z))
# Small original chips from the four R200 layers. Never stretch a seat or
# pre-rendered shadow onto a floor or wall. Chips used for side grain are opaque.
chips={
 'tread':(1147,(596,2660,604,2674)),'concrete':(1147,(573,2667,584,2682)),
 'edgestone':(1148,(624,2673,634,2685)),'planks':(1146,(485,2788,500,2802)),
 'tin1':(1149,(456,2556,473,2565)),'tin2':(1149,(455,2780,476,2789)),
 'patchwood':(833,(577,2732,582,2735)),'patchpaint':(834,(587,2746,591,2748)),
 'patchwood2':(835,(607,2739,611,2741))}
rects={}
for index,(name,(oid,box)) in enumerate(chips.items()):
 im=sample(oid,box);cols=[p for p in im.getdata() if p[3]>220];assert cols
 fill=Counter(cols).most_common(1)[0][0];imp=Image.new('RGBA',im.size,fill);imp.alpha_composite(im);imp=imp.resize((16,16),Image.Resampling.NEAREST);x=386+(index%6)*20;y=4+(index//6)*20;atlas.paste(imp,(x,y));rects[name]=[x+.5,y+.5,x+15.5,y+15.5]
seat=[]
markers=[(129,114,94),(79,115,119),(45,69,72)]
for oid in [465,466]:
 im,ox,oz=objects[oid]
 for row in range(8):
  for col in range(4):
   x=4+10*col;z=3+11*row+2*col;px=Counter([p[:3] for p in im.crop((x,z+2,x+6,z+7)).getdata()]);k=max(range(3),key=lambda j:px[markers[j]])
   assert px[markers[k]]>=13
   seat.append([oid,row,col,k,ox+x+3,oz+z+4]) # paint-centre / near edge incl. isometric shear
# Recover the three original cases from the opaque islands. Sparse rust specks
# under the cases and the semi-transparent painted cast shadows are not boxes.
img,ox,oz=objects[474]
pix={(x,z) for z in range(img.height) for x in range(img.width) if img.getpixel((x,z))[3]>127}
cases=[]
while pix:
 q=[pix.pop()];found=list(q)
 while q:
  x,z=q.pop()
  for v in ((x-1,z),(x+1,z),(x,z-1),(x,z+1)):
   if v in pix:pix.remove(v);q.append(v);found.append(v)
 if len(found)<100:continue
 cols=Counter(img.getpixel(v)[:3] for v in found)
 X=[ox+x for x,z in found];Z=[oz+z for x,z in found]
 cases.append([min(X),min(Z),max(X)+1,max(Z)+1,len(found),list(cols.most_common(1)[0][0])])
cases.sort(); assert [c[4] for c in cases]==[244,243,243]
# Materials of non-orthographic faces stay within actual R09/68 paint families.
palette={'teal':[79,115,119],'tealLight':[129,155,146],'tealDark':[62,85,89],
 'wood':[129,114,94],'woodLight':[166,142,111],'woodDark':[93,92,79],
 'iron':[68,78,78],'bolt':[123,131,128],'rust':[133,123,95],'brace':[81,94,94],
 'caseBrown':[96,92,76],'caseGreen':[85,107,102],'caseFrame':[55,78,76],'caseHinge':[96,119,115],'caseBright':[140,152,134],'caseScrape':[154,147,122],'lightStone':[169,166,151],'darkStone':[74,94,96],'dry':[105,119,112],'edge':[135,141,131]}
d=ImageDraw.Draw(atlas)
for index,(name,rgb) in enumerate(palette.items()):
 x=386+5*index;y=47;d.rectangle((x,y,x+3,y+3),fill=tuple(rgb)+(255,));rects[name]=[x+1.5,y+1.5,x+1.5,y+1.5]
# An opaque strip of actual R118 lettering over its real R200 catwalk.
source={'extent':[L,T,W,H],'objects':sorted(src),'seatMarks':seat,'cases':cases,'rect':rects}
dest=game/'art/look/r277-west-stand-b.png';js=root/'src/ember/tiled-stand-b-registration.js'
text='// Generated by scripts/derive-west-stand-b.py from R277.\nexport const STAND_B_SOURCE='+json.dumps(source,separators=(',',':'))+';\n'
if a.check:
 assert js.read_text()==text and Image.open(dest).convert('RGBA').tobytes()==atlas.tobytes()
else:
 atlas.save(dest,optimize=True);js.write_text(text)
print('R277 west stand B:',Counter(v[3] for v in seat),len(src),'original layers/objects',atlas.size)
