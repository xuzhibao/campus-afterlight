"""Export the original textured campus and supplementary buildings into one GLB.

The original files are read-only inputs. Every OBJ triangle, UV and normal is
retained, and PNG images are embedded directly from caizhi.zip. The three
supplementary nodes keep their original shared-world coordinates and hierarchy.
"""
from __future__ import annotations

from collections import OrderedDict
from array import array
from pathlib import Path
import copy
import hashlib
import io
import json
import struct
import sys
import zipfile

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
INPUTS = [ROOT / 'mcmap.obj', ROOT / 'mcmap.mtl', ROOT / 'caizhi.zip', ROOT / 'p0_three_buildings.glb']
OUT = ROOT / 'output' / '校园整体_原始纹理.glb'
REPORT = ROOT / 'output' / '校园整体_原始纹理_检查.json'


def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def read_materials():
    result = OrderedDict()
    current = None
    for line in INPUTS[1].read_text(encoding='utf-8-sig').splitlines():
        parts = line.split()
        if not parts or parts[0].startswith('#'):
            continue
        if parts[0] == 'newmtl':
            current = {'name': ' '.join(parts[1:]), 'kd': [1., 1., 1.], 'opacity': 1.}
            result[current['name']] = current
        elif current and parts[0] == 'Kd':
            current['kd'] = list(map(float, parts[1:4]))
        elif current and parts[0] == 'd':
            current['opacity'] = float(parts[1])
        elif current and parts[0] == 'Tr':
            current['opacity'] = 1 - float(parts[1])
        elif current and parts[0] == 'map_Kd':
            current['texture'] = parts[-1].replace('\\', '/')
    return result


def read_obj():
    pos, uv, normals = [], [], []
    groups = OrderedDict()
    current = None
    face_count = 0
    with INPUTS[0].open(encoding='utf-8-sig') as f:
        for line_no, line in enumerate(f, 1):
            if line.startswith('v '):
                pos.append(tuple(map(float, line.split()[1:4])))
            elif line.startswith('vt '):
                uv.append(tuple(map(float, line.split()[1:3])))
            elif line.startswith('vn '):
                normals.append(tuple(map(float, line.split()[1:4])))
            elif line.startswith('usemtl '):
                current = line.strip().split(maxsplit=1)[1]
                groups.setdefault(current, array('I'))
            elif line.startswith('f '):
                if current is None:
                    raise ValueError(f'Face without material at OBJ line {line_no}')
                corners = []
                for part in line.split()[1:]:
                    fields = part.split('/')
                    if len(fields) < 3 or not all(fields[:3]):
                        raise ValueError(f'Missing vertex/UV/normal at OBJ line {line_no}')
                    values = tuple(int(x) for x in fields[:3])
                    if min(values) <= 0:
                        raise ValueError(f'Negative or zero OBJ index at line {line_no}')
                    corners.append(tuple(x - 1 for x in values))
                if len(corners) < 3:
                    raise ValueError(f'Face with fewer than three vertices at line {line_no}')
                for i in range(1, len(corners) - 1):
                    groups[current].extend(corners[0] + corners[i] + corners[i + 1])
                face_count += 1
    pos = np.asarray(pos, dtype='<f4')
    uv = np.asarray(uv, dtype='<f4')
    normals = np.asarray(normals, dtype='<f4')
    if not len(pos) or not len(uv) or not len(normals):
        raise ValueError('OBJ is missing positions, UVs or normals')
    if not all(np.isfinite(x).all() for x in (pos, uv, normals)):
        raise ValueError('OBJ contains non-finite coordinates')
    return pos, uv, normals, groups, face_count


def read_glb(path):
    data = path.read_bytes()
    magic, version, length = struct.unpack_from('<III', data)
    if (magic, version, length) != (0x46546C67, 2, len(data)):
        raise ValueError('Supplement is not a valid GLB 2.0 container')
    json_len, json_type = struct.unpack_from('<II', data, 12)
    if json_type != 0x4E4F534A:
        raise ValueError('GLB JSON chunk missing')
    doc = json.loads(data[20:20 + json_len])
    bin_offset = 20 + json_len
    bin_len, bin_type = struct.unpack_from('<II', data, bin_offset)
    if bin_type != 0x004E4942 or bin_offset + 8 + bin_len != len(data):
        raise ValueError('GLB BIN chunk missing or invalid')
    blob = data[bin_offset + 8:]
    if len(doc.get('buffers', [])) != 1 or doc['buffers'][0].get('uri') or doc.get('extensionsUsed') or doc.get('images') or doc.get('skins') or doc.get('animations'):
        raise ValueError('Supplement contains external or unsupported assets; refusing partial merge')
    return doc, blob[:doc['buffers'][0]['byteLength']]


def main():
    if OUT.exists() or REPORT.exists():
        raise FileExistsError('Output already exists; refusing to overwrite it')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    original_hashes = {p.name: sha256(p) for p in INPUTS}
    materials = read_materials()
    supplement, supplement_bin = read_glb(INPUTS[3])
    print('Reading original campus geometry...', flush=True)
    positions, uvs, normals, groups, faces = read_obj()
    binary = bytearray()
    doc = {'asset': {'version': '2.0', 'generator': 'Campus original texture merger'},
           'scene': 0, 'scenes': [{'name': '校园整体', 'nodes': [0]}],
           'nodes': [{'name': 'Campus_Integrated', 'children': [1]},
                     {'name': 'Campus_Original_Textured_Map', 'mesh': 0}],
           'meshes': [{'name': 'Campus_Original_Textured', 'primitives': []}],
           'materials': [], 'textures': [], 'images': [],
           'samplers': [{'magFilter': 9728, 'minFilter': 9986, 'wrapS': 10497, 'wrapT': 10497}],
           'buffers': [{'byteLength': 0}], 'bufferViews': [], 'accessors': [],
           'extras': {'sourceCoordinates': 'Mineways OBJ coordinates in meters; supplemented GLB uses same shared coordinates',
                      'sourceFiles': original_hashes, 'textureSource': 'caizhi.zip',
                      'notes': 'Single GLB, original campus UVs and PNG textures, supplementary buildings remain separate children.'}}

    def append_bytes(data, target=None):
        binary.extend(b'\x00' * (-len(binary) % 4))
        offset = len(binary)
        binary.extend(data)
        view = {'buffer': 0, 'byteOffset': offset, 'byteLength': len(data)}
        if target is not None:
            view['target'] = target
        doc['bufferViews'].append(view)
        return len(doc['bufferViews']) - 1

    def append_array(value, component, typ, target):
        value = np.ascontiguousarray(value)
        view = append_bytes(value.tobytes(), target)
        accessor = {'bufferView': view, 'componentType': component, 'count': len(value), 'type': typ}
        if typ == 'VEC3' and component == 5126:
            accessor['min'] = value.min(axis=0).tolist()
            accessor['max'] = value.max(axis=0).tolist()
        doc['accessors'].append(accessor)
        return len(doc['accessors']) - 1

    texture_indices = {}
    missing_textures = []
    with zipfile.ZipFile(INPUTS[2]) as archive:
        names = set(archive.namelist())
        for number, (material_name, raw_indices) in enumerate(groups.items(), 1):
            source = materials.get(material_name)
            if source is None:
                raise ValueError(f'OBJ material missing in MTL: {material_name}')
            texture_path = source.get('texture')
            material = {'name': material_name, 'doubleSided': True,
                        'pbrMetallicRoughness': {'baseColorFactor': [*source['kd'], source['opacity']],
                                                 'metallicFactor': 0, 'roughnessFactor': 1}}
            if texture_path:
                if texture_path not in names:
                    missing_textures.append(texture_path)
                else:
                    if texture_path not in texture_indices:
                        texture_data = archive.read(texture_path)
                        with Image.open(io.BytesIO(texture_data)) as img:
                            if img.format != 'PNG':
                                raise ValueError(f'Unsupported non-PNG texture: {texture_path}')
                            alpha = np.asarray(img.convert('RGBA'))[:, :, 3]
                            has_alpha = bool(np.any(alpha < 255))
                            translucent = bool(np.any((alpha > 0) & (alpha < 255)))
                        image_view = append_bytes(texture_data)
                        doc['images'].append({'name': texture_path, 'bufferView': image_view, 'mimeType': 'image/png'})
                        doc['textures'].append({'sampler': 0, 'source': len(doc['images']) - 1})
                        texture_indices[texture_path] = (len(doc['textures']) - 1, has_alpha, translucent)
                    index, has_alpha, translucent = texture_indices[texture_path]
                    material['pbrMetallicRoughness']['baseColorTexture'] = {'index': index}
                    if translucent or source['opacity'] < 1:
                        material['alphaMode'] = 'BLEND'
                    elif has_alpha:
                        material['alphaMode'] = 'MASK'
                        material['alphaCutoff'] = .5
            if source['opacity'] < 1 and 'alphaMode' not in material:
                material['alphaMode'] = 'BLEND'
            doc['materials'].append(material)
            corners = np.frombuffer(raw_indices, dtype=np.uint32).reshape(-1, 3)
            if (corners[:, 0].max() >= len(positions) or corners[:, 1].max() >= len(uvs) or
                    corners[:, 2].max() >= len(normals)):
                raise ValueError(f'OBJ index out of range for {material_name}')
            unique, inverse = np.unique(corners, axis=0, return_inverse=True)
            p = positions[unique[:, 0]]
            uv = uvs[unique[:, 1]].copy()
            uv[:, 1] = 1 - uv[:, 1]  # Wavefront uses a bottom-left texture origin.
            normal = normals[unique[:, 2]]
            primitive = {'attributes': {'POSITION': append_array(p, 5126, 'VEC3', 34962),
                                        'NORMAL': append_array(normal, 5126, 'VEC3', 34962),
                                        'TEXCOORD_0': append_array(uv, 5126, 'VEC2', 34962)},
                         'indices': append_array(inverse.astype('<u4'), 5125, 'SCALAR', 34963),
                         'material': len(doc['materials']) - 1}
            doc['meshes'][0]['primitives'].append(primitive)
            if number % 25 == 0 or number == len(groups):
                print(f'Processed {number}/{len(groups)} campus material groups', flush=True)
    if missing_textures:
        raise ValueError('Texture files missing from source zip: ' + ', '.join(sorted(set(missing_textures))))

    binary.extend(b'\x00' * (-len(binary) % 4))
    source_bin_offset = len(binary)
    binary.extend(supplement_bin)
    view_offset, accessor_offset = len(doc['bufferViews']), len(doc['accessors'])
    material_offset, mesh_offset, node_offset = len(doc['materials']), len(doc['meshes']), len(doc['nodes'])
    for view in supplement['bufferViews']:
        new = copy.deepcopy(view)
        new['buffer'] = 0
        new['byteOffset'] = source_bin_offset + view.get('byteOffset', 0)
        doc['bufferViews'].append(new)
    for accessor in supplement['accessors']:
        new = copy.deepcopy(accessor)
        if 'bufferView' in new:
            new['bufferView'] += view_offset
        if 'sparse' in new:
            raise ValueError('Supplement sparse accessors are not supported')
        doc['accessors'].append(new)
    doc['materials'].extend(copy.deepcopy(supplement.get('materials', [])))
    for mesh in supplement['meshes']:
        new = copy.deepcopy(mesh)
        for prim in new['primitives']:
            if prim.get('extensions') or prim.get('targets'):
                raise ValueError('Supplement primitive extensions or morphs require a fuller merger')
            prim['attributes'] = {key: value + accessor_offset for key, value in prim['attributes'].items()}
            if 'indices' in prim: prim['indices'] += accessor_offset
            if 'material' in prim: prim['material'] += material_offset
        doc['meshes'].append(new)
    for node in supplement['nodes']:
        new = copy.deepcopy(node)
        if 'mesh' in new: new['mesh'] += mesh_offset
        if 'children' in new: new['children'] = [i + node_offset for i in new['children']]
        doc['nodes'].append(new)
    scene = supplement['scenes'][supplement.get('scene', 0)]
    doc['nodes'][0]['children'].extend(i + node_offset for i in scene['nodes'])
    binary.extend(b'\x00' * (-len(binary) % 4))
    doc['buffers'][0]['byteLength'] = len(binary)
    json_bytes = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    json_bytes += b' ' * (-len(json_bytes) % 4)
    total = 28 + len(json_bytes) + len(binary)
    print(f'Writing single GLB ({total / 1024**2:.1f} MiB)...', flush=True)
    with OUT.open('xb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack('<II', len(binary), 0x004E4942))
        f.write(binary)
    triangles = sum(doc['accessors'][p['indices']]['count'] // 3 for mesh in doc['meshes'] for p in mesh['primitives'])
    source_triangles = sum(len(a) // 9 for a in groups.values())
    supplement_triangles = sum(supplement['accessors'][p['indices']]['count'] // 3 for mesh in supplement['meshes'] for p in mesh['primitives'])
    if triangles != source_triangles + supplement_triangles:
        raise AssertionError('Triangle totals do not match both inputs')
    if any(sha256(p) != original_hashes[p.name] for p in INPUTS):
        raise AssertionError('An original input changed while exporting')
    report = {'file': str(OUT), 'bytes': OUT.stat().st_size, 'sha256': sha256(OUT),
              'objFaces': faces, 'campusTriangles': source_triangles,
              'supplementTriangles': supplement_triangles, 'combinedTriangles': triangles,
              'campusMaterialsUsed': len(groups), 'embeddedTextures': len(texture_indices),
              'missingTextures': missing_textures, 'supplementNodes': [n.get('name') for n in supplement['nodes']],
              'sourceBounds': {'min': positions.min(axis=0).tolist(), 'max': positions.max(axis=0).tolist()},
              'sourceHashesUnchanged': True, 'sourceHashes': original_hashes}
    with REPORT.open('x', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(json.dumps(report, ensure_ascii=False, indent=2), flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        print(f'Export failed: {exc}', file=sys.stderr, flush=True)
        raise
