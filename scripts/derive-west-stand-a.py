#!/usr/bin/env python3
"""Rebuild the closed A stand's sheet, timing booth and fixtures from the editable R277 TMX, not a screenshot."""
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
layers={463:22,464:22,467:22,469:22,472:23,473:23,218:4,220:4,904:183,905:184,1010:287,1011:288,746:98,747:99,748:99,749:99,1062:339,1063:340,962:239,1146:423,1147:424,1148:425,1149:426}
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
L,T=416,2148;W,H=224,384;atlas=Image.new('RGBA',(512,384));ground=Image.new('RGBA',(W,H))
def onto(dst,oid):
 im,x,z=objects[oid]; dst.alpha_composite(im,(x-L,z-T))
# Recover the A letter above the old stencil and the mud across the deck.
# The map only supplies the 2D elevation of the hut, not any side views.
for i in (1146,467,469,962,220):onto(ground,i)
atlas.paste(ground,(0,0))
facade=Image.new('RGBA',(W,H))
for i in (472,904,905,1010,1011):onto(facade,i)
def timing(b):return facade.crop((b[0]-L,b[1]-T,b[2]-L,b[3]-T))
# Preserve exact flecks and folds on the cold roll roofing and the three panes.
def patch(name,b,x,y):
 im=timing(b);assert im.getchannel('A').getextrema()==(255,255)
 atlas.paste(im,(x,y));rects[name]=[x+.5,y+.5,x+im.width-.5,y+im.height-.5]
rects={}
patch('tar',(557,2159,604,2172),248,104)
patch('glassL',(558,2178,571,2190),248,124)
patch('glassM',(574,2178,587,2190),266,124)
patch('glassR',(589,2178,602,2190),284,124)
patch('clock',(559,2192,588,2198),248,141)
def sample(oid,b):
 im,x,z=objects[oid];return im.crop((b[0]-x,b[1]-z,b[2]-x,b[3]-z))
# Small original chips from the four R200 layers. Never stretch a seat or
# pre-rendered shadow onto a floor or wall. Chips used for side grain are opaque.
chips={
 'tread':(1147,(579,2286,588,2299)),'concrete':(1147,(569,2344,581,2357)),
 'edgestone':(1148,(613,2350,624,2364)),'planks':(1146,(454,2206,469,2220)),
 'tin1':(1149,(443,2272,462,2283)),'tin2':(1149,(460,2471,477,2483)),
 'flake':(1062,(568,2278,576,2286)),'plate':(1063,(578,2324,586,2332))}
for index,(name,(oid,box)) in enumerate(chips.items()):
 im=sample(oid,box);cols=[p for p in im.getdata() if p[3]>220];assert cols
 fill=Counter(cols).most_common(1)[0][0];imp=Image.new('RGBA',im.size,fill);imp.alpha_composite(im);imp=imp.resize((16,16),Image.Resampling.NEAREST);x=386+(index%6)*20;y=4+(index//6)*20;atlas.paste(imp,(x,y));rects[name]=[x+.5,y+.5,x+15.5,y+15.5]
seat=[]
markers=[(103,136,134),(66,116,133),(45,69,72)]
for oid in [463,464]:
 im,ox,oz=objects[oid]
 for row in range(8):
  for col in range(4):
   x=4+10*col;z=3+11*row+2*col;px=Counter([p[:3] for p in im.crop((x,z+2,x+6,z+7)).getdata()]);k=max(range(3),key=lambda j:px[markers[j]])
   assert px[markers[k]]>=13
   seat.append([oid,row,col,k,ox+x+3,oz+z+4]) # paint-centre / near edge incl. isometric shear
# Recover the three original cases from the opaque islands. Sparse rust specks
# under the cases and the semi-transparent painted cast shadows are not boxes.
img,ox,oz=objects[473]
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
cases.sort(); assert [c[:4] for c in cases]==[[482,2360,503,2373],[502,2365,523,2378],[532,2368,553,2381]]
# Materials of non-orthographic faces stay within actual R09/168 paint families.
palette={'teal':[66,116,133],'tealLight':[118,162,162],'tealDark':[48,75,86],
 'slate':[103,136,134],'slateLight':[162,168,138],'slateDark':[79,101,95],
 'iron':[68,78,78],'bolt':[123,131,128],'rust':[133,123,95],'brace':[81,94,94],
 'caseBrown':[96,92,76],'caseGreen':[85,107,102],'caseFrame':[55,78,76],'caseHinge':[96,119,115],'caseBright':[140,152,134],'caseScrape':[154,147,122],'lightStone':[169,166,151],'darkStone':[74,94,96],'dry':[105,119,112],'edge':[135,141,131]}
palette.update({'zinc':[104,123,121],'hull':[67,89,89],'glass':[38,62,67],'jamb':[29,54,57],
 'ridge':[155,157,141],'panel':[109,122,104],'letter':[168,145,104],'grille':[48,74,84],
 'horn':[82,105,106],'bell':[132,148,138],'wreck':[154,115,87],'corrosion':[152,91,64],
 'tyre':[37,45,48],'umber':[105,85,72],'dented':[129,133,122]})
d=ImageDraw.Draw(atlas)
for index,(name,rgb) in enumerate(palette.items()):
 x=250+5*index;y=58;d.rectangle((x,y,x+3,y+3),fill=tuple(rgb)+(255,));rects[name]=[x+1.5,y+1.5,x+1.5,y+1.5]
# Tiny chips fill the non-orthographic faces without reusing the north silhouette.
source={'extent':[L,T,W,H],'objects':sorted(src),'seatMarks':seat,'cases':cases,'rect':rects}
dest=game/'art/look/r277-west-stand-a.png';js=root/'src/ember/tiled-stand-a-registration.js'
text='// Generated by scripts/derive-west-stand-a.py from R277.\nexport const STAND_A_SOURCE='+json.dumps(source,separators=(',',':'))+';\n'
if a.check:
 assert js.read_text()==text and Image.open(dest).convert('RGBA').tobytes()==atlas.tobytes()
else:
 atlas.save(dest,optimize=True);js.write_text(text)
print('R277 west stand A:',Counter(v[3] for v in seat),len(src),'original layers/objects',atlas.size)
