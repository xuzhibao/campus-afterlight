import {CAMPUS_PLAY} from './edition.js';
import {northTab,northBriefing} from './north-watch-ui.js';
// Original punch-card insignia engraved directly at 20 px.
const badges = {
 medic:'M6 4V2h8v2h3v2h2v11H1V6h2V4zm2 0v2h4V4zm1 3v3H6v2h3v3h2v-3h3v-2h-3V7z',
 mechanic:'M12 1h4l-4 4v2h2l4-4v5h-1v2h-2v1h-4l-6 7H2v-3l7-7V4h1V2h2zM4 14v2h2v-2z',
 athlete:'M6 4h2l1 3h3V5h2l1 5 4 3v2H8l-7-4 1-2 5 1zm-5 9 7 4h11v2H7l-6-4zM0 3h5v1H0zm1 3h4v1H1z',
 signal:'M1 10h2v4H1zm4-3h2v10H5zm4-5h2v17H9zm4 4h2v11h-2zm4 4h2v3h-2z',
};
const stamp=id=>`<svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="currentColor" shape-rendering="crispEdges"><path fill-rule="evenodd" d="${badges[id]}"/></svg>`;
const specialty={
 medic:'急救 +2 级 · 恐慌加快 25%',
 mechanic:'木工 +2 级 · 制作加快 · 脚步更响',
 athlete:'潜行 +1 级 · 移速 +10% · 易渴',
};
export function watchFront({site,hasSave,legacyFound,classes,diff,sClass,day,fallen,north=false,northSaved=false}){
 const difficulties=[['standard','标准生存','第三次重伤终止值守'],['hardcore','硬核拟真','一次重伤即阵亡']];
 return `<div class="watch-layout">
  <section class="watch-print">
   <canvas width="384" height="320" aria-hidden="true"></canvas>
   <div class="watch-imprint"><div class="watch-station">${stamp('signal')} 校园广播站 <i></i> 南区</div>
    <h1 id="cover-title">余烬校园</h1><div lang="en" class="watch-en">EMBER CAMPUS</div>
   </div>
   ${northTab(north,northSaved)}
   <div class="watch-caption"><small>${north?'支线':'第一章'}</small><strong>${north?'北楼归灯':'孤岛残响'}</strong><span>${hasSave?'首班起点':'封锁第 07 日'}　/　${site}</span></div>
  </section>
  <section class="watch-desk" aria-label="值守登记">
   <div class="watch-folio">
    ${north?northBriefing(hasSave,day,fallen):`<div class="watch-mast"><b>值守登记簿</b><span>${hasSave?'存档 · 第 '+String(day).padStart(2,'0')+' 日'+(fallen?' · 阵亡':''):'南区 · 首班'}</span></div>
    <div class="watch-sheet">
    <p class="watch-brief">西侧旧中继压着一张巡检条。抄下它，去西看台取补给，再回中继接通值守台。</p>
    <h2>新档难度</h2>
    <div class="watch-difficulty" role="group" aria-label="新档难度">${difficulties.map(([id,name,note])=>`<button data-diff="${id}" aria-pressed="${diff===id}"><b>${name}</b><small>${note}</small></button>`).join('')}</div>
    <h2>新档身份</h2>
    <div class="watch-roster" role="group" aria-label="新档身份">${classes.map(c=>`<button data-sclass="${c.id}" aria-pressed="${sClass===c.id}">${stamp(c.id)}<span><b>${c.name}</b><small>${specialty[c.id]}</small></span></button>`).join('')}</div>
    </div>
    <div class="watch-start">${hasSave?'<button id="btn-continue" class="lead">继续求生档案</button>':''}<button id="btn-newgame" class="${hasSave?'':'lead'}">开始新游戏</button></div>
    <div class="watch-foot"><button id="btn-start-opt">画面与音频设置</button>${!CAMPUS_PLAY&&legacyFound?'<button id="btn-legacy-campus">打开旧版校园档案</button>':'<span>WASD 移动　E 交互</span>'}</div>`}
   </div>
  </section>
 </div>`;
}

// The cover is modal. A held world key must not consume an item or move an order
// under the book; settings and the existing “replace archive” dialog take priority.
export function watchTitleKeys(e,title,settings,dialog,closeSettings){
 const modal=!dialog.classList.contains('hidden')?dialog:!settings.classList.contains('hidden')?settings:title;
 if(e.code==='KeyN'&&modal===title&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
  e.preventDefault();if(!e.repeat)title.querySelector('#btn-north-watch')?.click();
 }else if(e.code==='Escape'){
  e.preventDefault();if(e.repeat)return;
  if(modal===settings)closeSettings(settings);
  if(modal===dialog){dialog.classList.add('hidden');title.querySelector('#btn-newgame')?.focus();}
 }else if(e.code==='Tab'){
  const fields=[...modal.querySelectorAll('button:not(:disabled),input:not(:disabled),select,summary,.watch-sheet:focus')].filter(el=>el.getClientRects().length);
  const i=fields.indexOf(document.activeElement);
  if(fields.length&&(i<0||(e.shiftKey?i===0:i===fields.length-1))){
   e.preventDefault();fields[e.shiftKey?fields.length-1:0].focus();
  }
 }else if(e.repeat&&['Space','Enter','NumpadEnter'].includes(e.code))e.preventDefault();
}
