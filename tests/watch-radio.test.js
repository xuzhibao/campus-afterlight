import test from 'node:test';
import assert from 'node:assert/strict';
import {watchRadio} from '../src/ember/watch-radio.js';

function station(t){
 const banner={hidden:false,textContent:'',className:''};
 const status={textContent:'本站值守中'};
 let inField=true;
 const title={classList:{contains:name=>name==='hidden'&&inField}};
 const sounds=[];
 t.mock.timers.enable({apis:['setTimeout']});
 const radio=watchRadio(banner,status,title,ok=>sounds.push(ok));
 const returnToTitle=()=>{radio.retire();inField=false;};
 return {radio,banner,status,sounds,returnToTitle,resume:()=>{inField=true;}};
}

test('立即保存后回封面：首帧撤下现场通讯，与下一次回场的计时分离',t=>{
 const {radio,banner,status,sounds,returnToTitle,resume}=station(t);
 const saved='已保存到此浏览器';
 radio.show(saved);
 assert.deepEqual(banner,{hidden:false,textContent:saved,className:'show'});
 assert.equal(status.textContent,saved);
 t.mock.timers.tick(150);
 returnToTitle();
 assert.deepEqual(banner,{hidden:true,textContent:'',className:''});
 assert.equal(status.textContent,'');
 radio.show('西巡回单已收到');
 assert.deepEqual(banner,{hidden:true,textContent:'',className:''});
 assert.deepEqual(sounds,[true]);
 resume();
 radio.show('枢纽失守！',true);
 t.mock.timers.tick(3150);
 assert.deepEqual(banner,{hidden:false,textContent:'枢纽失守！',className:'show error'});
 assert.deepEqual(sounds,[true,false]);
 t.mock.timers.tick(150);
 assert.equal(banner.className,'');
});

test('开局简报不留在续档按钮上；独立现场状态不改写',t=>{
 const {radio,banner,status,returnToTitle}=station(t);
 radio.show('先去旧中继');
 banner.className+=' west-brief';
 status.textContent='图书馆门前';
 returnToTitle();
 assert.equal(banner.className,'');
 assert.equal(banner.hidden,true);
 assert.equal(status.textContent,'图书馆门前');
});

test('封面上的读档失败仍显示，迟到的普通回报不能覆盖警示',t=>{
 const {radio,banner,sounds,returnToTitle}=station(t);
 returnToTitle();
 radio.show('值守簿无法读取',true);
 radio.show('巡察队回到值守台。');
 assert.deepEqual(banner,{hidden:false,textContent:'值守簿无法读取',className:'show error'});
 assert.deepEqual(sounds,[false]);
 t.mock.timers.tick(3300);
 assert.equal(banner.className,'');
});

test('即使电台条正淡出，切到标题也不保留底板和通讯文字',t=>{
 const {radio,banner,status,returnToTitle}=station(t);
 radio.show('巡察队已到');
 t.mock.timers.tick(3300);
 assert.equal(banner.className,'');
 assert.equal(banner.textContent,'巡察队已到');
 returnToTitle();
 assert.deepEqual(banner,{hidden:true,textContent:'',className:''});
 assert.equal(status.textContent,'');
});
