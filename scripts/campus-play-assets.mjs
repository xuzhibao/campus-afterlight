// Positive list: archive models, survey references, unrelated public files and
// standalone dungeon assets must not travel with the R277 chapter.
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join, relative, resolve} from 'node:path';

export const playFiles = [
  'favicon.svg',
  'THIRD_PARTY_NOTICES.md',
  'licenses/three.txt',
  'ember-campus/LICENSE-THREE.txt',
  ...[
    'r277-world.json', 'sprites.json', 'buildings.json', 'game-bindings.json',
    'art/north-reference.png', 'art/ground-oblique.png', 'art/unraised-architecture.png',
    'art/building-materials.png', 'art/sprites/page-00.png', 'art/sprites/page-01.png',
    'art/look/ground-materials.json', 'art/look/ground-material-east.png',
    'art/look/ground-material-cafeteria.png', 'art/look/r277-weathering.json',
    'art/look/r277-weathering.png', 'art/look/r277-west-stand-a.png',
    'art/look/r277-west-stand-b.png', 'art/look/west-duty-floor.png',
    'art/look/east-dorm-twin-canopy.png', 'art/look/r277-east-cabinet-ground.png',
    'art/look/r277-dorm-crosscourts.png', 'art/look/r277-dorm-promenade.png',
    'art/look/south-verge.png',
  ].map(path=>'ember-campus/tiled-r277/'+path),
];

export function campusPlayAssets(){
  let assets;
  return {
    name:'campus-play-assets',
    apply:'build',
    enforce:'post',
    configResolved(config){assets=config.publicDir;},
    // Vite rewrites preload URLs late in generateBundle. Hash the final
    // entry after those transforms, not the intermediate Rollup source.
    generateBundle:{ order:'post', handler(options,bundle){
      for(const fileName of playFiles){
        this.emitFile({type:'asset',fileName,source:readFileSync(join(assets,fileName))});
      }
      // Never erase a previous release or allow leftover archive files to
      // hitch a ride when the Windows packer walks this directory.
      const dir=resolve(options.dir);
      const names=Object.keys(bundle).sort();
      const checksumFile='campus-play.sha256';
      if(existsSync(dir)){
        for(const item of readdirSync(dir,{recursive:true,withFileTypes:true})){
          if(item.isDirectory())continue;
          const file=relative(dir,join(item.parentPath||item.path,item.name)).replaceAll('\\','/');
          if(item.isSymbolicLink()||(!names.includes(file)&&file!==checksumFile))
            this.error('现有产物保留。请通过 --outDir 指定新的输出目录：'+file);
        }
      }
      const lines=names.map(fileName=>{
        const item=bundle[fileName];
        const data=item.type==='chunk'?item.code:item.source;
        return createHash('sha256').update(data).digest('hex')+'  ./'+fileName+'\n';
      });
      this.emitFile({type:'asset',fileName:checksumFile,source:lines.join('')});
    }}
  };
}
