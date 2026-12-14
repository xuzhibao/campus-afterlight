// Offline historical import only. The normal app, tests and build never execute
// this command. Pass a detached, clean checkout of the pinned pre-cutover tree.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const baseline='4ca484c60a0a956a9aac07e7c5c2f8a82f3de976';
const src=resolve(process.argv[2]);
const git=(...args)=>execFileSync('git',args,{cwd:src,encoding:'utf8'}).trim();
if (git('rev-parse','HEAD')!==baseline || git('status','--porcelain','--','src','public')) throw Error('Use isolated original 4ca484c source.');
const load = file => import(pathToFileURL(join(src,'src/ember',file)));
const {buildTiledModel,prepareTiledWorld} = await load('tiled-campus.js');
const {makeBox}= await load('renderer.js');
const {R277_SUN,R277_MATERIAL}=await load('tiled-light.js');
const base=join(src,'public/ember-campus/tiled-r277');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const data=file=>readFileSync(join(base,file));
const json=file=>JSON.parse(data(file));
const all=readdirSync(base,{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).map(x=>join(x.parentPath,x.name).slice(base.length+1).split(sep).join('/')).sort();
const sizes=Object.fromEntries(all.filter(x=>x.endsWith('.png')).map(file=>{const b=data(file);return [file,{file,width:b.readUInt32BE(16),height:b.readUInt32BE(20)}]}));
const manifest=json('r277-world.json'),buildings=json('buildings.json'),sprites=json('sprites.json');
const look=json(manifest.art.look);look.weather=json(manifest.art.facadeWeather);
const world=prepareTiledWorld(manifest,buildings,json('game-bindings.json'));
const model=buildTiledModel(world,sizes,makeBox,{buildingAtlas:'art/building-materials.png',atlasSize:buildings.materialAtlas.size,sprites:sprites.sprites,look});
let offset=0;
const chunks=[];
function encode(key,value) {
  if (!ArrayBuffer.isView(value)) return value;
  if (offset%4) throw Error('unaligned');
  const descriptor={type:value.constructor.name,offset,length:value.length};
  chunks.push(Buffer.from(value.buffer,value.byteOffset,value.byteLength));
  offset+=value.byteLength;
  return descriptor;
}
const {groups,triangles,sourceSpriteCount,volumeCount,tiledLook:{contact,details,weather}}=model;
const body=JSON.parse(JSON.stringify({groups,contact,details,weather},encode));
const buffer=Buffer.concat(chunks);
const meta={schemaVersion:1,sourceCommit:baseline,assetRoot:'../../tiled-r277/',buffer:'r277_south.mesh.bin',byteLength:buffer.length,sha256:sha256(buffer),triangles,volumeCount,sourceSpriteCount,materials:R277_MATERIAL,sun:R277_SUN,sources:Object.fromEntries(all.map(file=>[file,sha256(data(file))])),...body};
const dst=resolve(process.argv[3]);
const {NORTH_MATTE_PX} = await load('tiled-north-matte.js');
const {WEST_MATTE_PX} = await load('tiled-west-matte.js');
const {EAST_BANK_BANDS} = await load('tiled-east-bank-mask.js');
const {SOUTH_MATTE_PX} = await load('tiled-south-matte.js');
const {CROSSCOURT_OCCUPIED_ROWS} = await load('tiled-dorm-crosscourt-mask.js');
const eastBank = [...EAST_BANK_BANDS[0].slice(0,2),...EAST_BANK_BANDS.at(-1).slice(2)];
meta.pickMasks = {
  margins: [NORTH_MATTE_PX, WEST_MATTE_PX, eastBank, ...SOUTH_MATTE_PX],
  occupiedRows: CROSSCOURT_OCCUPIED_ROWS
};
writeFileSync(join(dst,meta.buffer),buffer);
writeFileSync(join(dst,'r277_south.mesh.json'),JSON.stringify(meta,null,2)+'\n');
console.log(meta.sha256,meta.byteLength,meta.triangles);
