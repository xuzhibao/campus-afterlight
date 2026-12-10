import test from 'node:test';
import assert from 'node:assert/strict';
import {containedMapPoint} from '../src/ember/tiled-tactical-map.js';
import {TACTICAL_POINT_ICONS} from '../src/ember/tiled-tactical-icons.js';

test('tactical map projects the painted northern reference, not the letterboxed canvas',()=>{
 const rect={left:21,top:40,width:512,height:384};
 const pt=(x,y)=>containedMapPoint(rect,2816,3840,x,y);
 assert.deepEqual(pt(277,232),[1408,1920]);
 assert.deepEqual(pt(136.2,40),[0,0]);
 assert.equal(pt(136.199,40),null);
 assert.equal(pt(417.8,40),null);
 assert.equal(pt(277,424),null);
 assert.equal(pt(277,39.999),null);
});
test('narrow frame preserves all canonical anchors and independently clips upper and lower margins',()=>{
 const rect={left:12,top:18,width:176,height:320};
 const w=2816,h=3840;
 const point=(x,y)=>containedMapPoint(rect,w,h,x,y);
 for(const [x,y] of [[336,2896],[2032,944],[1424,3024],[880,2992],[368,3248],[720,1104]]) {
   assert.deepEqual(point(12+x/16,58+y/16),[x,y]);
 }
 assert.equal(point(50,57.999),null);
 assert.equal(point(50,298),null);
 assert.equal(containedMapPoint({left:0,top:0,width:0,height:100},w,h,0,15),null);
});
test('role graphics do not replace the six original native button names',()=>{
 assert.deepEqual(Object.keys(TACTICAL_POINT_ICONS).map(Number),[351,352,353,354,355,356]);
 assert.ok(Object.values(TACTICAL_POINT_ICONS).every(icon=>icon.includes('aria-hidden="true"')&&!/<(?:title|desc)\b/.test(icon)));
 assert.equal(new Set(Object.values(TACTICAL_POINT_ICONS)).size,6);
});
