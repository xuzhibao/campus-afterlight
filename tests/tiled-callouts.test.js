import assert from 'node:assert/strict';
import test from 'node:test';
import {calloutSlot} from '../src/ember/tiled-callouts.js';

const compact={width:854,height:480};
const rack={left:72,right:335.84375,top:142,bottom:178};
const guide={left:200,right:582,top:36.8,bottom:111.2};
const quest={left:566,right:840,top:122,bottom:332.203};
const hero={left:421,right:433,top:225.5,bottom:250};
const separate=(a,b)=>a.right+4<=b.left||a.left>=b.right+4||a.bottom+4<=b.top||a.top>=b.bottom+4;

test('west relay: measured stamps fit around the camera, survivor and each other',()=>{
 const occupied=[rack,guide,quest,hero];
 const stamps=[
  {x:487.384,y:216.513,width:80.016,height:25.391,rank:6},
  {x:427,y:228.641,width:122.891,height:25.391,rank:5},
  {x:417.134,y:226.566,width:131.734,height:25.5,rank:3},
  {x:323.888,y:177.827,width:164.625,height:21.219,rank:2},
 ];
 const original=structuredClone(stamps);
 for(const stamp of stamps){
  const slot=calloutSlot(stamp,occupied,compact);
  assert.ok(slot);
  assert.ok(occupied.every(r=>separate(slot.box,r)));
  assert.ok(slot.box.left<stamp.x&&stamp.x<slot.box.right&&slot.box.bottom<=stamp.y);
  occupied.push(slot.box);
 }
 assert.deepEqual(stamps,original);
});

test('an unobstructed plate stays registered; an obstructed one cannot escape its own column',()=>{
 const v={x:529,y:177,width:165,height:21,rank:2};
 assert.deepEqual(calloutSlot(v,[],compact),{dx:0,dy:0,box:{left:446.5,right:611.5,top:156,bottom:177}});
 const moved=calloutSlot(v,[quest],compact);
 assert.equal(moved.box.right,quest.left-4);
 assert.equal(moved.dy,0);
 assert.equal(calloutSlot({...v,rank:0},[quest],compact),null);
 assert.equal(calloutSlot(v,[{left:200,right:700,top:80,bottom:250}],compact),null);
 assert.equal(calloutSlot({...v,x:20},[],compact),null);
});

test('free orbit past 270° keeps the survivor name clear of both relay and head',()=>{
 const relay={left:344.57,right:424.59,top:169.44,bottom:194.83};
 const stamp={x:427,y:228.64,width:122.89,height:25.39,rank:5};
 const occupied=[rack,guide,quest,hero,relay];
 const slot=calloutSlot(stamp,occupied,compact);
 assert.ok(slot);
 assert.ok(occupied.every(r=>separate(slot.box,r)));
 assert.equal(slot.box.bottom,relay.top-4);
 assert.equal(slot.dx,0);
 assert.equal(calloutSlot({...stamp,rank:2},occupied,compact),null);
});

test('the closed north link clears the compact bearing switch without losing its roof anchor',()=>{
 const tag={x:301.969,y:150.6875,width:119.625,height:25.391,rank:0,venue:'teaching-north'};
 const switches=[{left:76,right:254,top:112,bottom:146},{left:76,right:254,top:150,bottom:195}];
 const slot=calloutSlot(tag,switches,compact);
 assert.equal(slot.box.left,258);
 assert.equal(slot.dy,0);
 assert.ok(slot.dx>0&&slot.dx<=16&&slot.box.left<tag.x&&tag.x<slot.box.right);
 assert.equal(calloutSlot({...tag,x:290},switches,compact),null);
 assert.equal(calloutSlot({...tag,venue:null},switches,compact),null);
});
