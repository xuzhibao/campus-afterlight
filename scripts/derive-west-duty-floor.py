"""Compile the original Tiled duty apron beneath the five lifted finish cuts."""
from pathlib import Path
import struct,zlib,base64,xml.etree.ElementTree as ET
from PIL import Image
import argparse,hashlib,json
args=argparse.ArgumentParser()
args.add_argument('tmx',type=Path);args.add_argument('--check',action='store_true')
opts=args.parse_args();d=opts.tmx.parent;root=ET.parse(opts.tmx).getroot()
game=Path(__file__).resolve().parents[1]/'public/ember-campus/tiled-r277'
assert hashlib.sha256(opts.tmx.read_bytes()).hexdigest()==json.loads((game/'r277-world.json').read_text())['sourceTmxSha256']
gids=struct.unpack('<10560I',zlib.decompress(base64.b64decode(root.find('layer/data').text)))
im=Image.open(game/'art/ground-oblique.png').convert('RGB')
sheets=[Image.open(d/('tiles/terrain_%02d.png'%(i+1))).convert('RGB') for i in range(3)]
def get(x,y):
 g=gids[y//32*88+x//32]-1;l,t=(g%64)*32+x%32,((g//64)%64)*32+y%32
 return sheets[g//4096].getpixel((l,t))
sets=[(int(t.get('firstgid')),t.get('source')) for t in root.findall('tileset')]
from functools import lru_cache
@lru_cache(None)
def source(gid):
 fg,fil=next(s for s in reversed(sets) if s[0]<=gid)
 ts=d/fil;e=ET.parse(ts).getroot();W,H,C=(int(e.get(k)) for k in ('tilewidth','tileheight','columns'));u=(gid-fg)%C*W;v=(gid-fg)//C*H
 return Image.open(ts.parent/e.find('image').get('source')).convert('RGBA').crop((u,v,u+W,v+H))
def getrect(obj):
 gid=int(obj.get('gid'));p=source(gid);return (int(obj.get('x')),int(obj.get('y'))-p.height,p)
marked=set()
for layer in root.findall('objectgroup'):
 for o in layer.findall('object'):
  oid=int(o.get('id'))
  if oid in (804,805,806,1000,1001):
   x,z,p=getrect(o);off=p.getbbox();pts={(x+u,z+v) for u in range(p.width) for v in range(p.height) if p.getpixel((u,v))[3]>0}
   marked.update(pts)
   print(oid,x,z,'pixels',len(pts),'box',tuple([off[0]+x,off[1]+z,off[2]+x,off[3]+z]))
els=[]
for layer in root.findall('objectgroup'):
 for obj in layer.findall('object'):
  if int(obj.get('id')) in [*range(1246,1254),*range(1150,1154),1001,804,805,806,1000]:
   x,z,p=getrect(obj);els.append((int(obj.get('id')),x,z,p))
def blend(c,new):
 a=new[3]; return tuple((f*a+s*(255-a)+127)//255 for f,s in zip(new[:3],c))
def at(x,z,show):
 c=get(x,z)
 for oid,ox,oz,p in els:
  if not show and oid in [804,805,806,1000,1001]:continue
  if 0<=x-ox<p.width and 0<=z-oz<p.height:c=blend(c,p.getpixel((x-ox,z-oz)))
 return c

# Original opaque roof finishes belong on the rebuilt meshes. Emit a sparse
# R277 underlay from the actual tile, apron and wear records only.
assert len(marked)==1278
assert all(at(x,z,True)==im.getpixel((x,z)) for x,z in marked)
def chunk(name,data):
 return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data))
rows=[]
for z in range(2798,2890):
 rows.append(bytes([0])+b''.join(bytes((*at(x,z,False),255)) if (x,z) in marked else bytes(4) for x in range(233,345)))
out=bytes.fromhex('89504e470d0a1a0a')+chunk(b'IHDR',struct.pack('>IIBBBBB',112,92,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows),9))+chunk(b'IEND',b'')
target=game/'art/look/west-duty-floor.png'
if opts.check:assert out==target.read_bytes()
else:target.write_bytes(out)
