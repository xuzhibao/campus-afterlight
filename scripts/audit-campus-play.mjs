// Verify the emitted tree independently of Vite's in-memory bundle.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';
import {playFiles} from './campus-play-assets.mjs';

const root=resolve(process.argv[2]||'output/campus-play');
const read=file=>readFileSync(join(root,file));
const sha=data=>createHash('sha256').update(data).digest('hex');
const manifest='campus-play.sha256';
const files=[];
for(const entry of readdirSync(root,{recursive:true,withFileTypes:true})){
 if(entry.isDirectory())continue;
 assert.ok(entry.isFile(),entry.name);
 const path=relative(root,join(entry.parentPath||entry.path,entry.name)).replaceAll('\\','/');
 if(path!==manifest)files.push(path);
}
const sums=files.sort().map(name=>sha(read(name))+'  ./'+name+'\n').join('');
assert.equal(read(manifest).toString(),sums);
for(const name of playFiles)assert.ok(read(name).equals(readFileSync(join('public',name))),name);
for(const name of files){
 if(name==='index.html'||playFiles.includes(name))continue;
 assert.match(name,/^assets\/[\w.-]+\.(?:js|css|json)$/);
}
const html=read('index.html').toString();
const entry=html.match(/<script type="module"[^>]* src="\/([^"]+\.js)"/)?.[1];
assert.ok(entry&&files.includes(entry));
const runtime=files.filter(f=>/\.(?:css|json|js|html)$/.test(f)).map(f=>read(f).toString()).join('\n');
for(const marker of ['K-935','Pack-a-Punch','Mystery Box','ELEMENT-115','workshop-pap',
 'indoor_workshop','beauty-of-annihilation.mp3','quick-scene-sel','btn-legacy-campus',
 'ember-campus-project-v1','CAMPUS_MCP','debug=1','.glb','/dungeon.html']){
 assert.ok(!runtime.includes(marker),'Unexpected runtime entry: '+marker);
}
for(const marker of ['south_camp','study-wardrobe','cafeteria-freezer','孤岛残响','北楼归灯',
 'ember-campus-r277-v1','ember-campus-r277-north-watch-v1','THIRD_PARTY_NOTICES.md']){
 assert.ok(runtime.includes(marker),'Missing runtime entry: '+marker);
}
console.log(JSON.stringify({entry,manifestSha256:sha(sums),files:files.length,
 publicFiles:playFiles.length,r277:playFiles.filter(f=>f.startsWith('ember-campus/tiled-r277/')).length},null,2));
