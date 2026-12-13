import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Exercise the installed canvas listeners without booting a renderer or opening a save.
const source = readFileSync(new URL('../src/ember/app.js', import.meta.url), 'utf8');
const setup = source.slice(source.indexOf('function setupWorld(){'), source.indexOf('\nfunction keyDown('));
function canvasInput() {
  const noop = () => {};
  const canvas = {focus:noop, addEventListener:noop, setPointerCapture:noop, hasPointerCapture:()=>false};
  const ui = {keys:new Set(), path:[]}, menus = [], walks = [];
  let time = 1000;
  runInNewContext(setup + '\nsetupWorld();', {
    $:()=>canvas, ui, ready:true, state:{player:{x:0,z:0}}, tiledWorld:null, field:null,
    rig:{ground:(x,y)=>[x,0,y], pan:noop, update:noop, pitch:0.5, yaw:0},
    performance:{now:()=>time}, casualtyModal:()=>false, syncViewButtons:noop, closeMenu:noop, hideTooltip:noop,
    pickWorld:(x,y)=>({kind:'ground',pos:[x,0,y]}),moveTo:(x,y)=>walks.push([x,y]),
    worldMenu:e=>menus.push([e.clientX,e.clientY]),
  });
  const event = (button, y=318, pointerType='mouse') => ({pointerId:1,pointerType,button,clientX:504,clientY:y});
  const down = (button,type)=>canvas.onpointerdown(event(button,318,type));
  const up = (button,type)=>canvas.onpointerup(event(button,318,type));
  const move = (amount,type)=>canvas.onpointermove(event(-1,318-amount,type));
  const menu = ()=>{
    let prevented=false;
    canvas.oncontextmenu({...event(2),preventDefault:()=>{prevented=true;}});
    assert.equal(prevented,true);
  };
  const right = ()=>{down(2);menu();up(2);};
  return {down,move,up,menu,right,canvas,ui,menus,walks,wait:ms=>{time+=ms;}};
}

test('after orbit or pan, the next right press opens a menu before pointerup',()=>{
  for (const button of [1,0]) {
    const p=canvasInput();
    p.down(button);p.move(49);p.up(button);
    p.right();
    assert.deepEqual(p.menus,[[504,318]]);
    assert.deepEqual(p.walks,[]);
  }
});
test('a moving gesture and its late context menu stay inert, including touch pan',()=>{
  for(const [button,type] of [[1,'mouse'],[0,'mouse'],[0,'touch']]){
    for(const late of [false,true]){
      const p=canvasInput();
      p.down(button,type);p.move(7,type);
      if(late)p.up(button,type);
      p.menu();
      if(!late)p.up(button,type);
      assert.deepEqual(p.menus,[]);
      assert.deepEqual(p.walks,[]);
      p.right();
      assert.equal(p.menus.length,1);
    }
  }
});
test('late release context menu works for a tap but stays closed for a held right press',()=>{
  for (const ms of [30,240]) {
    const p=canvasInput();
    p.down(2);p.wait(ms);p.up(2);p.menu();
    assert.equal(p.menus.length,ms===30?1:0);
    p.right();
    assert.equal(p.menus.length,ms===30?2:1);
  }
});
test('primary tap still moves once, cancelled orbit leaves no stale suppression',()=>{
  const p=canvasInput();
  p.down(0);p.move(6);p.up(0);
  p.down(1);p.move(49);p.canvas.onpointercancel();
  p.right();
  assert.deepEqual(p.walks,[[504,318]]);
  assert.equal(p.menus.length,1);
});
