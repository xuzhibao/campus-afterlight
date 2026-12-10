import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const entry=new URL(process.argv[2]??'http://127.0.0.1:4173/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(entry.hostname)&&!entry.search);
const dir=resolve(process.argv[3]??'output/r277-relay-dispatch');await mkdir(dir,{recursive:true});
const pw=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const browser=await (pw.chromium??pw.default.chromium).launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:process.env.EMBER_SWIFTSHADER?
 ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const ctx=await browser.newContext({viewport:{width:1160,height:690},locale:'zh-CN'});
const store='ember-campus-r277-v1',legacy='ember-campus-project-v1';
const p=await ctx.newPage(),errors=[],chunks=new Set();
p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{const pathname=new URL(r.url()).pathname;if(/\/assets\/main-[^/]+\.js$/.test(pathname))chunks.add(pathname);});
const shot=async name=>{const b=await p.screenshot({path:resolve(dir,name+'.png'),timeout:60000});return createHash('sha256').update(b).digest('hex');};
const press=async k=>{await p.locator('#world').focus();await p.keyboard.press(k);};
const click=async sel=>{const b=p.locator(sel);await b.waitFor({state:'visible'});assert.ok(await b.evaluate(el=>{const r=el.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !el.disabled&&(h===el||el.contains(h));}),sel);await b.click();};
const save=async()=>{await press('Escape');await click('#pm-save');return snap();};
const snap=()=>p.evaluate(({store,legacy})=>{const s=JSON.parse(localStorage.getItem(store));return {debug:typeof window.EMBER,mapId:s?.mapId,hero:[s?.player.x,s?.player.z],metres:s?.player.meters,order:s?.relayDispatch??null,note:s?.fieldNote??null,grid:s?.gridService??null,old:localStorage.getItem(legacy),receiptCount:s?.logs.filter(x=>x.text==='西巡 01：余白已回所，中继巡检回执归档。').length,issuedCount:s?.logs.filter(x=>x.text==='西巡 01：余白领单，复核西侧旧中继。').length,otherKeys:Object.keys(localStorage).sort()};},{store,legacy});
const boot=()=>p.locator('#loading').waitFor({state:'hidden',timeout:150000});
const R={scope:'Isolated empty profile; normal title, user controls and slot. Read-only snapshot inspection after real save. No game debug API.'};
try{
 await p.goto(entry.href,{waitUntil:'domcontentloaded'});await boot();await click('#btn-newgame');R.base=await snap();assert.equal(R.base.debug,'undefined');assert.equal(R.base.order,null);
 await press('m');await p.locator('[data-relay-report][data-phase=waiting]').waitFor();assert.equal(await p.locator('[data-tactical-point]').count(),6);
 await click('[data-relay-dispatch]');await p.locator('[data-relay-report][data-phase=outbound]').waitFor();assert.ok(await p.locator('[data-relay-dispatch]').isDisabled());R.accepted=await snap();
 await press('Escape');await p.keyboard.down('d');await p.waitForTimeout(1300);await p.keyboard.up('d');R.mid=await save();assert.ok(R.mid.metres>0);assert.ok(R.mid.order.tick>0);assert.equal(R.mid.receiptCount,0);assert.equal(R.mid.issuedCount,1);
 await p.reload({waitUntil:'domcontentloaded'});await boot();R.atTitle=await snap();await p.waitForTimeout(400);assert.equal((await snap()).order.tick,R.atTitle.order.tick);
 await click('#btn-continue');await press('m');await p.locator('[data-relay-report]').waitFor();assert.ok(await p.locator('[data-relay-dispatch]').isDisabled());R.resumed=await snap();assert.ok(R.resumed.order.tick>=R.mid.order.tick);assert.equal(R.resumed.order.id,R.mid.order.id);
 await p.locator('[data-relay-report][data-phase=inspect]').waitFor({timeout:55000});R.inspect=await shot('01-west-relay-inspection');
 await p.locator('[data-relay-report][data-phase=homebound]').waitFor({timeout:40000});R.returnLabel=await p.locator('[data-relay-report]').innerText();
 await p.locator('[data-relay-report][data-phase=filed]').waitFor({timeout:55000});R.filed=await shot('02-west-relay-receipt');assert.ok(await p.locator('[data-relay-dispatch]').isDisabled());await press('Escape');R.end=await save();
 assert.equal(R.end.receiptCount,1);assert.equal(R.end.issuedCount,1);assert.equal(R.end.old,R.base.old);assert.equal(R.end.note,null);assert.equal(R.end.grid,null);
 await p.reload({waitUntil:'domcontentloaded'});await boot();await click('#btn-continue');await press('m');await p.locator('[data-relay-report][data-phase=filed]').waitFor();
 R.reopened=await snap();assert.deepEqual(R.end.order,R.reopened.order);assert.equal(R.reopened.receiptCount,1);assert.equal(R.reopened.issuedCount,1);
 assert.deepEqual(errors,[]);R.entry=[...chunks];assert.equal(R.entry.length,1);R.ok=true;
}finally{await writeFile(resolve(dir,'dispatch-browser.json'),JSON.stringify(R,null,2)+'\n');await ctx.close();await browser.close();}
console.log(JSON.stringify({ok:R.ok,entry:R.entry,mid:R.mid.order.tick,end:R.end.order.tick,walk:R.mid.metres},null,2));
