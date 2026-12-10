"""Paint the 05:00 south verge material atlas. All colours and marks are original."""
from pathlib import Path
import sys
from random import Random
from PIL import Image,ImageDraw
from math import sin,floor
out=Path(__file__).resolve().parents[1]/'public/ember-campus/tiled-r277/art/look/south-verge.png'
# Three or four pigments per ground, a few isolated chips in reclaimed materials.
inks=[
 ('silt',[(44,53,46),(57,63,48),(74,75,55),(89,86,64)]),
 ('clay',[(55,58,46),(75,71,49),(89,81,54),(102,91,65)]),
 ('moss',[(49,64,52),(64,77,56),(79,88,60),(89,98,69)]),
 ('sage',[(56,68,56),(74,84,63),(86,94,68),(99,104,75)]),
 ('grass',[(58,69,49),(77,86,57),(92,96,62),(107,109,72)]),
 ('earth',[(61,61,48),(81,74,54),(97,83,58),(107,91,62)]),
 ('slate',[(66,73,68),(84,87,77),(96,98,84),(109,110,91)]),
 ('haze',[(60,70,66),(64,75,69),(70,80,73),(74,83,75)]),
 ('oldbrick',[(65,57,46),(106,79,58),(126,90,64),(141,104,76)]),
 ('coping',[(73,78,72),(105,105,90),(122,119,98),(135,131,110)]),
 ('stone',[(66,74,69),(86,91,79),(104,106,89),(116,118,98)]),
 ('bark',[(47,52,45),(66,68,52),(79,80,61),(92,88,67)]),
 ('leaf',[(44,60,51),(57,70,55),(69,81,58),(78,89,62)]),
 ('sunleaf',[(53,66,52),(65,78,57),(77,88,63),(88,98,68)]),
 ('distant',[(52,65,58),(61,72,63),(67,78,67),(74,83,71)]),
 ('rush',[(69,73,52),(88,89,60),(106,101,66),(122,114,78)]),
 ('glass',[(55,67,67),(75,86,82),(82,97,91),(94,105,97)]),
 ('iron',[(55,61,58),(74,76,67),(88,84,68),(101,91,70)]),
 ('timber',[(59,57,46),(78,70,51),(96,83,60),(108,92,66)]),
 ('furrow',[(57,63,49),(74,75,55),(89,85,58),(96,90,65)]),
 ('farrock',[(58,65,61),(65,73,67),(72,78,70),(78,82,73)]),
]
T=64; sheet=Image.new('RGB',(8*T,3*T),(66,75,69))
for i,(name,pal) in enumerate(inks):
 r=Random(947+i*607); im=Image.new('RGB',(T,T),pal[1]); d=ImageDraw.Draw(im)
 for n in range(250):
  x,y=r.randrange(-5,64),r.randrange(-5,64); w,h=r.randrange(1,8),r.randrange(1,5); c=pal[r.choices(range(4),weights=(2,11,7,2))[0]]
  d.rectangle((x,y,x+w,y+h),fill=c)
 for n in range(370):
  x,y=r.randrange(64),r.randrange(64); d.line((x,y,x+r.randrange(1,4),y),fill=pal[r.choices(range(4),weights=(2,9,7,2))[0]])
 if name=='oldbrick':
  for y in range(0,64,10):
   d.line((0,y,63,y),fill=pal[0]); d.line((0,y+1,63,y+1),fill=pal[2])
   for x in range(-(12 if y%20 else 3),64,23):d.line((x,y+1,x,y+9),fill=pal[0])
 if name in ('grass','sage','moss','leaf','sunleaf','rush','distant'):
  for n in range(110):
   x,y=r.randrange(64),r.randrange(64);h=r.randrange(2,5);d.line((x,y,x+(1 if n%2 else -1),y-h),fill=pal[r.choice((0,2,2,3))])
 if name in ('bark','timber'):
  for n in range(50):
   x,y=r.randrange(64),r.randrange(-4,64);d.line((x,y,x+1,y+r.randrange(3,19)),fill=pal[r.choice((0,2))])
 if name=='furrow':
  for y in range(-1,64,9):
   for x in range(0,64,3):
    k=int(sin(x/10)*1.5);d.line((x,y+k,x+3,y+k),fill=pal[0 if r.random()<.8 else 1])
 if name=='glass':
  for n in range(12):
   x,y=r.randrange(50),r.randrange(64);d.line((x,y,x+6,y-2),fill=pal[2])
 sheet.paste(im,((i%8)*T,(i//8)*T))
# Protect the source cartographic matte from a later hand-painted revision.
for filename in ['north-reference.png','ground-oblique.png']:
 source=Image.open(out.parents[1]/filename)
 for box in [(0,3828,2816,3840),(0,2752,64,3828),(2752,2752,2816,3828)]:
  assert source.crop(box).getextrema()==((26,26),(37,37),(39,39)),(filename,box)
if '--check' in sys.argv:
 assert Image.open(out).tobytes()==sheet.tobytes(),'The pixel atlas changed.'
else:
 sheet.save(out,optimize=True)
