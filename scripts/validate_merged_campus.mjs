import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Three.js GLTFLoader uses createImageBitmap for embedded PNGs. A headless
// bitmap shim checks each PNG header; the Python verifier decodes every PNG.
globalThis.self=globalThis;
let images=0;
globalThis.createImageBitmap=async blob=>{
  const data=new Uint8Array(await blob.arrayBuffer());
  if(data.length<24||data[0]!==137||data[1]!==80||data[2]!==78||data[3]!==71)throw new Error('Invalid embedded PNG');
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const width=view.getUint32(16),height=view.getUint32(20);
  if(!width||!height)throw new Error('Invalid PNG dimensions');
  images++;
  return {width,height,close(){}};
};
const bytes=await readFile('output/校园整体_原始纹理.glb');
const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const result=await new GLTFLoader().parseAsync(data,'');
const root=result.scene.getObjectByName('Campus_Integrated');
if(!root)throw new Error('Integrated scene root missing');
for(const name of ['Campus_Original_Textured_Map','P0_north_admin','P0_activity_center','P0_stadium']){
  if(!root.getObjectByName(name))throw new Error(`Missing child ${name}`);
}
let meshes=0,triangles=0,textured=0;
root.traverse(object=>{if(object.isMesh){meshes++;const g=object.geometry;triangles+=(g.index?.count??g.attributes.position.count)/3;if(object.material.map)textured++;}});
if(triangles!==952958||images!==194||textured!==194)throw new Error(`Unexpected runtime geometry/textures: ${JSON.stringify({triangles,images,textured})}`);
console.log(JSON.stringify({runtime:'Three.js GLTFLoader',meshes,triangles,images,textured,nodes:root.children.map(n=>n.name)},null,2));
