#!/usr/bin/env python3
"""Recompose native exterior ground for six raised R277 dorms and register their verges."""
import argparse, base64, hashlib, json, random, zlib
from collections import deque
from functools import lru_cache
from pathlib import Path
from xml.etree import ElementTree as ET
import numpy as np
from PIL import Image

p = argparse.ArgumentParser()
p.add_argument('tmx', type=Path)
p.add_argument('--check', action='store_true')
opt = p.parse_args()
repo = Path(__file__).resolve().parents[1]
art = repo / 'public/ember-campus/tiled-r277'
worldfile = art / 'r277-world.json'
source = opt.tmx
world = json.loads(worldfile.read_text())
sha = lambda b: hashlib.sha256(b).hexdigest()
assert sha(source.read_bytes()) == world['sourceTmxSha256']
m = ET.parse(source).getroot()
buildings = json.loads((art / 'buildings.json').read_text())['buildings']
groundfile = art / world['art']['ground']
ground = Image.open(groundfile).convert('RGB')
imgs = {}
sets = [(int(s.get('firstgid')), source.parent / s.get('source')) for s in m.findall('tileset')]

@lru_cache(None)
def tile(gid):
    fg, file = next(d for d in reversed(sets) if gid >= d[0])
    meta = ET.parse(file).getroot()
    if file not in imgs:
        imgs[file] = Image.open(file.parent / meta.find('image').get('source')).convert('RGBA')
    cs, w, h = [int(meta.get(x)) for x in ('columns', 'tilewidth', 'tileheight')]
    i = gid - fg
    x, y = (i % cs) * w, (i // cs) * h
    return imgs[file].crop((x,y,x+w,y+h))

@lru_cache(None)
def layer(id):
    d = m.find(f'./layer[@id="{id}"]/data')
    return np.frombuffer(zlib.decompress(base64.b64decode(d.text)), '<u4').reshape(120,88)

def plane(id, box):
    l,t,r,b = box
    img = Image.new('RGBA', (r-l,b-t))
    for y in range(t//32,(b+31)//32):
        for x in range(l//32,(r+31)//32):
            g = int(layer(id)[y,x])
            if g:
                img.alpha_composite(tile(g), (x*32-l,y*32-t))
    return img

# These are ground painters, in map stacking order. The 04/06 metal, window and sign
# painters belong to the raised shells. Bounds alone would swallow two adjacent freestanding fixtures.
ground_groups = {451,452,453,454,419,420,421,422,632,633,634,635}
def recompose(box):
    l,t,r,b = box
    img = plane(1,box)
    img.alpha_composite(plane(8,box))
    objects = []
    for group in m.findall('objectgroup'):
        if int(group.get('id')) not in ground_groups: continue
        items = group.findall('object')
        if group.get('draworder','topdown') == 'topdown':
            items = sorted(items, key=lambda o:float(o.get('y')))
        for obj in items:
            if not obj.get('gid') or obj.get('visible') == '0': continue
            x,y,w,h = [round(float(obj.get(k))) for k in ('x','y','width','height')]
            if x>=r or y<=t or x+w<=l or y-h>=b: continue
            chip = tile(int(obj.get('gid')))
            if chip.size != (w,h): chip = chip.resize((w,h),Image.Resampling.NEAREST)
            img.alpha_composite(chip, (x-l,y-h-t))
            objects.append(int(obj.get('id')))
    return img.convert('RGB'),objects

def component(ink,x,y):
    # The 04/06 pitched building islands are separate from small trees, props, stair landings
    # of the opposite dorm, and the projecting eaves on the other side of the street.
    out = np.zeros_like(ink,dtype=bool)
    q = deque([(x,y)])
    out[y,x] = True
    while q:
        x,y = q.popleft()
        for u,v in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            if 0<=u<ink.shape[1] and 0<=v<ink.shape[0] and ink[v,u] and not out[v,u]:
                out[v,u] = True
                q.append((u,v))
    return out

registrations = []
clumps = []
for n, rear, oid in ((4,3291,360),(6,3471,362)):
    footprint = next(b['footprintPx'] for b in buildings if b['tmxObjectId']==oid)
    w,north,e,south = footprint
    assert north == rear
    box = (2080,rear-78,2541,south+16)
    l,t,r,b = box
    # The seeds are the two addresses in the solid rear eave of native architecture layer 2.
    native_shell = np.asarray(plane(2,box))[:,:,3] == 255
    mask = component(native_shell,2390-l,rear-64-t)
    complete = int(mask.sum())
    assert complete == (64485 if n==4 else 64466)
    yy,xx = np.indices(mask.shape)
    xx,yy=xx+l,yy+t
    # Recut outdoors only; each sill, threshold, front stoop and the interior footprint keep their art.
    outdoors = mask & (yy+.5<south) & ((yy+.5<north)|(xx+.5<w)|(xx+.5>=e))
    source_ground, objects = recompose(box)
    native = np.array(source_ground)
    current = np.array(ground.crop(box))
    changed = np.any(native != current,axis=2) & outdoors
    print(n,'native island',complete,'outdoor texels',int(outdoors.sum()),'replaced',int(changed.sum()))
    if opt.check:
        assert not changed.any(), n
    else:
        current[outdoors] = native[outdoors]
        ground.paste(Image.fromarray(current), (l,t))
    registrations.append({'building':f'dorm-{n:02d}','object':oid,'seed':[2390,rear-64],
        'nativeIsland':complete,'outdoors':int(outdoors.sum()),'outdoorMaskSha':sha(np.packbits(outdoors,bitorder='little').tobytes()),
        'restoredRgbSha':sha(native[outdoors].tobytes()),'groundObjects':objects})
    # Tight ribs of shade grass nest in loose drifts behind each crosscourt. Pick clumps only on original
    # green turf, clear of authored concrete, separate hard objects and the wall. Do not plant across the aisle.
    # Planting density is deliberately irregular; mown openings separate the drifts.
    rng = random.Random(36091+n)
    walkband = 3247 if n == 4 else 3431
    red, green, blue = native.astype('int16').transpose(2,0,1)
    turf = (green>red+9) & (green>blue+10)
    candidates=[]
    for _ in range(19):
        xc=rng.uniform(2124,2506); zc=rng.uniform(walkband+14,rear-4)
        # One or two metre patches follow the soft rear edge of the footway.
        for _ in range(rng.randrange(5,15)):
            x=round(xc+rng.gauss(0,6.4)); z=round(zc+rng.gauss(0,2.35))
            u,v=x-l,z-t
            if not (6<u<r-l-7 and 6<v<b-t-7 and z<rear-3):continue
            if not turf[v-3:v+4,u-3:u+4].all() or not outdoors[v,u]:continue
            if any((x-X)**2+(z-Z)**2<5.4 for X,Z,*_ in candidates):continue
            c=native[v-2:v+3,u-2:u+3].mean(axis=(0,1))
            candidates.append([x,z,rng.randrange(256),rng.randint(17,33),*[int(round(v)) for v in c]])
    assert len(candidates)>45
    clumps.append(candidates)
payload = '// Source-registered 04/06 exterior shoulders. Rebuild with scripts/derive-dorm-grass-shoulders.py.\n'
payload+= 'export const SHOULDER_PLATES='+json.dumps(registrations,separators=(',',':'))+';\n'
payload+= 'export const GRASS_CLUMPS='+json.dumps(clumps,separators=(',',':'))+';\n'
f=repo/'src/ember/tiled-dorm-grass-registration.js'
# The other four dorms have different neighbours, roof skins, steps and standalone furniture.
# Audit every visible object's actual paint, not its often campus-spanning transparent page.
def clipped_object(obj, box):
    left,top,right,bottom=box
    x,y,w,h=[round(float(obj.get(k))) for k in ('x','y','width','height')]
    if x>=right or y<=top or x+w<=left or y-h>=bottom:return None
    im=tile(int(obj.get('gid')))
    if im.size!=(w,h): im=im.resize((w,h),Image.Resampling.NEAREST)
    paste=Image.new('RGBA',(right-left,bottom-top))
    paste.alpha_composite(im,(x-left,y-h-top))
    return paste

# Independently surfaced roofs, downpipe and equipment already belong to the raised models.
# Of the touching non-roof paint only two objects in the 05 area ink the actual ground.
roof_ink={
 1:{1170:26248,1172:258,1173:2530,384:964,385:1346},
 2:{1170:26910,1172:246,1173:1808,386:1060,387:1310,1008:292,1009:312},
 3:{1171:23618,1172:246,1173:2907,388:1044,389:1046},
 5:{1138:25745,1140:240,560:900,563:2523,958:244,959:15}}
ground_ink={1:{},2:{},3:{},5:{1175:14,1142:3}}
verges=[]; curb_rows=[]; meadow_rows=[]
for dorm,oid in [(1,357),(2,358),(3,359),(5,361)]:
    w,north,e,south=next(b['footprintPx'] for b in buildings if b['tmxObjectId']==oid)
    box=(round(w)-48,north-90,round(e)+48,south+20);l,t,r,b=box
    sx,sy=(2390 if dorm==2 else 1885),north-64
    shell=component(np.asarray(plane(2,box))[:,:,3]==255,sx-l,sy-t)
    yy,xx=np.indices(shell.shape);xx=xx+l+.5;yy=yy+t+.5
    outdoors=shell&(yy<south)&((yy<north)|(xx<w)|(xx>=e))
    assert int(shell.sum())==({3:64168}.get(dorm,64485)) and int(outdoors.sum())==28280
    sub=plane(1,box);sub.alpha_composite(plane(8,box))
    hit={}
    for group in m.findall('objectgroup'):
        if group.get('visible')=='0':continue
        objs=group.findall('object')
        if group.get('draworder','topdown')=='topdown':objs=sorted(objs,key=lambda o:float(o.get('y')))
        for obj in objs:
            if not obj.get('gid') or obj.get('visible')=='0':continue
            overlay=clipped_object(obj,box)
            if overlay is None:continue
            k=int(obj.get('id'));pa=np.asarray(overlay)[:,:,3]>0
            ct=int(np.count_nonzero(pa&outdoors))
            if ct:
                hit[k]=ct
                if k in ground_ink[dorm]:sub.alpha_composite(overlay)
    assert hit==roof_ink[dorm]|ground_ink[dorm],(dorm,hit)
    native=np.array(sub.convert('RGB'));current=np.array(ground.crop(box))
    delta=outdoors&np.any(current!=native,axis=2)
    print(f'{dorm:02d} native island {shell.sum()}   outdoor {outdoors.sum()}   replaced {delta.sum()}')
    if opt.check:assert not delta.any(),dorm
    else:
        current[outdoors]=native[outdoors]
        ground.paste(Image.fromarray(current),(l,t))
    verges.append({'dorm':dorm,'object':oid,'seed':[sx,sy],'island':int(shell.sum()),'exterior':int(outdoors.sum()),
                   'maskSha':sha(np.packbits(outdoors,bitorder='little').tobytes()),'rgbSha':sha(native[outdoors].tobytes()),
                   'groundInk':ground_ink[dorm]})
    # The band is a real strip of small pale paving stones in native terrain, all cast
    # against the same row of lawn. Read the vertical mortar addresses from layer 1,
    # and retire individual kerbstones where their noses abut a bench, grate or hard apron.
    z_south=north-(25 if dorm==5 else 29); iy=z_south-t
    src=native.astype('int16');red,green,blue=src.transpose(2,0,1)
    turf=(green>red+9)&(green>blue+10)
    neutral=(red>94)&(abs(red-green)<10)&(abs(red-blue)<15)
    joints=np.flatnonzero(np.all(src[iy-2]==[108,111,108],axis=1))
    kerbs=[];rng=random.Random(88517+dorm)
    for a,c in zip(joints,joints[1:]):
        if c-a!=10 or not (w-8<=a+l<c+l<=e+7):continue
        # Source light/dark break four pixels behind the grassward face, plus an old bevel
        # on the last row. Both sides must stay within the Tiled pavement and native silhouette.
        s=iy-4
        if not outdoors[s:iy+1,a+1:c].all() or not neutral[s:iy+1,a+1:c].all():continue
        if not turf[iy+1:iy+3,a+1:c].all():continue
        ramp=(src[s+1,a+2:c,0]-src[s,a+2:c,0]).mean()
        if ramp<5:continue
        level=rng.randrange(48,105);fall=rng.randrange(0,22); nick=rng.randrange(5)
        kerbs.append([int(l+a),z_south,level,fall,nick])
    assert len(kerbs)>=20,(dorm,len(kerbs));curb_rows.append(kerbs)
    # Low plantains at the two north rows; narrow brown-tipped fescue at the western benches.
    # The source's flat metal grate, ochre seat boards, bare door steps and stone joints are
    # all kept clear. Nearest native turf determines the local albedo, not a campus-wide swatch.
    roots=[]
    for _ in range(14):
        bx=rng.uniform(w+10,e-10);bz=rng.uniform(z_south+6,north-6)
        for j in range(rng.randrange(4,12)):
            x=round(bx+rng.gauss(0,7));z=round(bz+rng.gauss(0,2.8));u,v=x-l,z-t
            if not(w+4<x<e-5 and z_south+3<z<north-3):continue
            if not outdoors[v,u] or not turf[v-3:v+4,u-3:u+4].all():continue
            if any((x-X)**2+(z-Z)**2<8 for X,Z,*_ in roots):continue
            swatch=src[v-2:v+3,u-2:u+3].mean(axis=(0,1))
            roots.append([x,z,rng.randrange(256),rng.randint(11,21) if dorm<3 else rng.randint(18,35),*[int(round(i)) for i in swatch]])
    assert len(roots)>=21,(dorm,len(roots));meadow_rows.append(roots)
fh=repo/'src/ember/tiled-dorm-verge-registration.js'
reg='// Native exterior masks, mortar edges and rooted turf. See scripts/derive-dorm-grass-shoulders.py.\n'
for key,item in [('DORM_VERGE_SOURCES',verges),('DORM_CURBS',curb_rows),('DORM_VERGE_ROOTS',meadow_rows)]:
    reg+='export const '+key+'='+json.dumps(item,separators=(',',':'))+';\n'
if opt.check:assert fh.read_text()==reg
else:fh.write_text(reg)
print('four native curb rows',list(map(len,curb_rows)),'four planted banks',list(map(len,meadow_rows)))

# These local roughness maps still sample their original albedo. Check the actual
# decoded donor regions before stamping the updated full-campus albedo fingerprint.
look_file=art/world['art']['look']
look=json.loads(look_file.read_text())
donors={'cafeteria-ground':'55a7cdab6a71d26c8a0b4b5c33669e15e9f8781caadb59fd7300ba46bb6abe8c',
        'east-exhibition-ground':'9c468c2e74a2d37539c1219bf9f6a9edb2b2521000f9903ab51fbdb84fc585ad'}
for patch in look['patches']:
    assert sha(ground.crop(patch['boundsPx']).tobytes())==donors[patch['id']],patch['id']
if opt.check:
    assert f.read_text()==payload
    assert sha(groundfile.read_bytes())==world['renderContract']['runtimeArt']['ground-oblique.png']==look['source']['albedoSha256']
    assert sha(look_file.read_bytes())==world['renderContract']['depthDetailManifestSha256']
else:
    ground.save(groundfile,optimize=True)
    f.write_text(payload)
    new_albedo=sha(groundfile.read_bytes())
    look_file.write_text(look_file.read_text().replace(look['source']['albedoSha256'],new_albedo))
    old=world['renderContract']
    text=worldfile.read_text().replace(old['runtimeArt']['ground-oblique.png'],new_albedo)
    worldfile.write_text(text.replace(old['depthDetailManifestSha256'],sha(look_file.read_bytes())))
print('rooted grass drifts',list(map(len,clumps)),'oblique',sha(groundfile.read_bytes()))
