import { tileToWorld } from '../world/grid.js';
import { abandonDistrictHaul, beginDistrictHaul, districtDayRemaining, districtEstimate, districtReport, districtRouteNames, districtRouteTiming, manifestText, RESOURCE_NAMES } from '../campus/district.js';
import { CARRY_LOAD, SITE_DEFS, districtCargo } from '../campus/district-stock.js';

export function createDistrictPanel(root,{state,grid,iso,placement,toast,getSelectedId,cancelTargeting}) {
  if(!grid.district) return null;
  const card=document.createElement('details');
  card.className='district-panel';
  const summary=document.createElement('summary');
  summary.textContent='南校区外勤搜集';
  const intro=document.createElement('p');
  intro.textContent='选队员搜集。每趟最多 '+CARRY_LOAD+' 件，带回避难所才入库。';
  const status=document.createElement('p');
  status.className='district-status';
  const last=document.createElement('p');
  last.className='district-last';
  const recallLabel=document.createElement('label');
  recallLabel.className='district-policy';
  const recall=document.createElement('input');
  recall.type='checkbox';
  recallLabel.append(recall,' 入夜未搜完就撤回');
  recallLabel.title='撤回时会走最短路线，不会立即脱离夜间危险。';
  recall.addEventListener('change',update);
  card.append(summary,intro,recallLabel,status);
  const rows=[];

  const action=(label,fn)=>{
    const b=document.createElement('button');
    b.type='button';
    b.className='hud-btn';
    b.textContent=label;
    b.addEventListener('click',fn);
    return b;
  };
  for(const [id,site] of Object.entries(grid.district.locations)){
    const row=document.createElement('div');
    row.className='district-row';
    const name=document.createElement('strong');
    name.textContent=site.name;
    const caption=document.createElement('p');
    const recovery=document.createElement('p');
    recovery.className='district-route-note';
    recovery.hidden=true;
    let route=null;
    if(site.northVia){
      const label=document.createElement('label');
      label.className='district-policy district-route';
      route=document.createElement('select');
      route.setAttribute('aria-label',site.name+'去程路线');
      for(const [key,title] of Object.entries(districtRouteNames)){
        const opt=document.createElement('option');opt.value=key;opt.textContent=title;route.append(opt);
      }
      label.append('去程',route);
      route.addEventListener('change',update);
      const description=document.createElement('p');
      description.className='district-route-note';
      description.textContent='绕北街会从维修库北侧接近，不保证安全。返程走最短路线。';
      row.append(name,label,description);
    }else row.append(name);
    let load=null;
    if(Object.keys(SITE_DEFS[id]).length>1){
      const label=document.createElement('label');
      label.className='district-policy district-route';
      load=document.createElement('select');
      load.setAttribute('aria-label',site.name+'搜集目标');
      for(const [key,title] of [['','混合搜集'],...Object.keys(SITE_DEFS[id]).map(k=>[k,'只拿'+RESOURCE_NAMES[k]])]){
        const opt=document.createElement('option');opt.value=key;opt.textContent=title;load.append(opt);
      }
      label.append('装载',load);load.addEventListener('change',update);row.append(label);
    }
    const buttons=document.createElement('div');
    buttons.className='squad-actions';
    const go=action('搜集'+site.name,()=>{
      placement.cancel();cancelTargeting();
      const r=beginDistrictHaul(state,grid,getSelectedId(),id,{duskRecall:recall.checked,routeId:route?.value??'fast',target:load?.value||null});
      if(!r.ok) toast(r.why,'warn');
      update();
    });
    const locate=action('查看'+site.name,()=>{
      const {x,z}=tileToWorld(site.point.x,site.point.z);
      iso.focus(x,z);
    });
    buttons.append(go,locate);
    if(site.northVia) buttons.append(action('查看北街',()=>{
      const {x,z}=tileToWorld(site.northVia.x,site.northVia.z);iso.focus(x,z);
    }));
    let locateRecovery=null;
    if(id==='depot'){
      locateRecovery=action('查看废料回收站',()=>{
        const factory=state.buildings.find(b=>b.defId==='scavenger'&&b.hp>0);
        if(!factory)return;
        const {x,z}=tileToWorld(factory.x+(factory.w-1)/2,factory.z+(factory.h-1)/2);
        iso.focus(x,z);
      });
      locateRecovery.hidden=true;
      buttons.append(locateRecovery);
    }
    row.append(caption,recovery,buttons);
    card.append(row);
    rows.push({id,caption,recovery,locateRecovery,go,route,load});
  }
  const abort=action('提前回营',()=>{
    const r=abandonDistrictHaul(state,grid);
    if(!r.ok) toast(r.why,'warn');
    update();
  });
  card.append(abort,last);
  root.append(card);
  let routeKey='', estimates=new Map();
  function set(el,value){if(el.textContent!==value)el.textContent=value;}
  function update(){
    if(!card.open)return;
    const d=districtReport(state), h=d.haul, selected=getSelectedId();
    const s=state.survivors.find(p=>p.id===selected);
    const f=s?.field;
    const key=[selected,s?.buildingId,f?.x,f?.z,f?.next?.x,f?.next?.z,state.phase,
      grid.campusNavigationVersion??0,state.evacuation?.carrierId,state.evacuation?.escortId,...rows.map(r=>r.route?.value)].join(':');
    if(!h && routeKey!==key){
      estimates=new Map(rows.map(({id,route})=>[id,districtEstimate(state,grid,selected,id,route?.value)]));
      routeKey=key;
    }
    recall.disabled=!!h||!!state.gameOver;
    if(!h){
      set(status,!s?'先选一名队员。':state.phase==='day'?'距离入夜 '+districtDayRemaining(state)+' 秒。':recall.checked?'已经入夜；取消日间限制才可出发。':'现在是夜晚，搜集会更慢，南街可能出现尸群。');
    }else{
      const site=grid.district.locations[h.siteId];
      const carrier=state.survivors.find(p=>p.id===h.id);
      const label=h.phase==='back'?(carrier?.field?.blocked?'返程受阻，仍携带 ':'携带 ')+manifestText(h.cargo)+(carrier?.field?.blocked?'':' 返回避难所')
        : h.phase==='waiting'?'找不到返程，正在等道路打通'
        : h.duskRecall&&state.phase==='night'?'入夜撤回，正在寻找返程路线'
        : carrier?.field?.blocked?'去路受阻，等待通路'
        : h.progress>0?'搜集中 '+Math.floor(h.progress*100)+'%':h.routeId==='north'?'绕北街前往'+site.name:'前往'+site.name;
      set(status,'#'+h.id+' · '+label+(h.duskRecall&&state.phase==='day'&&h.phase==='out'?'｜入夜未搜完就撤回':''));
    }
    for(const row of rows){
      const inventory=manifestText(d.stock[row.id]);
      const estimate=districtRouteTiming(state,estimates.get(row.id));
      let warning='';
      if(state.phase==='day'&&estimate&&!estimate.returnsByDusk){
        warning=estimate.completesSearchByDusk?'；天黑前搜完，摸黑返程'
          :recall.checked?'；天黑前搜不完，预计空手撤回':'；入夜后才能搜完';
      }
      const eta=!h&&estimate
        ? '｜'+(recall.checked&&state.phase==='day'&&!estimate.completesSearchByDusk?'若继续，':'')+'往返约 '+estimate.seconds+' 秒'+warning:'';
      const stock=d.stock[row.id];
      const target=row.load?.value||null;
      const cargo=manifestText(districtCargo(stock,target));
      if(row.load){
        for(const opt of row.load.options){
          const n=opt.value?stock[opt.value]:null;
          if(opt.value){
            opt.disabled=!(n>0);
            set(opt,'只拿'+RESOURCE_NAMES[opt.value]+(n>0?'（剩 '+n+'）':'（已搜尽）'));
          }
        }
        row.load.disabled=!!h||!!state.gameOver||!inventory;
      }
      const missingTarget=target&&!cargo ? RESOURCE_NAMES[target]+'已搜尽' : '';
      set(row.caption,inventory?'剩余 '+inventory+(!h?(cargo?'｜本趟 '+cargo:'｜'+missingTarget+'，请选择其他装载目标'):'')+(cargo?eta:''):'已搜尽');
      const metalDepleted=row.id==='depot'&&!(stock.metal>0)&&!h&&!state.gameOver;
      const recycler=metalDepleted&&state.buildings.some(b=>b.defId==='scavenger'&&b.hp>0);
      row.recovery.hidden=!metalDepleted;
      if(metalDepleted)set(row.recovery,recycler?'这里已无金属。还需要金属的话，可给废料回收站安排工人。':'这里已无金属。还需要金属的话，可在废墟旁建废料回收站并安排工人。');
      if(row.locateRecovery)row.locateRecovery.hidden=!recycler;
      if(row.route)row.route.disabled=!!h||!!state.gameOver;
      const blocked=state.gameOver?'本局已结束。':h?'已有一趟外勤任务。':!cargo?(missingTarget||'此处补给已搜尽。'):!s?'先选一名外勤队员。':!estimate?'所选队员没有可用路线。':(recall.checked&&state.phase==='night')?'日间限制已开启，天亮后才能出发。':'';
      row.go.disabled=!!blocked;
      if(row.go.title!==blocked)row.go.title=blocked;
    }
    abort.hidden=h?.phase!=='out';
    set(last,d.last??'');
  }
  card.addEventListener('toggle',update);
  return {update};
}
