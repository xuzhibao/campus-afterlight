"""Independently read back every face, texture and supplementary binary view."""
from pathlib import Path
import io
import json
import struct
import zipfile
import numpy as np
from PIL import Image
from merge_campus_model import ROOT, INPUTS, read_glb, read_obj, read_materials, sha256

path = ROOT / 'output' / '校园整体_原始纹理.glb'
report_path = ROOT / 'output' / '校园整体_独立验证.json'
if report_path.exists():
    raise FileExistsError('Validation output already exists')
# Unlike the source reader, the result intentionally includes embedded images.
whole = path.read_bytes()
magic, version, length = struct.unpack_from('<III', whole)
assert (magic, version, length) == (0x46546c67, 2, len(whole))
json_length, json_type = struct.unpack_from('<II', whole, 12)
assert json_type == 0x4e4f534a
document = json.loads(whole[20:20 + json_length])
offset = 20 + json_length
bin_length, bin_type = struct.unpack_from('<II', whole, offset)
assert bin_type == 0x004e4942 and offset + 8 + bin_length == len(whole)
data = memoryview(whole)[offset + 8:]
assert document['buffers'][0]['byteLength'] == len(data)
assert len(document['buffers']) == 1 and 'uri' not in document['buffers'][0]
for view in document['bufferViews']:
    assert view['buffer'] == 0
    assert 0 <= view.get('byteOffset', 0) <= len(data)
    assert view.get('byteOffset', 0) + view['byteLength'] <= len(data)

dimensions = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
types = {5120:'i1', 5121:'u1', 5122:'<i2', 5123:'<u2', 5125:'<u4', 5126:'<f4'}
def accessor(index):
    entry = document['accessors'][index]
    view = document['bufferViews'][entry['bufferView']]
    dtype = np.dtype(types[entry['componentType']])
    width = dimensions[entry['type']]
    assert view.get('byteStride', dtype.itemsize * width) == dtype.itemsize * width
    start = view.get('byteOffset', 0) + entry.get('byteOffset', 0)
    size = entry['count'] * width * dtype.itemsize
    assert start >= view.get('byteOffset', 0) and start + size <= view.get('byteOffset', 0) + view['byteLength']
    values = np.frombuffer(data, dtype=dtype, count=entry['count'] * width, offset=start)
    return values.reshape(-1, width) if width > 1 else values

source_pos, source_uv, source_normal, source_groups, face_count = read_obj()
source_materials = read_materials()
campus = document['meshes'][0]['primitives']
assert len(campus) == len(source_groups)
triangles = 0
with zipfile.ZipFile(INPUTS[2]) as archive:
    for primitive, (name, raw_indices) in zip(campus, source_groups.items()):
        material = document['materials'][primitive['material']]
        assert material['name'] == name
        corners = np.frombuffer(raw_indices, dtype=np.uint32).reshape(-1, 3)
        index = accessor(primitive['indices'])
        p = accessor(primitive['attributes']['POSITION'])
        n = accessor(primitive['attributes']['NORMAL'])
        uv = accessor(primitive['attributes']['TEXCOORD_0'])
        assert len(index) == len(corners) and index.max() < len(p)
        assert len(p) == len(n) == len(uv)
        assert np.isfinite(p).all() and np.isfinite(n).all() and np.isfinite(uv).all()
        for start in range(0, len(index), 100000):
            part = slice(start, min(start + 100000, len(index)))
            expected_uv = source_uv[corners[part, 1]].copy()
            expected_uv[:, 1] = 1 - expected_uv[:, 1]
            assert np.array_equal(p[index[part]], source_pos[corners[part, 0]])
            assert np.array_equal(n[index[part]], source_normal[corners[part, 2]])
            assert np.array_equal(uv[index[part]], expected_uv)
        texture_id = material['pbrMetallicRoughness']['baseColorTexture']['index']
        img = document['images'][document['textures'][texture_id]['source']]
        v = document['bufferViews'][img['bufferView']]
        image_bytes = bytes(data[v['byteOffset']:v['byteOffset'] + v['byteLength']])
        assert image_bytes == archive.read(source_materials[name]['texture'])
        with Image.open(io.BytesIO(image_bytes)) as image:
            image.verify()
        triangles += len(index) // 3

original, original_bin = read_glb(INPUTS[3])
root = document['nodes'][document['scenes'][document['scene']]['nodes'][0]]
assert root['name'] == 'Campus_Integrated' and not any(k in root for k in ('translation', 'rotation', 'scale', 'matrix'))
children = [document['nodes'][i] for i in root['children']]
assert [n['name'] for n in children] == ['Campus_Original_Textured_Map'] + [n['name'] for n in original['nodes']]
for source, merged in zip(original['nodes'], children[1:]):
    for key in ('translation', 'rotation', 'scale', 'matrix'):
        assert merged.get(key) == source.get(key)
    source_mesh, merged_mesh = original['meshes'][source['mesh']], document['meshes'][merged['mesh']]
    assert len(source_mesh['primitives']) == len(merged_mesh['primitives'])
    for old_prim, new_prim in zip(source_mesh['primitives'], merged_mesh['primitives']):
        assert document['materials'][new_prim['material']] == original['materials'][old_prim['material']]
        refs = [(old_prim['indices'], new_prim['indices'])] + [(a, new_prim['attributes'][key]) for key, a in old_prim['attributes'].items()]
        for old_i, new_i in refs:
            old_a, new_a = original['accessors'][old_i], document['accessors'][new_i]
            for key in ('componentType', 'count', 'type', 'normalized', 'min', 'max'):
                assert old_a.get(key) == new_a.get(key)
            old_v, new_v = original['bufferViews'][old_a['bufferView']], document['bufferViews'][new_a['bufferView']]
            old_bytes = original_bin[old_v.get('byteOffset', 0):old_v.get('byteOffset', 0) + old_v['byteLength']]
            new_bytes = bytes(data[new_v.get('byteOffset', 0):new_v.get('byteOffset', 0) + new_v['byteLength']])
            assert old_bytes == new_bytes
        triangles += original['accessors'][old_prim['indices']]['count'] // 3

report = {'glbVersion': version, 'byteLength': length, 'sha256': sha256(path),
          'sourceFaces': face_count, 'combinedTriangles': triangles, 'embeddedTexturesVerified': len(document['images']),
          'everyObjPositionUvNormalAndTriangleVerified': True, 'allOriginalTextureBytesVerified': True,
          'supplementGeometryMaterialsAndNodeTransformsVerified': True,
          'singleSceneRoot': root['name'], 'children': [n['name'] for n in children],
          'inputHashesUnchanged': all(sha256(p) == document['extras']['sourceFiles'][p.name] for p in INPUTS)}
assert report['inputHashesUnchanged'] and triangles == 952958
with report_path.open('x', encoding='utf-8') as f:
    json.dump(report, f, ensure_ascii=False, indent=2)
print(json.dumps(report, ensure_ascii=False, indent=2))
