import test from 'node:test';
import assert from 'node:assert/strict';
import {watchFront,watchTitleKeys} from '../src/ember/watch-front.js';
import {SURVIVOR_CLASSES} from '../src/ember/pz-survival.js';

const field={site:'西侧指挥所',classes:Object.values(SURVIVOR_CLASSES),day:7,diff:'standard',sClass:'medic'};
function titleRegions(source){
 const stack=[];
 const fields=[];
 for(const [tag,name] of source.matchAll(/<\/?(div|button|h2|p)\b[^>]*>/g)){
  if(tag.startsWith('</')){
   assert.equal(stack.pop().name,name);
   continue;
  }
  const layer={name,cls:tag.match(/class="([^"]+)"/)?.[1]};
  fields.push({tag,layer,under:stack.map(s=>s.cls)});
  stack.push(layer);
 }
 assert.equal(stack.length,0);
 return fields;
}

for(const north of [false,true])test((north?'北楼':'西巡')+'：工单正文和可卷动内容不包含开始、继续及设置',()=>{
 for(const hasSave of [false,true]){
  const fields=titleRegions(watchFront({...field,north,hasSave,northSaved:hasSave}));
  const sheet=fields.filter(f=>f.under.includes('watch-sheet'));
  const buttons=fields.filter(f=>f.layer.name==='button');
  assert.equal(sheet.filter(f=>f.layer.cls==='watch-brief').length,1);
  assert.equal(sheet.filter(f=>f.layer.cls==='north-roll').length,north?1:0);
  assert.equal(sheet.filter(f=>f.tag.includes('data-diff=')).length,north?0:2);
  assert.equal(sheet.filter(f=>f.tag.includes('data-sclass=')).length,north?0:field.classes.length);
  const entries=buttons.filter(f=>f.under.includes('watch-start'));
  assert.equal(entries.length,hasSave?2:1);
  assert.equal(entries.filter(f=>f.layer.cls==='lead').length,1);
  assert.ok(entries[0].tag.includes(hasSave?'btn-continue':'btn-newgame'));
  const controls=buttons.filter(f=>f.tag.includes('id="btn-'));
  assert.equal(controls.length,hasSave?4:3);
  assert.ok(controls.every(f=>!f.under.includes('watch-sheet')));
 }
});

test('放大字体后，键盘可从可卷动工单正反向移至相邻控件',t=>{
 const sheet={getClientRects:()=>[{}]};
 const button={getClientRects:()=>[{}],focus:()=>assert.fail('焦点应由浏览器移至相邻项')};
 const title={querySelectorAll:q=>q.includes('.watch-sheet:focus')?[button,sheet,button]:[button,button]};
 const hidden={classList:{contains:()=>true}};
 const original=globalThis.document;
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
 globalThis.document={activeElement:sheet};
 for(const shiftKey of [false,true])
  watchTitleKeys({code:'Tab',shiftKey,preventDefault:()=>assert.fail('工单位于焦点序列中段')},title,hidden,hidden);
});
