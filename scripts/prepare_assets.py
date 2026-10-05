"""Derive browser campus assets from originals; never modify source files.

Dependencies: numpy and Pillow. Run from any working directory.
"""
from pathlib import Path
from collections import defaultdict
import argparse, hashlib, json, struct, zipfile, gzip
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'assets'
OUT.mkdir(parents=True, exist_ok=True)

def read_glb(path):
    data = path.read_bytes()
    size, kind = struct.unpack_from('<II', data, 12)
    return json.loads(data[20:20+size])

def parse_materials():
    materials = {}
    current = None
    for line in (ROOT / 'mcmap.mtl').read_text().splitlines():
        bits = line.split()
        if not bits: continue
        if bits[0] == 'newmtl':
            current = bits[1]
            materials[current] = {'name': current, 'rgb': [0.5,0.5,0.5]}
        elif bits[0] == 'map_Kd' and current:
            materials[current]['texture'] = bits[1]
    with zipfile.ZipFile(ROOT / 'caizhi.zip') as archive:
        for material in materials.values():
            if material.get('texture') not in archive.namelist(): continue
            with archive.open(material['texture']) as f:
                pixels = np.asarray(Image.open(f).convert('RGBA')).reshape(-1,4)
                visible = pixels[pixels[:,3] > 100]
                if len(visible):
                    material['rgb'] = (visible[:,:3].mean(axis=0)/255).round(4).tolist()
            name = material['name']
            # Mineways source textures are grayscale before Minecraft biome tint.
            if 'leaves' in name: material['rgb'] = [0.18, 0.40, 0.15]
            if name == 'grass_block_top': material['rgb'] = [0.28, 0.48, 0.19]
            if name == 'grass_block_side': material['rgb'] = [0.36,0.43,0.22]
            if name in ('grass','tall_grass','fern','large_fern'): material['rgb'] = [0.28,0.46,0.18]
    return materials

def parse_obj():
    positions = []
    normals = []
    triangles = []
    material_ids = []
    normal_ids = []
    names = []
    current_material = 0
    for line in (ROOT / 'mcmap.obj').open(encoding='utf-8'):
        if line.startswith('v '): positions.append(tuple(map(float,line.split()[1:4])))
        elif line.startswith('vn '): normals.append(tuple(map(float,line.split()[1:4])))
        elif line.startswith('usemtl '):
            name = line.split()[1]
            if name not in names: names.append(name)
            current_material = names.index(name)
        elif line.startswith('f '):
            parts = [part.split('/') for part in line.split()[1:]]
            ids = [int(part[0])-1 for part in parts]
            normal = int(parts[0][2])-1
            for i in range(1,len(ids)-1):
                triangles.append((ids[0], ids[i], ids[i+1]))
                material_ids.append(current_material)
                normal_ids.append(normal)
    return (np.asarray(positions,dtype=np.float32), np.asarray(normals,dtype=np.float32),
            np.asarray(triangles,dtype=np.uint32), np.asarray(material_ids,dtype=np.uint16),
            np.asarray(normal_ids,dtype=np.uint16), names)

def write_glb(path, positions, normals, colors, indices, description):
    buffers = bytearray()
    views = []
    accessors = []
    def add(arr, component, typ, target, normalized=False):
        while len(buffers)%4: buffers.append(0)
        start = len(buffers)
        buffers.extend(arr.tobytes())
        views.append({'buffer':0,'byteOffset':start,'byteLength':arr.nbytes,'target':target})
        accessor = {'bufferView':len(views)-1,'componentType':component,'count':len(arr),'type':typ}
        if normalized: accessor['normalized'] = True
        if typ == 'VEC3' and component == 5126:
            accessor['min'] = arr.min(axis=0).tolist()
            accessor['max'] = arr.max(axis=0).tolist()
        accessors.append(accessor)
        return len(accessors)-1
    pi = add(positions,5126,'VEC3',34962)
    ni = add(normals,5126,'VEC3',34962)
    ci = add(colors,5121,'VEC4' if colors.shape[1]==4 else 'VEC3',34962,True)
    ii = add(indices.reshape(-1),5125,'SCALAR',34963)
    while len(buffers)%4: buffers.append(0)
    g = {'asset':{'version':'2.0','generator':'campus asset converter; original Mineways source'},
         'scene':0,'scenes':[{'nodes':[0]}], 'nodes':[{'name':'CampusOriginalMapLOD','mesh':0}],
         'meshes':[{'name':'CampusMerged','primitives':[{'attributes':{'POSITION':pi,'NORMAL':ni,'COLOR_0':ci},'indices':ii,'material':0}]}],
         'materials':[{'name':'CampusVertexColors','doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':0.9}}],
         'buffers':[{'byteLength':len(buffers)}],'bufferViews':views,'accessors':accessors,
         'extras':description}
    js = json.dumps(g,separators=(',',':')).encode()
    js += b' ' *((-len(js))%4)
    data = struct.pack('<III',0x46546c67,2,28+len(js)+len(buffers))
    data += struct.pack('<II',len(js),0x4e4f534a)+js
    data += struct.pack('<II',len(buffers),0x004e4942)+buffers
    path.write_bytes(data)

def build_lod(positions, normals, triangles, material_ids, normal_ids, names, materials, grid=2):
    # Preserve original coordinates. Only horizontal detail is clustered; elevation stays exact.
    rounded = positions.copy()
    if grid > 0:
        rounded[:,[0,2]] = np.round(rounded[:,[0,2]]/grid)*grid
    p = rounded[triangles]
    area = np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)
    keep = area > (0.01 if grid > 0 else 1e-8)
    triangles, material_ids, normal_ids = triangles[keep],material_ids[keep],normal_ids[keep]
    palette = np.array([np.clip(np.array(materials[name]['rgb'])*255,0,255) for name in names],dtype=np.uint8)
    # Dedupe triangles that collapsed to the same oriented surface.
    sorted_ids = np.sort(triangles,axis=1)
    keys = np.column_stack((sorted_ids,material_ids,normal_ids))
    _, unique = np.unique(keys,axis=0,return_index=True)
    triangles, material_ids, normal_ids = triangles[unique],material_ids[unique],normal_ids[unique]
    flat_p = rounded[triangles.reshape(-1)]
    flat_n = normals[np.repeat(normal_ids,3)]
    flat_c = palette[np.repeat(material_ids,3)]
    combined = np.column_stack((flat_p,flat_n,flat_c.astype(np.float32)))
    unique_vertices, inverse = np.unique(combined,axis=0,return_inverse=True)
    indices = inverse.astype(np.uint32).reshape(-1,3)
    _, unique_faces = np.unique(np.sort(indices,axis=1),axis=0,return_index=True)
    indices = indices[unique_faces]
    return unique_vertices[:,:3].astype(np.float32), unique_vertices[:,3:6].astype(np.float32), unique_vertices[:,6:].astype(np.uint8), indices, len(indices)

def validate_glb(path):
    data = path.read_bytes()
    magic,version,length = struct.unpack_from('<III',data)
    assert magic == 0x46546c67 and version == 2 and length == len(data)
    js_length = struct.unpack_from('<I',data,12)[0]
    document = json.loads(data[20:20+js_length])
    start = 28+js_length
    assert document['buffers'][0]['byteLength'] == len(data)-start
    arrays=[]
    types={5126:'<f4',5125:'<u4',5121:'u1'}
    dimensions={'VEC3':3,'VEC4':4,'SCALAR':1}
    for accessor in document['accessors']:
        view=document['bufferViews'][accessor['bufferView']]
        assert view['byteOffset']+view['byteLength'] <= len(data)-start
        arr=np.frombuffer(data,dtype=types[accessor['componentType']],count=accessor['count']*dimensions[accessor['type']],offset=start+view['byteOffset'])
        assert np.isfinite(arr).all()
        arrays.append(arr)
    assert arrays[3].max() < document['accessors'][0]['count']
    assert len(arrays[3])%3 == 0
    assert len(document['meshes']) == len(document['materials']) == 1
    return {'containerValid':True,'allAccessorsFinite':True,'indicesInBounds':True,'singlePrimitive':True,'triangleCount':len(arrays[3])//3}

def detail_preview(mesh):
    """Software painter preview of the source teaching block, using exported arrays."""
    positions,normals,colors,triangles = mesh[:4]
    verts=positions[triangles]
    centers=verts.mean(axis=1)
    keep=(centers[:,0]>-90)&(centers[:,0]<145)&(centers[:,2]>-410)&(centers[:,2]<-272)&(centers[:,1]>=3)
    selected=triangles[keep]
    # View from southwest above the block; use the same deterministic crop every run.
    relative=positions-np.array([28,3,-337],dtype=np.float32)
    projected=np.column_stack((relative[:,0]-relative[:,2]*0.8,(relative[:,0]+relative[:,2])*0.30-relative[:,1]*1.25))
    used=projected[selected.reshape(-1)]
    lo,hi=used.min(axis=0),used.max(axis=0)
    scale=min(1180/(hi[0]-lo[0]),620/(hi[1]-lo[1]))
    projected=(projected-(lo+hi)/2)*scale+np.array([640,370])
    image=Image.new('RGB',(1280,740),'#d8dfd3')
    draw=ImageDraw.Draw(image)
    depth=relative[selected].mean(axis=1)@np.array([0.8,1,1])
    light=np.array([-0.45,0.8,-0.3]);light/=np.linalg.norm(light)
    for index in np.argsort(depth):
        tri=selected[index]
        normal=normals[tri[0]]
        intensity=0.62+0.38*max(0,float(normal@light))
        rgb=tuple(np.clip(colors[tri[0],:3]*intensity,0,255).astype(np.uint8).tolist())
        draw.polygon([tuple(x) for x in projected[tri]],fill=rgb)
    image.save(OUT/'campus-detail-preview.webp',quality=94)

def generate_detail(materials, positions, normals, triangles, material_ids, normal_ids, names, grid):
    protected=[ROOT/'mcmap.obj',ROOT/'mcmap.mtl',ROOT/'caizhi.zip',ROOT/'p0_three_buildings.glb',OUT/'campus.glb',OUT/'campus.glb.gz']
    hashes={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in protected}
    mesh=build_lod(positions,normals,triangles,material_ids,normal_ids,names,materials,grid=grid)
    # glTF vertex attributes align each color element to four bytes (RGBA8).
    rgba=np.column_stack((mesh[2],np.full(len(mesh[2]),255,dtype=np.uint8)))
    mesh=(mesh[0],mesh[1],rgba,mesh[3],mesh[4])
    path=OUT/'campus-detail.glb'
    write_glb(path,*mesh[:4],{'lod':'detail','horizontalClusteringMeters':grid,'sourceTriangles':len(triangles),'runtimeTriangles':mesh[4],'source':'mcmap.obj','retainsAllCampusRegions':True,'geometryPrecision':'original vertex coordinates' if grid==0 else f'{grid}m XZ clustering'})
    gzpath=OUT/'campus-detail.glb.gz'
    with gzpath.open('wb') as f:
        with gzip.GzipFile(fileobj=f,mode='wb',mtime=0) as gz: gz.write(path.read_bytes())
    validation=validate_glb(path)
    assert gzip.decompress(gzpath.read_bytes())==path.read_bytes()
    assert all(hashlib.sha256(Path(p).read_bytes()).hexdigest()==value for p,value in hashes.items())
    validation.update({'gzipRoundTrip':True,'sourceAndOverviewHashesUnchanged':True})
    meta_path=OUT/'campus-meta.json'
    meta=json.loads(meta_path.read_text(encoding='utf-8'))
    assert np.allclose(positions.min(axis=0),meta['bounds']['min'])
    assert np.allclose(positions.max(axis=0),meta['bounds']['max'])
    detail={'file':path.name,'gzipFile':gzpath.name,'bytes':path.stat().st_size,'gzipBytes':gzpath.stat().st_size,'triangles':mesh[4],'vertices':len(mesh[0]),'drawCalls':1,'horizontalClusteringMeters':grid,'precision':'full source' if grid==0 else 'fine clustered','transform':meta['recommendedTransform'],'sourceBounds':{'min':positions.min(axis=0).tolist(),'max':positions.max(axis=0).tolist()},'suggestedZoomBelow':60,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'validation':validation,'notes':'Source geometry retained at full precision; same averaged vertex-color palette as overview. Supplemental three-building GLB remains a separate shared asset.'}
    meta.setdefault('lods',{})['overview']=dict(meta['runtime'])
    meta['lods']['detail']=detail
    meta_path.write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf-8')
    detail_preview(mesh)
    print(json.dumps(detail,ensure_ascii=False),flush=True)

def glb_geometry(path):
    data = path.read_bytes()
    json_size = struct.unpack_from('<I',data,12)[0]
    doc = json.loads(data[20:20+json_size])
    binary_start = 28+json_size
    def accessor(index):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        widths = {'SCALAR':1,'VEC3':3}
        dtype = {5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
        return np.frombuffer(data,dtype=dtype,count=a['count']*widths[a['type']],offset=binary_start+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,widths[a['type']])
    result = []
    for mesh in doc['meshes']:
        for primitive in mesh['primitives']:
            result.append((accessor(primitive['attributes']['POSITION']),accessor(primitive['indices']).reshape(-1,3),doc['materials'][primitive['material']]['name']))
    return result

def collision_rectangles(positions,normals,triangles,material_ids,normal_ids,names,lo,hi,scale,offset):
    cell = 4
    shape = (int(np.ceil((hi[0]-lo[0])/cell))+1,int(np.ceil((hi[2]-lo[2])/cell))+1)
    mask_image = Image.new('1',shape)
    draw = ImageDraw.Draw(mask_image)
    def paint(vs):
        points = [(float(v[0]-lo[0])/cell,float(v[2]-lo[2])/cell) for v in vs]
        draw.polygon(points,fill=1)
    for i in np.where(normals[normal_ids,1] > 0.7)[0]:
        vs = positions[triangles[i]]
        name = names[material_ids[i]]
        if vs[:,1].min() <= 12: continue
        if any(term in name for term in ('leaves','log','sapling','grass','bush','flower','mushroom','vine')): continue
        # Only principal campus areas, avoiding source palette test structures at map edges.
        center = vs.mean(axis=0)
        if not (-235 < center[0] < 295 and -420 < center[2] < 360): continue
        paint(vs)
    for ps,tris,name in glb_geometry(ROOT/'p0_three_buildings.glb'):
        if any(term in name for term in ('grass','track','paving','aisle','seat')): continue
        for tri in tris:
            vs = ps[tri]
            cross = np.cross(vs[1]-vs[0],vs[2]-vs[0])
            if vs[:,1].min() <= 12 or abs(cross[1]) < np.linalg.norm(cross)*0.7: continue
            paint(vs)
    occupied = np.asarray(mask_image).copy()
    rectangles=[]
    # Exact greedy cover of the roof mask; never fill entire U-shaped courtyard or sports field.
    for z in range(occupied.shape[0]):
        for x in range(occupied.shape[1]):
            if not occupied[z,x]: continue
            width=1
            while x+width < occupied.shape[1] and occupied[z,x+width]: width+=1
            depth=1
            while z+depth < occupied.shape[0] and occupied[z+depth,x:x+width].all(): depth+=1
            occupied[z:z+depth,x:x+width]=False
            if width*depth < 3: continue
            source=[float(lo[0]+x*cell),float(lo[2]+z*cell),float(lo[0]+(x+width)*cell),float(lo[2]+(z+depth)*cell)]
            world=[source[0]*scale+offset[0],source[1]*scale+offset[2],source[2]*scale+offset[0],source[3]*scale+offset[2]]
            rectangles.append({'sourceXZ':source,'worldXZ':world,'reason':'principal elevated structural roof projection','cellMeters':cell})
    mask_image.convert('RGB').save(OUT/'campus-collision-mask.png')
    return rectangles

def topdown_image(positions,normals,triangles,material_ids,normal_ids,names,materials):
    # Roof/ground top faces painted low to high, retaining source map orientation.
    size = (1010,1440)
    lo,hi = positions.min(axis=0),positions.max(axis=0)
    image = Image.new('RGB',size,'#15211b')
    draw = ImageDraw.Draw(image)
    tops = np.where(normals[normal_ids,1] > 0.5)[0]
    tops = tops[np.argsort(positions[triangles[tops],1].mean(axis=1))]
    sx,sz = (size[0]-1)/(hi[0]-lo[0]),(size[1]-1)/(hi[2]-lo[2])
    colors = [tuple(int(x*255) for x in materials[name]['rgb']) for name in names]
    for i in tops:
        vs = positions[triangles[i]]
        points = [((float(v[0])-lo[0])*sx,(float(v[2])-lo[2])*sz) for v in vs]
        draw.polygon(points, fill=colors[material_ids[i]])
    image.save(OUT / 'campus-model-topdown.webp',quality=88)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mode',choices=['base','detail'],default='base')
    parser.add_argument('--detail-grid',type=float,default=0,help='0 preserves all source vertex coordinates; optional fine XZ grid in meters.')
    args=parser.parse_args()
    materials = parse_materials()
    positions,normals,triangles,material_ids,normal_ids,names = parse_obj()
    lo,hi = positions.min(axis=0),positions.max(axis=0)
    print('Source bounds',lo,hi,'triangles',len(triangles),flush=True)
    if args.mode=='detail':
        generate_detail(materials,positions,normals,triangles,material_ids,normal_ids,names,args.detail_grid)
        return
    mesh = build_lod(positions,normals,triangles,material_ids,normal_ids,names,materials)
    write_glb(OUT / 'campus.glb',*mesh[:4],{'horizontalClusteringMeters':2,'sourceTriangles':len(triangles),'runtimeTriangles':mesh[4],'source':'mcmap.obj','retainsAllCampusRegions':True})
    with (OUT/'campus.glb.gz').open('wb') as f:
        with gzip.GzipFile(fileobj=f,mode='wb',mtime=0) as gz: gz.write((OUT/'campus.glb').read_bytes())
    print('Campus LOD',mesh[4],'triangles',len(mesh[0]),'vertices',(OUT/'campus.glb').stat().st_size,'bytes',flush=True)
    (OUT/'three-buildings.glb').write_bytes((ROOT/'p0_three_buildings.glb').read_bytes())
    source_glb = read_glb(ROOT/'p0_three_buildings.glb')
    scale = 180/float(max(hi[0]-lo[0],hi[2]-lo[2]))
    buildings = []
    for node in source_glb['nodes']:
        box = node['extras']['bounds']
        position=np.array([float(-(hi[0]+lo[0])/2*scale),-3*scale,float(-(hi[2]+lo[2])/2*scale)])
        world_box={'min':(np.array(box['min'])*scale+position).tolist(),'max':(np.array(box['max'])*scale+position).tolist()}
        buildings.append({'id':node['extras']['sjzu_p0_target'],'sourceName':node['name'], 'bounds':box,'worldBounds':world_box,'triangleCount':node['extras']['runtime_triangle_count'],'labelVerified':False})
    offset=[float(-(hi[0]+lo[0])/2*scale),-3*scale,float(-(hi[2]+lo[2])/2*scale)]
    collisions=collision_rectangles(positions,normals,triangles,material_ids,normal_ids,names,lo,hi,scale,offset)
    meta = {'source':'mcmap.obj','coordinateSystem':{'up':'Y','north':'negative Z','northVerified':False,'unit':'meter'},
        'bounds':{'min':lo.tolist(),'max':hi.tolist(),'size':(hi-lo).tolist()},
        'recommendedTransform':{'scale':scale,'groundY':3,'position':offset,'formula':'world = source * scale + position'},
        'mapBoundsXZ':{'min':[float(lo[0]),float(lo[2])],'max':[float(hi[0]),float(hi[2])]},
        'suggestedSpawn':{'source':[0,3,-230],'world':(np.array([0,3,-230])*scale+np.array(offset)).tolist(),'description':'Central plaza between the original two main academic blocks; confirm walkability in runtime.'},
        'runtime':{'file':'campus.glb','bytes':(OUT/'campus.glb').stat().st_size,'triangles':mesh[4],'vertices':len(mesh[0]),'drawCalls':1,'horizontalClusteringMeters':2,'notes':'All regions retained; tiny detail may collapse in the LOD.'},
        'sourceTriangleCount':len(triangles),'buildings':buildings,'materials':[materials[name] for name in names],
        'collisionRectangles':collisions,
        'collisionNotes':'Conservative 4 m structural roof projection from OBJ plus three-building supplement, excluding foliage and stadium field. Courtyards remain unblocked. Roof overhangs can make individual rectangles conservative; review during gameplay.',
        'licensing':{'suppliedSources':'Provided by user; no accompanying redistribution license.', 'minecraftTextures':'Reference-only textures are read to derive average colors; original texture pack is not republished.'}}
    (OUT/'campus-meta.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf-8')
    image = Image.open(ROOT/'校园俯瞰与运动场全景.png').convert('RGB')
    image.thumbnail((1089,1440))
    image.save(OUT/'campus-satellite.webp',quality=87)
    topdown_image(positions,normals,triangles,material_ids,normal_ids,names,materials)
    print('Metadata and preview complete',flush=True)

if __name__ == '__main__': main()
