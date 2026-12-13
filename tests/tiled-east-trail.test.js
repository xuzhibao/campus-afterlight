import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {makeEastTrail} from '../src/ember/tiled-look-east-trail.js';
import {worldFromPixel,pixelFromWorld,TILED_BOUNDS,WALK,SLOW,BLOCKED} from '../src/ember/tiled-campus.js';
import {makeEastVerge} from '../src/ember/tiled-look-east-verge.js';
import {makeSouthVerge} from '../src/ember/tiled-look-south-verge.js';

const mesh=makeEastTrail(worldFromPixel,'art/ground-oblique.png');
test('footpath folds over the six empty texels while leaving both original reed prints untouched',()=>{
  const mask=new Uint8Array(6*(3808-1104));
  for(let i=0;i<mesh.idx.length;i+=3){
    const tri=[0,1,2].map(j=>{
      const k=mesh.idx[i+j]*3,[x,y]=pixelFromWorld(mesh.pos[k],mesh.pos[k+2]);
      assert.ok(x>=2745.999&&x<=2752.001&&y>=1103.999&&y<=3808.001);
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
  const north=mask.subarray(0,6*(2560-1104)),south=mask.subarray(north.length);
  assert.equal(north.reduce((a,b)=>a+b),8665);
  assert.equal(createHash('sha256').update(north).digest('hex'),'d11dc16407922060576952ab4558f047378e9472d928422026d32421f89c82e9');
  assert.equal(south.reduce((a,b)=>a+b),7488);
});

test('only shallow angled ground rides on the last traffic column, leaving row 34 slow and the bank blocked',()=>{
  const grid=JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/r277-world.json',import.meta.url))).navigation.cells;
  for(let j=34;j<119;j++)assert.deepEqual(grid.slice(j*88+85,j*88+88),[j===34||j===93?SLOW:WALK,BLOCKED,BLOCKED]);
  assert.equal(grid[119*88+85],BLOCKED);
  assert.equal(mesh.tiledView,'angled');
  assert.equal(mesh.tiledCastShadow,false);
  assert.equal(mesh.tiledAsset,'art/ground-oblique.png');
  assert.ok(!('nav' in mesh||'id' in mesh||'entrance' in mesh||'tiledSignal' in mesh));
  assert.ok(mesh.normal.every((v,i)=>Number.isFinite(v)&&(i%3!==1||v>.8)));
  const join=worldFromPixel(2752,2560)[1];
  assert.ok(mesh.pos.every((v,i)=>i%3!==1||(v>3&&v<(mesh.pos[i+1]<join+.001?3.067:3.075))));
  assert.ok(mesh.uv.every((v,i)=>i%2?v*3840>=1103.999&&v*3840<=3808.001:v*2816>=2733&&v*2816<2746));
  assert.ok(mesh.idx.length/3<2600);
});

test('the return follows the actual adjoining banks through the east-to-south corner',()=>{
  const [x,lo]=worldFromPixel(2752,2560),[,hi]=worldFromPixel(2752,3808);
  const edge=(g)=>{
    const points=new Map();
    for(let i=0;i<g.pos.length;i+=3){
      const [u,h,z]=g.pos.subarray(i,i+3);
      if(Math.abs(u-x)<.0001&&z>=lo-.0001&&z<=hi+.0001)points.set(z,h);
    }
    return [...points].sort(([a],[b])=>a-b);
  };
  const lip=edge(mesh),bank=edge(makeEastVerge(TILED_BOUNDS)[0]),garden=edge(makeSouthVerge(TILED_BOUNDS)[0]);
  assert.equal(bank.length,8);
  assert.equal(garden.length,27);
  assert.deepEqual(bank.at(-1),garden[0]);
  assert.deepEqual(lip.find(([z])=>z===garden[0][0]),garden[0]);
  // The shoulder has more stations than the verge. Compare the whole
  // piecewise line, not just the vertices that happen to be shared.
  const grade=(line,[z,h])=>{
    const i=Math.max(1,line.findIndex(([s])=>s>=z));
    const [a,l]=line[i-1],[b,r]=line[i];
    assert.ok(Math.abs(l+(r-l)*(z-a)/(b-a)-h)<.00001);
  };
  const rim=[...bank,...garden.slice(1)];
  for(const point of rim)grade(lip,point);
  for(const point of lip)if(point[0]>=rim[0][0]&&point[0]<=rim.at(-1)[0])grade(rim,point);
});
