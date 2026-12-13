import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {makeEastTrail} from '../src/ember/tiled-look-east-trail.js';
import {worldFromPixel,pixelFromWorld,WALK,SLOW,BLOCKED} from '../src/ember/tiled-campus.js';

const mesh=makeEastTrail(worldFromPixel,'art/ground-oblique.png');
test('footpath folds over the six empty texels while leaving both original reed prints untouched',()=>{
  const mask=new Uint8Array(6*(2560-1104));
  for(let i=0;i<mesh.idx.length;i+=3){
    const tri=[0,1,2].map(j=>{
      const k=mesh.idx[i+j]*3,[x,y]=pixelFromWorld(mesh.pos[k],mesh.pos[k+2]);
      assert.ok(x>=2745.999&&x<=2752.001&&y>=1103.999&&y<=2560.001);
      return [x,y];
    });
    const rows=tri.map(p=>p[1]);
    for(let y=Math.ceil(Math.min(...rows)-.5);y<Math.max(...rows);y++){
      for(let x=2746;x<2752;x++){
        if(tri.every(([a,b],j)=>{
          const [c,d]=tri[(j+1)%3];
          return (x+.5-a)*(d-b)-(y+.5-b)*(c-a)>=-.0001;
        }))mask[(y-1104)*6+x-2746]=1;
      }
    }
  }
  // Row-major mask of RGB 26/37/39 from both native R277 atlases.
  assert.equal(mask.reduce((a,b)=>a+b),8665);
  assert.equal(createHash('sha256').update(mask).digest('hex'),'d11dc16407922060576952ab4558f047378e9472d928422026d32421f89c82e9');
});

test('only shallow angled ground rides on the last traffic column, leaving row 34 slow and the bank blocked',()=>{
  const grid=JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url))).navigation.cells;
  for(let j=34;j<80;j++)assert.deepEqual(grid.slice(j*88+85,j*88+88),[j===34?SLOW:WALK,BLOCKED,BLOCKED]);
  assert.equal(mesh.tiledView,'angled');
  assert.equal(mesh.tiledCastShadow,false);
  assert.equal(mesh.tiledAsset,'art/ground-oblique.png');
  assert.ok(!('nav' in mesh||'id' in mesh||'entrance' in mesh||'tiledSignal' in mesh));
  assert.ok(mesh.normal.every((v,i)=>Number.isFinite(v)&&(i%3!==1||v>.8)));
  assert.ok(mesh.pos.every((v,i)=>i%3!==1||(v>3&&v<3.067)));
  assert.ok(mesh.uv.every((v,i)=>i%2?v*3840>=1103.999&&v*3840<=2560.001:v*2816>=2733&&v*2816<2746));
  assert.ok(mesh.idx.length/3<1500);
});
