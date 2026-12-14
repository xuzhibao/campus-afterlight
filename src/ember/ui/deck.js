import {FIXED_DT} from '../core/sim-engine.js';
import {convoyStatus} from './convoy.js';
import {clearanceStatus} from './clearance.js';
import {careReadout,towerReadout} from './beacon.js';
import {siteStatus} from './worksite.js';
import {RIVAL_START_TICK} from '../core/local-rival.js';
import {blueprintStats,findBlueprint,demolitionRefund} from '../core/blueprint-system.js';
import {pixelFromWorld} from '../tiled-campus.js';
import {get,element,key,stamp,write,visible,disable,pressed,quantity} from './primitives.js';

const position = unit => pixelFromWorld(unit.x,unit.z).map(Math.round).join(' · ');
const plates = {engineer:'engineer',vanguard:'vanguard',logistics:'logistics'};
const duties = {move:'行进',capture:'夺点',repair:'抢修',follow:'跟随',retreat:'撤回',attack_move:'迎击'};
const formats = {substation:'供电站',turret:'守路炮塔',relay:'中继节点',cover:'移动掩体'};
const shortcuts = ['Q','E','R','Shift'];

export function deck({factionId,units,hero,select,swap,build,quick,cast,pending}) {
  const hud = get('hud'), roster = get('roster');
  const hotkeys = get('action-grid').querySelectorAll('[data-build]');
  const options = [['bass','重低音破甲'],['high','高频连射'],['sustain','长音护盾']];
  let beat = 0;
  hud.dataset.faction = factionId;
  const portrait = 'hero_'+factionId;
  get('hero-status').append(stamp(portrait));
  for (const u of units()) {
    const button = key('',event => select([u.id],event.shiftKey));
    button.dataset.unitId = u.id;
    button.append(stamp(u.kind==='hero' ? portrait : plates[u.kind]),element('span',u.name),
      element('b'),element('i',undefined,'health'),element('i',undefined,'shield'));
    roster.append(button);
  }
  for (const item of hotkeys) item.onclick = () => build(item.dataset.build);
  get('enter-hero').onclick = swap;
  get('exit-hero').onclick = swap;
  get('squad-all').onclick = () => select(units().filter(u=>u.hp>0).map(u=>u.id));
  for (const item of get('squad-quickbar').querySelectorAll('[data-order]')) {
    item.onclick = () => quick(item.dataset.order);
  }
  for (const slot of shortcuts) {
    const item = key('',() => cast(slot));
    item.dataset.skill = slot;
    const skill = hero().skills[slot];
    const icon = {Q:'turret',E:'shield',R:skill.id==='resonance'?'sonic_wave':'power',Shift:'expedition'};
    item.append(element('kbd',slot),stamp(icon[slot]),element('span',skill.name),element('b'));
    get('skill-tray').append(item);
  }
  if (hero().skills.R.id==='resonance') {
    const preset = key(options[0][1],() => {
      beat = (beat+1)%options.length;
      write(preset,options[beat][1]);
    });
    preset.title = '切换战术节拍';
    preset.id = 'beat-preset';
    get('cadence').append(stamp('sonic_wave'),preset);
  } else {
    write(get('cadence'),'移动 · WASD　左键索敌');
  }
  const audio = () => ({rms:1,band:options[beat][0],beat:true});

  function project(frame,selected,zone,binding,placement) {
    const side = frame.factions[factionId], direct = side.controlMode==='hero';
    const ledger = side.resources;
    if (hud.dataset.controlMode!==side.controlMode) hud.dataset.controlMode=side.controlMode;
    const power = side.powerRate<1 ? 'overload' : ledger.powerProduced ? 'ok' : 'low';
    if (hud.dataset.powerState!==power) hud.dataset.powerState = power;
    visible(get('hero-deck'),direct);
    visible(get('hero-vignette'),direct);
    visible(get('macro-deck'),!direct);
    write(get('faction-name'),side.name);
    write(get('power'),quantity(ledger.powerUsed)+'/'+quantity(ledger.powerProduced));
    write(get('scrap'),quantity(ledger.scrap));
    write(get('rations'),ledger.rationsUsed+'/'+ledger.rationsCap);
    write(get('ember-core'),quantity(ledger.emberCore));
    write(get('pause'),frame.meta.paused ? '继续' : '暂停');
    pressed(get('pause'),frame.meta.paused);

    const {units:team,structures} = frame.entities;
    // Opening time is public. Once it lapses, show only contacts actually in
    // this seat's sight; neither the rival's orders nor its position are public.
    const signal = get('field-signal');
    const seconds = frame.meta.humanSeats ? 0 : Math.ceil((RIVAL_START_TICK-1-frame.meta.tick)*FIXED_DT);
    const contacts = Object.values(team).filter(u=>u.hp>0 && side.diplomacy[u.factionId]==='hostile').length;
    visible(signal,contacts>0 || seconds>0);
    signal.classList.toggle('contact',contacts>0);
    write(signal,contacts ? '视野接敌 '+contacts : seconds>0 ? '先手调度 '+seconds+'s' : '');
    signal.title = contacts ? '仅统计当前视野内的敌方单位。' : '对方巡逻队即将出发，点占领抢先接通广播。';
    for (const item of roster.children) {
      const unit = team[item.dataset.unitId];
      pressed(item,selected.includes(unit.id));
      disable(item,unit.hp<=0 ? '班组已撤离，请选择在场班组。' : '',unit.name+' · 点击选中，Shift 增选');
      const status = unit.hp<=0 ? '撤离' : unit.clearance ? '清障' :
        duties[unit.orders?.[0]?.order] ?? (unit.path.length ? '行进' : '待命');
      write(item.querySelector('b'),status+' '+Math.ceil(unit.hp));
      for (const [kind,value,max] of [['health',unit.hp,unit.maxHp],['shield',unit.shield,unit.maxShield]]) {
        const bar = item.querySelector('.'+kind);
        const fill = (max ? Math.max(0,Math.min(100,value*100/max)) : 0)+'%';
        if (bar.style.width!==fill) bar.style.width=fill;
      }
    }
    const structure = structures[selected[0]], first = team[selected[0]] ?? structure;
    const count = selected.length;
    const site = siteStatus(frame,factionId,selected);
    const focusSite=get('site-focus'), revoke=get('site-cancel');
    visible(focusSite,!!site);
    visible(revoke,!!site);
    write(get('site-progress'),site?.progress ?? '');
    write(get('site-rate'),site?.rate ?? '');
    write(get('site-eta'),site?.eta ?? '');
    write(get('site-refund'),site ? '退'+site.refund : '');
    const busy = pending(site?.site.id ?? structure?.id) ? '已接令，请等候回执。' :
      placement ? '请先落地施工或取消选址。' : '';
    disable(revoke,busy,site?.cancel);
    disable(focusSite,busy,site?.help);
    write(get('crew-name'),count>1 ? '混编 '+count+' 队' : first?.name ?? structure?.blueprint?.name ?? formats[structure?.kind] ?? '未选编组');
    const duty = structure ? (structure.retrofit ? '改装中' : structure.powered ? '通电' : '断链') :
      first?.clearance ? (first.clearance.approaching ? '赶赴' : '清障') :
      duties[first?.orders?.[0]?.order] ?? (first?.path.length ? '行进' : '待命');
    const convoy = convoyStatus(frame,factionId,zone,selected);
    const slip = get('convoy-signal');
    const card = direct || structure || site ? null : clearanceStatus(frame,factionId,selected);
    const focus = get('clear-focus'), clear = get('clear-road');
    const aid = careReadout(frame,factionId,count===1 ? first : null);
    const tower = !site && structure?.kind==='turret' ? towerReadout(structure) : '';
    visible(get('field-aid'),!site && Boolean(aid.field));
    write(get('field-aid'),aid.field);
    if (get('field-aid').title!==aid.help) get('field-aid').title=aid.help;
    visible(get('field-tower'),Boolean(tower));
    write(get('field-tower'),tower);
    const spotlight = Boolean(!aid.field && card && (card.engineerId || !convoy.text));
    visible(focus,spotlight);
    visible(clear,Boolean(card));
    visible(get('demolish'),!card && !site);
    write(focus.querySelector('span'),card?.label ?? '');
    write(focus.querySelector('b'),card?.site.salvageScrap ?? '');
    const locate = card ? '定位'+card.help+'楼顶遮挡时，切换正北观察。' : '';
    if (focus.title!==locate) focus.title = locate;
    disable(clear,placement ? '请先完成部署或取消建造。' : card?.reason,
      card ? card.help+'选中工程班组，按 C 清障。' : '');
    const priority = site || spotlight || aid.field || tower;
    visible(slip,Boolean(convoy.text) && !priority);
    visible(get('order-guide'),!convoy.text && !priority);
    write(slip.querySelector('span'),convoy.text);
    if (slip.title!==convoy.detail) slip.title=convoy.detail;
    write(get('crew-state'),frame.meta.paused ? '暂停' : site?.duty || convoy.duty || duty);
    write(get('crew-position'),first ? position(first) : '');
    const zoneName = zone.node?.name ?? zone.name;
    write(get('focus-zone'),zoneName);
    const owned = zone.ownerFactionId===factionId;
    write(get('zone-state'),owned ? '已接管' : zone.captureProgress>0 && zone.capturingFactionId===factionId ?
      Math.floor(zone.captureProgress*100)+'%' : zone.envState==='unknown' ? '需侦察' :
      zone.ownerFactionId ? '敌方控制' : '争夺中');
    const dispatch = get('capture');
    write(dispatch,convoy.assist ? '接应' : '占领');
    disable(dispatch,owned && !convoy.assist ? '已接管此处，选中运输班组接应或切换节点。' :
      !selected.some(id=>team[id]?.hp>0) ? '请先选中在场班组。' : '',convoy.assist ?
      '派运输班组前往'+zoneName+'，接应重伤队员或运回封箱。' : '命令当前编组前往并占领'+zoneName);
    disable(get('retrofit'),site ? '工地尚未交付，请在完工后改装。' :
      !structure?.blueprintId ? '请先选择己方已建工事。' :
      structure.retrofit ? '改装尚未完成，请等待班组交接。' : busy, '派工程班组到场改装');
    disable(get('demolish'),site || !structure || structure.kind==='substation' ?
      '请先选择己方外围工事。' : busy, structure ? '拆除工事，回收建材 '+demolitionRefund(structure)+'。' : '');
    for (const item of hotkeys) {
      const base = item.dataset.build;
      const spec = findBlueprint(side,binding[base]);
      const rated = blueprintStats(spec);
      pressed(item,placement===spec.id);
      const label = item.querySelector('span');
      const custom = Boolean(side.customBlueprints[spec.id]);
      write(label,custom ? spec.name.slice(0,3) : {turret:'炮塔',relay:'中继',cover:'掩体'}[base]);
      const help = spec.name+' · 建材 '+rated.scrapCost+' · 余烬核 '+rated.emberCoreCost+' · 负载 '+rated.power;
      if (item.title!==help) item.title = help;
    }

    const unit = hero();
    const regroup = unit.respawnTicks>0 ? '重整 '+Math.ceil(unit.respawnTicks*FIXED_DT)+'s' : '';
    const helm = get('enter-hero');
    disable(helm,regroup ? unit.name+'正在重整，请等待归队。' : '','切入'+unit.name+'直控');
    visible(helm.querySelector('kbd'),!regroup);
    write(helm.querySelector('span'),regroup || '直控');
    write(get('hero-name'),unit.name);
    write(get('hero-position'),position(unit));
    const metrics = [[unit.hp,unit.maxHp],[unit.shield,unit.maxShield],[unit.energy,unit.maxEnergy]];
    get('hero-status').querySelectorAll('.meter').forEach((row,i) => {
      const [value,limit] = metrics[i];
      const width = Math.min(100,Math.floor(value/limit*100))+'%';
      const fill = row.querySelector('i');
      if (fill.style.width !== width) fill.style.width = width;
      write(row.querySelector('b'),Math.ceil(value)+'/'+limit);
    });

    for (const item of get('skill-tray').children) {
      const slot = item.dataset.skill, skill = unit.skills[slot];
      const seconds = Math.ceil(unit.cooldowns[slot]*FIXED_DT);
      const cost = Math.ceil(skill.cost-unit.energy);
      const reason = seconds>0 ? '冷却中，请等候 '+seconds+' 秒。' : cost>0 ?
        '能量尚缺 '+cost+'，请等候回充。' : '';
      disable(item,reason,skill.name+' · 消耗 '+skill.cost);
      const remaining = unit.cooldowns[slot]/skill.cooldownTicks;
      const ready = Math.min(1-remaining,skill.cost ? unit.energy/skill.cost : 1);
      for (const [prop,ratio] of [['--cooldown',remaining],['--ready',ready]]) {
        const fill = Math.round(ratio*100)+'%';
        if (item.style.getPropertyValue(prop)!==fill) item.style.setProperty(prop,fill);
      }
      item.classList.toggle('cooling',seconds>0);
      write(item.querySelector('b'),seconds>0 ? seconds+'s' : cost>0 ? '缺'+cost : '');
    }
  }
  return {project,audio};
}
