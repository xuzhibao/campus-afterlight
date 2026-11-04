"""Top-down geometry preview; uses average material colors, not full textures."""
from pathlib import Path
import io
import json
import struct
import numpy as np
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
path = root / 'output' / '校园整体_原始纹理.glb'
out = root / 'output' / '校园整体_俯视预览.png'
if out.exists():
    raise FileExistsError('Preview output already exists')
whole = path.read_bytes()
size = struct.unpack_from('<I', whole, 12)[0]
doc = json.loads(whole[20:20 + size])
data = memoryview(whole)[28 + size:]

def get_accessor(index):
    a = doc['accessors'][index]
    view = doc['bufferViews'][a['bufferView']]
    dtype = {5126:'<f4', 5125:'<u4', 5123:'<u2', 5121:'u1'}[a['componentType']]
    width = {'SCALAR':1, 'VEC2':2, 'VEC3':3, 'VEC4':4}[a['type']]
    return np.frombuffer(data, dtype=dtype, count=a['count'] * width,
                         offset=view.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, width)

colors = []
for material in doc['materials']:
    pbr = material.get('pbrMetallicRoughness', {})
    factor = np.asarray(pbr.get('baseColorFactor', [1, 1, 1, 1])[:3])
    tex = pbr.get('baseColorTexture')
    if tex:
        img = doc['images'][doc['textures'][tex['index']]['source']]
        v = doc['bufferViews'][img['bufferView']]
        image_bytes = data[v['byteOffset']:v['byteOffset'] + v['byteLength']].tobytes()
        with Image.open(io.BytesIO(image_bytes)) as image:
            pixels = np.asarray(image.convert('RGBA')).reshape(-1, 4)
            pixels = pixels[pixels[:, 3] >= 128]
            rgb = pixels[:, :3].mean(axis=0) if len(pixels) else np.zeros(3)
    else:
        rgb = np.ones(3) * 255
    colors.append(tuple(np.clip(rgb * factor, 0, 255).astype('uint8')))

all_polygons, all_heights, all_colors = [], [], []
for mesh in doc['meshes']:
    for primitive in mesh['primitives']:
        pos = get_accessor(primitive['attributes']['POSITION'])
        normals = get_accessor(primitive['attributes']['NORMAL'])
        indices = get_accessor(primitive['indices']).reshape(-1, 3)
        top = normals[indices[:, 0], 1] > .5
        indices = indices[top]
        if not len(indices):
            continue
        points = pos[indices]
        all_polygons.append(points[:, :, [0, 2]])
        all_heights.append(points[:, :, 1].mean(axis=1))
        all_colors.append(np.full(len(points), primitive['material'], dtype='uint16'))
polygons = np.concatenate(all_polygons)
heights = np.concatenate(all_heights)
color_ids = np.concatenate(all_colors)
order = np.argsort(heights, kind='stable')
width, height, margin = 1400, 1900, 36
bounds_min = polygons.min(axis=(0, 1))
bounds_max = polygons.max(axis=(0, 1))
scale = min((width - 2 * margin) / (bounds_max[0] - bounds_min[0]),
            (height - 2 * margin) / (bounds_max[1] - bounds_min[1]))
polygons = (polygons - bounds_min) * scale
polygons += np.array([(width - (bounds_max[0] - bounds_min[0]) * scale) / 2,
                      (height - (bounds_max[1] - bounds_min[1]) * scale) / 2])
image = Image.new('RGB', (width, height), (33, 39, 36))
draw = ImageDraw.Draw(image)
for index in order:
    draw.polygon([tuple(p) for p in polygons[index]], fill=colors[color_ids[index]])
image.save(out, 'PNG')
print(json.dumps({'preview': str(out), 'topTrianglesDrawn': len(order), 'size': [width, height],
                  'note': 'Top-down geometry preview using average material colors; the GLB contains the original textures.'}, ensure_ascii=False))
