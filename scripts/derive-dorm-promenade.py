#!/usr/bin/env python3
"""Rebuild the angled-only R277 dorm promenade from a canonical Campus.tmx and its tiles."""
import argparse, hashlib, json, math, random
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

root=Path(__file__).resolve().parents[1]
art=root/'public/ember-campus/tiled-r277'
p=argparse.ArgumentParser();p.add_argument('tmx',type=Path);p.add_argument('--check',action='store_true');args=p.parse_args()
manifest=json.loads((art/'r277-world.json').read_text());tmx=args.tmx
assert hashlib.sha256(tmx.read_bytes()).hexdigest()==manifest['sourceTmxSha256']
m=ET.parse(tmx).getroot();objs={o['id']:o for o in manifest['authoredObjects']}
ground=Image.open(art/manifest['art']['ground']).convert('RGB')
north=Image.open(art/manifest['art']['northReference']).convert('RGB')
assert hashlib.sha256(north.tobytes()).hexdigest()==manifest['northReferenceRgbSha256']
def chip(oid):
    o=objs[oid]; xml=m.find('.//object[@id="%s"]'%oid)
    assert int(xml.get('gid'))==o['asset']['gid']
    atlas=tmx.parent/Path(o['asset']['sourceTsx']).parent/Path(o['asset']['file']).name
    l,t,w,h=o['asset']['crop']
    return Image.open(atlas).convert('RGBA').crop((l,t,l+w,t+h)),o['pixelRect'][:2]

# One native texel per world pixel. South is the horizontal shelf, east is
# turned on the sheet only; its geometry, shadows and lettering stay world-fixed.
boxes=[[1592,3749,2593,3799],[2528,3040,2593,3749]]
protect=[]
for oid in [725,726,727,733,734,735,736,737,738]:
    im,(x,y)=chip(oid);a,b,c,d=im.getchannel('A').getbbox();protect.append([oid,x+a-1,y+b-1,x+c+1,y+d+1])
sheet=Image.new('RGBA',(1024,128));rows=[];statistics={};sha=lambda b: hashlib.sha256(b).hexdigest()
rng=random.Random(207199251)
def addtype(key):statistics[key]=statistics.get(key,0)+1
def mask(oid,box):
    im,(x,y)=chip(oid);out=Image.new('L',(box[2]-box[0],box[3]-box[1]));out.paste(im.getchannel('A'),(x-box[0],y-box[1]));return np.asarray(out)
# Actual mortar colours remain around the cast plates; preserve full underlying
# native paint inside the thin numbers, arrows and the outside edge of each casting.
for reg,box in enumerate(boxes):
    x0,y0,x1,y1=box;w,h=x1-x0,y1-y0
    src=np.asarray(ground.crop(box)).astype(np.int16)
    x,y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1))
    a199=mask(1143,box); a207=mask(1176,box);a251=mask(1355,box);terra=mask(1356,box)
    eligible=(a199>12)|(a251>12)|((a207>12)&(x>=2549))
    slate=(src[...,2]>=src[...,1]-11)&(src[...,1]<=src[...,0]+15)
    if reg==0:
        # R18 thresholds front onto the solid blue-grey recesses in R199.
        # The two small doorstep noses are on the underlying layer-1 paving.
        door=((x>=1759)&(x<1824))|((x>=2271)&(x<2336))
        landing=door&(y>=3750)&(y<3777)&(src[...,2]>src[...,0]+2)
        bend=((x>=2510)&(x<2592)&(y>=3760)&(y<3798))
        eligible|=landing|(slate&bend)
        # Stone edging at the actual south break; never spill into turf/outfall.
        eligible|=(slate&(y>=3791)&(y<=3798)&(x>=1598)&(x<2584))
    keep=np.zeros_like(eligible)
    for _,l,t,r,b in protect:
        keep|=(x>=l)&(x<r)&(y>=t)&(y<b)
    eligible&=~keep
    if reg==0:
        # Preserve the artist's R199 short pale paint flecks on the threshold
        # street. The long divisions in the same layer are stone joints.
        decoration=(mask(1145,box)>15)&(src[...,0]-src[...,2]>22)&(src[...,0]-src[...,1]>8)
    else:decoration=np.zeros_like(eligible)
    # Old lime-and-earth bed between flags; its warm outer rim abrades to grit.
    noise=np.random.default_rng(207+reg*44).integers(-7,8,(h,w))
    bed=np.stack([noise+83,noise+80,noise+68],axis=-1)
    if reg:bed+=np.array([-9,-5,0])
    image=Image.fromarray(bed.clip(0,255).astype('uint8'),'RGB')
    draw=ImageDraw.Draw(image);occupation=Image.new('L',(w,h));mark=ImageDraw.Draw(occupation);flags=[]
    nativeTread=Image.new('L',(w,h));markTread=ImageDraw.Draw(nativeTread)
    # Pigments: R199's buff-and-smoke apron, R207 old granular trim,
    # R251 grey-green stone and its three warmer ceramic crossing patches.
    palette={'cream':(157,146,119),'ash':(137,138,121),'umber':(142,117,96),
             'blue':(103,117,118),'slate':(95,108,113),'edge':(113,117,101),
             'rust':(147,117,91),'coal':(94,96,86),'tread':(103,120,129)}
    def point(xx,yy):return xx-x0,yy-y0
    def minor(pig):return tuple(max(0,min(255,round(z))) for z in pig)
    def stone(l,t,r,b,role,depth=0):
        # high enough above the unraised-architecture pass, low enough to walk.
        if r-l<1.8 or b-t<1.8:return
        iu,iv=point(math.floor(l),math.floor(t));ju,jv=point(math.ceil(r),math.ceil(b))
        if iu<0 or iv<0 or ju>w or jv>h:return
        covered=eligible[iv:jv,iu:ju]
        if covered.mean()<.19:return
        # Leave stone geometry out of each plate/number as well as its mattes.
        for _,pl,pt,pr,pb in protect:
            if l<pr and r>pl and t<pb and b>pt:return
        cx=(l+r)/2;cy=(t+b)/2
        # Distinct repair jobs, rather than a single ruler-straight band.
        # Earth-packed missing edge fragments stop within the original paved footprint.
        curb=reg==0 and t>=3791
        if curb:
            ragged=any(a<cx<b for a,b in [(1609,1625),(1717,1749),(1836,1852),(1924,1948),(2017,2040),(2138,2161),(2262,2290),(2336,2366),(2420,2440),(2505,2529)])
            if ragged:b-=1.4+(int(cx)%3)*.48
        if role=='freestone':
            # Original hardscape determines which junctions take salvaged clay.
            natural=terra[iv:jv,iu:ju].mean()
            if natural>18:role='rust'
            elif reg==0:
                band=math.sin((cx-1590)*.026+(cy-3750)*.095)+.56*math.cos(cx*.012-cy*.073)
                if cy>3783 and band>.30:role='ash'
                elif cy<3771 and band<.29:role='umber'
                else:role='cream'
                # Old, differently repaired traffic aprons in front of the
                # two named doors. Offset joints wander around failed stones.
                if 1718<cx<1758+(cy-3770)*.64 and cy>3764:role='ash'
                if 2193+(cy-3765)*.67<cx<2266 and 3764<cy<3785:role='ash'
                if 2329<cx<2377+(cy-3765)*.51 and 3770<cy<3785:role='umber'
            else:
                if cy<3402:
                    role='ash' if math.sin(cy*.039+cx*.07)>.15 else 'edge'
                else:role='slate' if (cx<2565 or math.sin(cy*.043)>.51) else 'blue'
        # Larger runs of related stones (rather than independent checkerboard).
        base=np.array(palette[role]); fine=rng.uniform(-12,12); macro=5.8*math.sin(cx*.030+cy*.022)+2.8*math.cos(cy*.112)
        pigment=base+fine+macro
        i=len(flags); corner=rng.randrange(4);nick=rng.choices([0,1,2],[.35,.53,.12])[0]
        # Irregular, shallow mitred arris with one explicitly chipped corner.
        cut=([.37,.66,1.42][nick]); q=[(l+.32,t),(l,t+.32),(l,b-.32),(l+.32,b),(r-.32,b),(r,b-.32),(r,t+.32),(r-.32,t)]
        if corner==0:q[0]=(l+cut,t);q[1]=(l,t+cut*.76)
        if corner==1:q[2]=(l,b-cut*.76);q[3]=(l+cut,b)
        if corner==2:q[4]=(r-cut,b);q[5]=(r,b-cut*.76)
        if corner==3:q[6]=(r,t+cut*.76);q[7]=(r-cut,t)
        qp=[point(xx,yy) for xx,yy in q]
        draw.polygon(qp,fill=minor(pigment));mark.polygon(qp,fill=255)
        # Mineral run and tiny aggregate stay at native texel scale. The
        # contour's illumination comes from 3D bevel normals, not baked sun.
        for _ in range(max(2,int((r-l)*(b-t)*.22))):
            u=rng.uniform(l+.53,r-.55);v=rng.uniform(t+.53,b-.58)
            zi=math.sin(u*1.8+v*.38+cx)+rng.uniform(-1,1)
            if zi>1.02:draw.point(point(u,v),fill=minor(pigment+12))
            if zi<-.85:draw.point(point(u,v),fill=minor(pigment-10))
        if role not in ('rust','tread') and (b-t)*(r-l)>49 and rng.random()<.19:
            off=rng.uniform(.26,.66)*(b-t); gx=.3*(r-l); uu=l+.19*(r-l); vv=t+off
            draw.line([point(uu,vv),point(uu+gx*.55,vv+.8),point(uu+gx,vv+.4)],fill=minor(pigment-15))
        # The long worn face is translucent limestone above a dark recessed
        # joint. At native scale give the joint one full, legible texel
        # and break its edge highlight into polished fragments.
        if reg==0:
            p1=point(l+1,b-.74);p2=point(r-1.3,b-.74)
            p3=point(l+.32,t+1);p4=point(l+.32,b-.9)
        else:
            p1=point(l+.32,t+.8);p2=point(l+.32,b-.8)
            p3=point(l+.8,b-.8);p4=point(r-1,b-.8)
        joint=minor(pigment-(48 if role in ('tread','edge','slate','blue') else 40))
        draw.line([p1,p2],fill=joint,width=1)
        draw.line([p3,p4],fill=minor(pigment-36),width=1)
        if r-l>4:
            draw.line([point(l+1,t+1),point(l+max(1.4,(r-l)*.61),t+1)],fill=minor(pigment+15),width=1)
        if rng.random()<(.37 if curb else .09):
            # A fissure runs in from an outside edge and stops in the
            # stone. These knots never span an entire row or line a route.
            xx=l+(r-l)*rng.uniform(.24,.72);gg=rng.uniform(.28,.67)*(b-t)
            draw.line([point(xx,b-.65),point(xx-.72,b-gg*.56),point(xx+.63,b-gg)],fill=minor(pigment-45))
        if role=='tread':
            markTread.polygon(qp,fill=255)
            height=depth; tilt=rng.randrange(8)
        elif role=='edge' and (reg==0 and cy>3790 or reg==1 and cx>2585):
            height=rng.randrange(63,117);tilt=rng.randrange(8)
        else:
            height=rng.randrange(42,79);tilt=rng.randrange(8)
        # Integers in half-pixels keep seams reproducible on both renderers.
        flags.append([int(round((l-x0)*2)),int(round((t-y0)*2)),int(round((r-l)*2)),int(round((b-t)*2)),
                      height,corner+4*nick,tilt]);addtype(role)
    def row(left,right,top,bottom,role,lo,hi,vertical=False,depth=0):
        # Variable broken bond, no repeated tile atlas or periodic module.
        cursor=left
        while cursor<right-2:
            big=rng.randrange(lo,hi+1);nxt=min(right,cursor+big)
            if right-nxt<lo*.45:nxt=right
            gap=rng.choice([.5,.5,.5,1.]);a=cursor+gap*.5;e=nxt-gap*.5
            if vertical:stone(top+.25,a,bottom-.3,e,role,depth)
            else:stone(a,top+.25,e,bottom-.3,role,depth)
            cursor=nxt
    if reg==0:
        # Two thresholds have three broad, settling blue-grey treads, which
        # interrupt the brick border instead of being painted over by it.
        for l,r in [(1596,1759),(1824,2271),(2336,2529)]:
            for t,b in [(3750,3754),(3754,3759),(3759,3764),(3764,3769),(3769,3776)]:
                row(l,r,t,b,'freestone' if b>3768 else 'umber',6,14)
        for l,r in [(1759,1824),(2271,2336)]:
            for course,(t,b,yh) in enumerate([(3750,3762,115),(3762,3770,83),(3770,3776,55)]):
                xs=[l]+[i for i in range(l+1,r) if i%10==6 and i-l>=3 and r-i>=3]+[r]
                # One intact two-flag lintel seat, the other treads retain
                # the original ten-pixel transverse printed joints.
                if course==1 and l>2200:xs.pop(3)
                for xa,xb in zip(xs,xs[1:]):stone(xa+.48,t+.38,xb-.48,b-.45,'tread',yh)
        for t,b in [(3776,3783),(3783,3791),(3791,3799)]:
            row(1596,2592,t,b,'freestone' if b<=3791 else 'edge',9 if b<=3791 else 7,21 if b<=3791 else 14)
        for t,b in [(3749,3758),(3758,3767),(3767,3776)]:row(2529,2592,t,b,'blue',9,19)
    else:
        # Lengthwise curb: sections go flush at crossings, individual verge
        # stones settle into lime-and-gravel bedding up to the true route edge.
        for l,r in [(2529,2536),(2536,2545),(2545,2554),(2554,2563),(2563,2572),(2572,2581),(2581,2587),(2587,2592)]:
            role='edge' if l>=2587 else 'freestone'
            ys=[3040,3198,3240,3254,3401,3424,3438,3534,3576,3600,3612,3626,3642,3661,3749]
            for ya,yb in zip(ys,ys[1:]):row(ya,yb,l,r,role,8 if role=='edge' else 9,20,vertical=True)
    # Paint native chip ligatures back across individual faces. Their albedo
    # remains in the original location, no writing is generated or rotated.
    reachable=np.asarray(occupation.filter(ImageFilter.MaxFilter(3)))>0
    outer=(reg==0)&(y>=3791)&(y<3799)&slate&(x>=1598)&(x<2584)
    eligible&=reachable|outer
    result=np.asarray(image).astype(float)
    # The accepted ground has irreplaceable local granular colour and
    # painted fissures. Reinstate them at their actual native coordinates,
    # including every original stair nose, instead of flattening them.
    detail=src-np.asarray(ground.crop(box).filter(ImageFilter.GaussianBlur(1.40))).astype(float)
    sourceMix=np.where(np.asarray(nativeTread)>0,.82,.27)[...,None]
    result=result*(1-sourceMix)+src*sourceMix+np.clip(detail,-29,24)*.77
    # At failed edge stones, gravel and dark soil replace just the last
    # few original hardscape pixels. The existing turf begins at y3799.
    outside=outer&(np.asarray(occupation)==0)
    if reg==0:
        grit=np.stack([noise+102,noise+96,noise+78],axis=-1)
        result[outside]=grit[outside]
    result=np.clip(np.rint(result),0,255).astype('uint8')
    result[decoration]=src[decoration].astype('uint8')
    # A peppery bedding shows in actual open joints, using familiar local stone grit.
    pixels=np.zeros((h,w,4),dtype='uint8');pixels[:,:,:3]=result;pixels[:,:,3]=np.where(eligible,255,0)
    sub=Image.fromarray(pixels,'RGBA')
    if reg==0:sheet.paste(sub,(1,1))
    else:sheet.paste(sub.transpose(Image.Transpose.ROTATE_90),(1,56))
    rows.append(flags)
stats=dict(materials=statistics,flags=[len(f) for f in rows],visibleTexels=int((np.asarray(sheet)[:,:,3]>0).sum()))
# Compact shelf-coordinate positions: each seven-byte-ish record reconstructs
# one distinct stone, its chip, height, lean and continuous native material UV.
s='// Native R277 shelf coordinates in half-pixels; generated by scripts/derive-dorm-promenade.py.\nexport const PROMENADE_RECORDS='+json.dumps(rows,separators=(',',':'))+';\n'
s+='export const PROMENADE_REGISTRATION='+json.dumps(dict(bounds=boxes,protected=protect,stats=stats,
    sourceTmx=manifest['sourceTmxSha256'],nativeRgb=manifest['northReferenceRgbSha256']),separators=(',',':'))+';\n'
meta=root/'src/ember/tiled-dorm-promenade-registration.js';out=art/'art/look/r277-dorm-promenade.png'
if args.check:
    assert meta.read_text()==s and Image.open(out).convert('RGBA').tobytes()==sheet.tobytes()
else:
    meta.write_text(s);sheet.save(out,optimize=True)
print(json.dumps(stats),sha(sheet.tobytes()))
