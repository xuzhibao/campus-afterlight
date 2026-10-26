const paths={map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5zm6-2v16m6-14v16',menu:'M4 6h16M4 12h16M4 18h16',more:'M5 12h.01M12 12h.01M19 12h.01',heal:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z',dash:'M4 12h15m-5-5 5 5-5 5M3 6h5M3 18h5',interact:'M8 10V5a2 2 0 014 0v6l1-3a2 2 0 014 1v2l1-2a2 2 0 013 1v6l-4 5H9l-6-8a2 2 0 013-2l2 2',move:'M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4'};
export const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]||paths.more}"/></svg>`;
import {crest,itemArt} from './rpg-art.js';
export function interfaceHTML(){return `<main id="app" class="menu-collapsed" data-zone="campus">
<canvas id="world" tabindex="0" aria-label="3D 校园主城与挂机战斗场景"></canvas>
<header class="rpg-hud">
 <button id="character-btn" class="survivor-chip" data-panel="character" aria-label="角色状态 · P" aria-controls="rpg-popup" aria-expanded="false" title="角色状态 / P">
  ${crest}<span class="identity"><strong>余烬校园</strong><span class="chip-heading"><b id="level-top">LV. 1</b><span id="zone-title">校园主城</span></span></span>
 </button>
 <nav class="hud-nav" aria-label="游戏菜单"><button class="hud-icon" data-panel="journey" aria-label="地图与远征 · M" title="地图 / M">${icon('map')}</button><button id="menu-btn" class="hud-icon" aria-label="菜单 · Tab" aria-controls="rpg-popup" aria-expanded="false" title="菜单 / Tab">${icon('menu')}</button></nav>
</header>
<aside id="rpg-popup" class="rpg-panel" role="dialog" aria-modal="false" aria-labelledby="panel-title" hidden>
 <div class="popup-heading"><span class="panel-insignia">◆</span><h2 id="panel-title">菜单</h2><button id="close-menu" aria-label="关闭窗口 · Esc" title="关闭 / Esc">×</button></div>
 <nav id="panel-tabs" class="rpg-tabs" aria-label="成长分类"><button data-panel="npc">服务</button><button data-panel="inventory">背包</button><button data-panel="skills">技能</button><button data-panel="craft">制造</button><button data-panel="quests">任务</button><button data-panel="journey">地图</button></nav>
 <div id="rpg-content" class="rpg-content"></div>
</aside>
<div id="world-labels"></div><div id="npc-labels"></div><div id="npc-hint" class="sr-only" aria-live="polite"></div>
<button id="objective-status" class="objective-chip" data-panel="quests" aria-label="当前目标 · O" title="目标 / O"><span>当前目标</span><b id="objective-text">修复避难所</b></button>
<span id="activity-status" class="activity-chip">校园安全主城</span>
<div class="action-dock" aria-label="常用操作">
 <button class="status-orb life-orb" data-panel="character" aria-label="生命状态"><span class="orb-glass"><i id="hp-fill"></i></span><span id="hp-text">100 / 100</span><small>生命</small></button>
 <div class="belt-center"><div class="belt-slots">
 <button id="interact-btn" class="dock-button campus-only" aria-label="交互 · E" title="附近 NPC / E">${icon('interact')}<span>交互</span><kbd>E</kbd></button>
 <button id="heal-btn" data-combat="heal" class="dock-button field-only" aria-label="急救 · Q" title="急救 / Q">${itemArt('medkit')}<kbd>Q</kbd></button>
 <button data-combat="dash" class="dock-button field-only" aria-label="闪避 · 空格" title="闪避 / 空格">${icon('dash')}<kbd>空格</kbd></button>
 <button class="dock-button" data-panel="inventory" aria-label="背包 · B" title="背包 / B">${itemArt('ration')}<kbd>B</kbd></button>
 <button class="dock-button" data-panel="skills" aria-label="技能 · K" title="技能 / K">${itemArt('shockbaton')}<kbd>K</kbd></button>
 <button class="dock-button" data-panel="controls" aria-label="操作与视角" title="操作与视角">${icon('more')}</button>
 <button id="auto-btn" class="auto-toggle" aria-pressed="false" title="开关挂机 / G"><span class="auto-dot"></span><b>挂机</b><kbd>G</kbd></button>
 </div><div class="experience-track" title="成长经验"><i id="xp-fill"></i></div></div>
 <button class="status-orb energy-orb" data-panel="character" aria-label="行动体力"><span class="orb-glass"><i id="energy-fill"></i></span><span id="energy-text">100 / 100</span><small id="energy-caption">体力</small></button>
</div>
<button id="touch-btn" class="hud-icon touch-toggle" aria-label="展开方向按钮" aria-expanded="false">${icon('move')}</button>
<div id="mobile-pad" hidden><button data-dir="up" aria-label="向前移动">↑</button><div><button data-dir="left" aria-label="向左移动">←</button><button data-dir="down" aria-label="向后移动">↓</button><button data-dir="right" aria-label="向右移动">→</button></div></div>
<div class="keyboard-hint">点击移动 · 右键旋转 · Tab 菜单</div>
<div id="toast" class="toast hidden" role="status"></div>
<div id="loading" class="loading"><span></span><b>正在载入校园主城</b><small>本地 3D 地形与持久角色</small></div>
</main>`;}

export const PANEL_TITLES={mapEvent:'现场调查',menu:'菜单',character:'角色',npc:'校园服务',inventory:'背包',skills:'技能与专精',craft:'制造',quests:'目标与任务',journey:'地图与远征',controls:'操作与视角',logs:'行动记录',help:'操作指南',facilities:'校园修复',dispatch:'派遣与自动化',collection:'图鉴与成就',offline:'离线报告',saves:'保存与转移',community:'幸存者与校园',comparison:'离线方案对照',research:'原型研究'};
export const PANEL_KEYS={b:'inventory',k:'skills',i:'craft',t:'quests',o:'quests',m:'journey',p:'character',n:'logs','?':'help'};
