#!/usr/bin/env python3
"""Recompose only the two raised R277 dorms' outdoor ground and register rooted grass on it."""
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
