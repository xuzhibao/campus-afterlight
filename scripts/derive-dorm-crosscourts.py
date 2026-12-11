#!/usr/bin/env python3
"""Compile the two R277 dorm cross courts from layer 1 and the layer 5 occupancy grid."""
import argparse, base64, hashlib, json, math, random, zlib
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
import numpy as np
from PIL import Image, ImageDraw

root=Path(__file__).resolve().parents[1]; art=root/'public/ember-campus/tiled-r277'
p=argparse.ArgumentParser();p.add_argument('tmx',type=Path);p.add_argument('--check',action='store_true');args=p.parse_args()
tmx=args.tmx;world=json.loads((art/'r277-world.json').read_text());sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(tmx.read_bytes())==world['sourceTmxSha256']; m=ET.parse(tmx).getroot()
def layer(i):
 d=m.find('.//layer[@id="%s"]/data'%i);return np.frombuffer(zlib.decompress(base64.b64decode(d.text)),'<u4').reshape(120,88)
terrain,nav=layer(1),layer(5);assert np.array_equal(nav.astype(np.int32)-14506,np.array(world['navigation']['cells']).reshape(120,88))
tiles=[]
for t in m.findall('tileset')[:3]:
 tsx=tmx.parent/t.get('source');ts=ET.parse(tsx).getroot();tiles.append((int(t.get('firstgid')),int(ts.get('columns')),Image.open(tsx.parent/ts.find('image').get('source')).convert('RGB')))
spine=np.asarray(Image.open(art/'art/look/r277-dorm-promenade.png').convert('RGBA'))
boxes=[[2078,3229,2549,3264],[2078,3413,2549,3448]]; S=2; atlas=Image.new('RGBA',(1024,160)); record=[]; stats=[]; source=[]; occupied=[]
colors={'chalk':[160,151,127],'river':[136,132,113],'fossil':[177,161,132],'soot':[112,109,96], 'slate':[102,123,127],'iron':[122,132,126],'terra':[152,102,76],'brick':[142,113,84],'rim':[127,127,108],'cinder':[104,105,91],'root':[134,117,87],'grit':[135,131,110]}

def clip(poly,n,k):
 result=[]
 for a,b in zip(poly,poly[1:]+poly[:1]):
  av=a[0]*n[0]+a[1]*n[1]-k;bv=b[0]*n[0]+b[1]*n[1]-k
  if av>=0:result.append(a)
  if (av>0)!=(bv>0) and abs(av-bv)>1e-8:
   v=av/(av-bv);result.append((a[0]+v*(b[0]-a[0]),a[1]+v*(b[1]-a[1])))
 return result

def bounds(poly,l,t,r,b):
 for n,k in [((1,0),l),((-1,0),-r),((0,1),t),((0,-1),-b)]:
  poly=clip(poly,n,k) if poly else []
 return poly

def center(poly):return tuple(sum(p[d] for p in poly)/len(poly) for d in [0,1])
def area(poly):return abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(poly,poly[1:]+poly[:1])))/2
def rgb(c):return tuple(int(min(255,max(0,v))) for v in c)
for zone,(x0,y0,x1,y1) in enumerate(boxes):
 rng=random.Random(45167+zone*229); w,h=x1-x0,y1-y0; native=Image.new('RGB',(w,h)); cells=[]
 for ty in range(y0//32,(y1-1)//32+1):
  for tx in range(x0//32,(x1-1)//32+1):
   gid=int(terrain[ty,tx]);fg,cols,ts=next(d for d in reversed(tiles) if gid>=d[0]);u,v=(gid-fg)%cols*32,(gid-fg)//cols*32
   native.paste(ts.crop((u,v,u+32,v+32)),(tx*32-x0,ty*32-y0));cells.append([tx,ty,gid,int(nav[ty,tx])])
 raw=np.asarray(native).astype('int16');yy,xx=np.indices((h,w));xx+=x0; yy+=y0
 # Source tiles change GID across every column. Register their actual neutral pavement, never its olive turf.
 good=(raw[:,:,0]>92)&(abs(raw[:,:,2]-raw[:,:,0])<22)&(abs(raw[:,:,1]-raw[:,:,0])<13)&(yy>=y0+1)&(yy<y1-1)
 old=np.zeros_like(good);valid=xx>=2528;old[valid]=spine[56+2592-xx[valid],1+yy[valid]-3040,3]>0;good&=~old
 # Collapse identical successive scanlines; half-open source-pixel runs keep even the five native grass pinholes clear.
 occ=good&(nav[yy//32,xx//32]==14508);runs=[]
 for k,line in enumerate(occ):
  delta=np.diff(np.r_[False,line,False].astype(int));edges=(np.flatnonzero(delta)+x0).tolist()
  if not edges:continue
  if runs and runs[-1][1]==k+y0 and runs[-1][2:]==edges:runs[-1][1]+=1
  else:runs.append([k+y0,k+y0+1,*edges])
 occupied.extend(runs)
 source.append({'cells':cells,'terrainRgb':sha(native.tobytes()),'paveMask':sha(np.packbits(good,bitorder='little').tobytes()),'alphaPixels':int(good.sum()),'navPixels':{str(v):int(np.count_nonzero(good&(nav[yy//32,xx//32]==14506+v))) for v in [0,1,2]}})
 # Eight small soil failures eat into the occupied forecourt; their scalloped lips never cross a WALK tile.
 breaks=[(63,11,1),(119,12,-1),(180,22,1),(258,26,-1),(321,18,1),(435,13,-1)] if zone==0 else [(49,12,-1),(95,19,1),(161,14,-1),(237,32,1),(317,17,-1),(397,19,1),(438,11,-1)]
 field=lambda x,z:sum(max(0,1-((x-c-(z-17)*.31)/r)**2)*max(0,(z-13)/19 if sign==1 else (21-z)/19) for c,r,sign in breaks)
 row=[];count=Counter();pixsize=(w*S,h*S); nr=np.random.default_rng(674+zone);v,u=np.indices((h*S,w*S))/S
 fall=np.vectorize(field)(u,v);noise=nr.normal(0,4.4,u.shape); grain=2.8*np.sin(u*.072+v*.19)+2.3*np.cos((u+v)*.149)
 soil=np.array([108,101,80] if zone==0 else [98,96,78]); deep=np.clip(fall,0,1)*18
 base=soil[None,None,:]+(noise+grain-deep)[:,:,None];img=Image.fromarray(np.uint8(np.clip(base,0,255)));d=ImageDraw.Draw(img)
 def xy(poly):return [(round(x*S),round(z*S)) for x,z in poly]
 def textline(points,col):d.line(xy(points),fill=rgb(col),width=1)
 def polygon(poly,kind,ht,tilt,ang=None,detail=1):
  if len(poly)<3 or area(poly)<.15:return
  # Quarters of a native texel register the same top on GPU and in albedo.
  quant=[]
  for x,z in poly:
   q=(round(x*4),round(z*4));
   if not quant or quant[-1]!=q:quant.append(q)
  if len(quant)>1 and quant[0]==quant[-1]:quant.pop()
  if len(quant)<3 or area(quant)<4:return
  poly=[(a/4,b/4) for a,b in quant];cx,cz=center(poly);n=len(quant);k=rng.randrange(16) if ang is None else ang; tone=np.array(colors[kind],float)+rng.uniform(-8,8)+4.8*math.sin(cx*.052+cz*.20); qp=xy(poly);d.polygon(qp,fill=rgb(tone));sq=area(poly)
  if detail:
   # Mineral inclusions are down at native-texel scale: no painted directional shadow.
   mask=Image.new('1',pixsize,0);md=ImageDraw.Draw(mask);md.polygon(qp,1)
   ml,mt,mr,mb=mask.getbbox();pget=mask.load();l,t,r,b=[min(x for x,z in poly),min(z for x,z in poly),max(x for x,z in poly),max(z for x,z in poly)]
   for _ in range(min(140,int(sq*1.25))):
    X=rng.randrange(ml,mr);Z=rng.randrange(mt,mb)
    if pget[X,Z]: d.point((X,Z),fill=rgb(tone+rng.choice([-13,-8,-5,5,8,12])))
   if kind in ('chalk','fossil','slate','iron') and sq>30:
    for _ in range(1+(sq>110)):
     X=rng.randrange(ml,mr);Z=rng.randrange(mt,mb);sgn=1 if zone==0 else -1
     for j in range(rng.randrange(4,12)):
      if X>=mr or Z>=mb or Z<mt:break
      if pget[X,Z]:d.point((X,Z),fill=rgb(tone+(-11 if zone else 10)))
      X+=1;Z+=sgn*(rng.random()<.35)
  row.append([int(ht),int(tilt),int(k),[v for q in quant for v in q]]);count[kind]+=1
 def stone(poly,kind,ht=65,frag=True):
  poly=bounds(poly,.1,1.05,(w-.35 if zone==0 else 449.7),h-1.05)
  if len(poly)<3 or area(poly)<2.3:return
  cx,cz=center(poly);fail=field(cx,cz);blocked=nav[(int(cz)+y0)//32,(int(cx)+x0)//32]==14508
  if blocked and fail>rng.uniform(.27,.76):return
  # Shrink toward centroid to expose repaired joints. One broken arris on some exterior flags.
  ring=[];shrink=rng.uniform(.40,.69) if kind not in ('terra','brick') else rng.uniform(.31,.52)
  for x,z in poly:
   dx,dz=x-cx,z-cz;dist=math.hypot(dx,dz);f=max(.53,1-shrink/max(.4,dist));ring.append((cx+dx*f,cz+dz*f))
  if len(ring)>=4 and area(ring)>24 and rng.random()<.68:
   j=rng.randrange(len(ring));a0=ring[j-1];a=ring[j];b=ring[(j+1)%len(ring)];f=rng.uniform(.12,.28);ring[j:j+1]=[(a[0]+(a0[0]-a[0])*f,a[1]+(a0[1]-a[1])*f),(a[0]+(b[0]-a[0])*f*.8,a[1]+(b[1]-a[1])*f*.8)]
  hgt=ht+rng.randrange(-10,11)+17*(blocked and fail>.21);slope=rng.randrange(5,16);orient=rng.randrange(16)
  if frag and area(ring)>35 and rng.random()<(.12+.25*min(1,fail)):
   a=rng.uniform(-.73,.84);n=(math.cos(a),math.sin(a));line=cx*n[0]+cz*n[1]+rng.uniform(-1.3,1.3)
   for shape,dip in [(clip(ring,n,line+.55),0),(clip(ring,(-n[0],-n[1]),-line+.55),-17)]:
    if len(shape)>=3 and area(shape)>4:polygon(shape,kind,hgt+dip,slope,orient)
   count['split']+=1
  else:polygon(ring,kind,hgt,slope,orient)
 def band(left,right,t,b,lo,hi,roles,height):
  x=left
  while x<right-.35:
   nxt=min(right,x+rng.uniform(lo,hi));
   if right-nxt<lo*.40:nxt=right
   sl=rng.uniform(-1.3,1.3);poly=[(x,t),(nxt,t),(nxt+sl,b),(x+sl,b)];stone(poly,rng.choice(roles),height);x=nxt
 # Source layer 1 is two used courts. Separate construction jobs, not a palette swap of one bond.
 if zone==0:
  # Long worn limestone/aggregate beds; isolated shell beds below the off-centre east repair.
  for j,(t,b) in enumerate([(1.1,4.9),(4.9,12.3),(12.3,21.9),(21.9,30.0),(30,33.9)]):
   band(0,429,t,b,10 if j in (0,4) else 13,24 if j in (0,4) else 32,('rim','river') if j in (0,4) else ('chalk','chalk','river','fossil'),79 if j in (0,4) else 68)
  # Old fan of wedge-cut limestone abuts the east spine; cut annular segments in radial courses.
  cc=(481,17);rr=[0,12,21,30,41,56,70]
  for j,(ri,ro) in enumerate(zip(rr,rr[1:])):
   n=2*j+7;start=-math.pi*.49-(j%2)*math.pi/(2*n)
   for i in range(n+2):
    a=start+i*math.pi/n;b=a+math.pi/n;mid=(a+b)/2
    pt=lambda r,q:(cc[0]-r*math.cos(q),cc[1]+r*math.sin(q))
    q=[pt(ri,a),pt(ro,a),pt(ro,mid),pt(ro,b),pt(ri,b),pt(ri,mid)];q=bounds(q,429,1.1,w-.2,33.9)
    if len(q)>2:stone(q,rng.choice(('river','fossil','chalk','chalk')),71+j*2,False)
 else:
  # Blue split slate, laid across the court. Old repairs follow two diagonal cuts between original bands.
  for j,(t,b) in enumerate([(1.1,4.8),(4.8,10.1),(10.1,18.4),(18.4,24.7),(24.7,30.4),(30.4,33.9)]):
   x=0
   while x<450:
    e=min(450,x+rng.uniform(15,42));a=(t-17)*.31;b2=(b-17)*.31
    q=[(x+a,t),(e+a,t),(e+b2,b),(x+b2,b)];span=[(0,72),(96,241),(260,392),(420,453)]
    for l,r in span:
     shape=bounds(q,l+(t-17)*.48 if l else -4,t,r+(b-17)*.48 if r<450 else 453,b)
     if len(shape)>=3:stone(shape,rng.choice(('slate','slate','iron') if j not in (0,5) else ('rim','iron')),62 if j not in (0,5) else 88)
    x=e
  # Three staggered patches of plain, fired red brick. Smoothed river edging remains slate.
  for L,R in [(72,96),(241,260),(392,420)]:
   for ry in range(7):
    t=1+ry*4.75;b=min(34,t+4.75);offset=(ry%2)*5.;start=L-12-offset
    for xx0 in np.arange(start,R+15,10.2):
     q=[(xx0+(t-17)*.48,t),(xx0+10.2+(t-17)*.48,t),(xx0+10.2+(b-17)*.48,b),(xx0+(b-17)*.48,b)];q=clip(clip(q,(1,-.48),L-17*.48),(-1,.48),-R+17*.48)
     if len(q)>=3:stone(q,rng.choice(('terra','terra','brick')),76,False)
 # Under the old concrete string, turf exposes short gravel fans, split caps and bent grass rhizomes.
 # They sit only on the existing paved side of the grass, entirely on occupied original grid cells.
 for c,r,sign in breaks:
  for _ in range(20):
   X=c+rng.uniform(-r*.8,r*.8);Z=(rng.uniform(24,33.4) if sign==1 else rng.uniform(1.6,10));
   if field(X,Z)<.43 or nav[(int(Z)+y0)//32,(int(X)+x0)//32]!=14508:continue
   if rng.random()<.28:
    w2=rng.uniform(.5,1.7);h2=rng.uniform(.4,1.0);q=[(X-w2,Z),(X-w2*.32,Z-h2),(X+w2*.8,Z-h2*.55),(X+w2,Z),(X+w2*.2,Z+h2)];polygon(q,rng.choice(('cinder','grit','rim')),rng.randrange(48,95),rng.randrange(3,12),detail=0)
   else:d.point((round(X*S),round(Z*S)),fill=rgb(np.array([97,97,66])+rng.uniform(-14,15)))
  for k in range(3):
   X=c+rng.uniform(-r*.48,r*.48);Z=(32.15 if sign==1 else 2.2);length=rng.uniform(3.4,9.);p0=(X,Z);p1=(X+rng.uniform(-2,2),Z-sign*length*.47);p2=(p1[0]+rng.uniform(-2.6,2.6),Z-sign*length)
   if not all(nav[(int(z)+y0)//32,(int(x)+x0)//32]==14508 for x,z in [p0,p1,p2]):continue
   for aa,bb,thick in [(p0,p1,.58),(p1,p2,.37)]:
    q=[(aa[0]-thick,aa[1]),(aa[0]+thick,aa[1]),(bb[0]+thick*.33,bb[1]),(bb[0]-thick*.33,bb[1])];polygon(q,'root',rng.randrange(47,63),4,detail=0)
 # A thin bed can meet the irregular west edge of the previously registered southern spine; no new raised overlay there.
 # Shading at individual stone scale, wood/stone relief remains actual geometry lit by the game.
 px=np.asarray(img).astype('int16');fine=nr.integers(-3,4,px.shape[:2]);img=Image.fromarray(np.uint8(np.clip(px+fine[:,:,None],0,255))).convert('RGBA');img.putalpha(Image.fromarray((good*255).astype('uint8')).resize(pixsize,Image.Resampling.NEAREST));atlas.paste(img,(4,4+zone*80));record.append(row);stats.append(dict(count))
reg={'sourceTmx':world['sourceTmxSha256'],'northRgb':world['northReferenceRgbSha256'],'bounds':boxes,'source':source,'stats':stats};js='// Native quarter-pixel rings from scripts/derive-dorm-crosscourts.py.\nexport const CROSSCOURTS='+json.dumps(reg,separators=(',',':'))+';\nexport const COURT_STONES=[\n'+',\n'.join('['+',\n'.join(json.dumps(v,separators=(',',':')) for v in row)+']' for row in record)+'\n];\n';j=root/'src/ember/tiled-dorm-crosscourt-registration.js';a=art/'art/look/r277-dorm-crosscourts.png'
mask=root/'src/ember/tiled-dorm-crosscourt-mask.js'
maskCode="// Layer 1 hardscape ∩ original layer 5 BLOCK; [top,bottom,left,right,…), native pixels.\nexport const CROSSCOURT_OCCUPIED_ROWS=Object.freeze("+json.dumps(occupied,separators=(',',':'))+".map(Object.freeze));\nexport function isDormCrosscourtOccupiedPixel(px,py){\n const x=Math.floor(px),y=Math.floor(py);\n for(const [t,b,...ends] of CROSSCOURT_OCCUPIED_ROWS){\n  if(y<t)return false;if(y>=b)continue;\n  for(let i=0;i<ends.length;i+=2)if(x>=ends[i]&&x<ends[i+1])return true;\n  return false;\n }\n return false;\n}\n"
if args.check:
 assert j.read_text()==js and mask.read_text()==maskCode and Image.open(a).tobytes()==atlas.tobytes()
else:
 j.write_text(js);mask.write_text(maskCode);atlas.save(a,optimize=True)
print(json.dumps({'pieces':list(map(len,record)),'material':stats,'coverage':[s['navPixels'] for s in source]},ensure_ascii=False))
