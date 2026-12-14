// ============================================================================
// Project Zomboid (PZ B42) × CDDA × Tarkov Full-Featured Survival Engine + MCP v3.0
// ============================================================================
// Complete mature survival mechanics integrated into Ember Campus:
// 1. 6-Part Clinical Trauma + Disinfect / Splint / Stitch / Wound Infection & Body Temp
// 2. Dynamic Weather, Day/Night Clock, Thermoregulation (35.0-39.5°C, Wetness), Water/Power Grid
// 3. Tactical Flashlight Cone ([F]) + 3D Traps (Spiked Barricades & Acoustic Decoy Bombs)
// 4. [K] Survival Crafting, Weapon Modding Bench & Trap Fabrication (8 Recipes)
// 5. PZ-Style Action Proficiency Skills (Sneaking, Melee, Carpentry, FirstAid, Scavenging) & Traits
// 6. Dynamic Meta-Events: Helicopter Flyover (Horde Lure) & Military Supply Airdrops (3D Crate)
// 7. 3 Autonomous AI Survivor/Raider Agents with Diplomacy (Ally/Follow, Trade, Hostile Brawl) & 14 MCP Tools


import { getCraftRecipes, getLootTables } from './data-loader.js';

export const SURVIVOR_CLASSES = {
  medic: { id: "medic", name: "校医院实习生", desc: "急救 +2 级 · 携急救包 | 负面：神经紧绷（恐慌 +25%）", dodgeSta: 16, speedMult: 1.0, craftTimeMult: 1.0, healBonus: 12, noiseMult: 1.0, needsMult: 1.0, panicMult: 1.25, negativeTrait: "nervous" },
  mechanic: { id: "mechanic", name: "工程系机械师", desc: "木工 +2 级 · 制作/加固 -30% 耗时 | 负面：手重脚沉（声响 +15%）", dodgeSta: 16, speedMult: 1.0, craftTimeMult: 0.7, healBonus: 0, noiseMult: 1.15, needsMult: 1.0, panicMult: 1.0, negativeTrait: "heavy-foot" },
  athlete: { id: "athlete", name: "田径队队员", desc: "潜行 +1 级 · 翻滚耗力 12 · 移速 +10% | 负面：易渴高代谢（饥渴 +25%）", dodgeSta: 12, speedMult: 1.1, craftTimeMult: 1.0, healBonus: 0, noiseMult: 1.0, needsMult: 1.25, panicMult: 1.0, negativeTrait: "high-thirst" },
};

export function getDifficultyMods(state) {
  const isHard = state?.options?.difficulty === "hardcore";
  const day = state?.pz?.dayNumber || 7;
  const escalation = Math.min(1.5, 1 + Math.max(0, day - 7) * 0.05);
  return {
    isHard,
    day,
    escalation,
    dmgMult: (isHard ? 1.45 : 1.0) * escalation,
    detectMult: (isHard ? 1.35 : 1.0) * escalation,
    needsMult: isHard ? 1.35 : 1.0,
    nightDarkness: isHard ? 0.14 : 0.22,
    permaDeath: isHard,
    powerOut: day >= 9,
  };
}

export const BODY_PARTS = [
  { id: 'head', name: '头部与颅骨', short: '头部', weight: 0.10, impact: '视野模糊与耳鸣眩晕，受致命重击风险上升' },
  { id: 'torso', name: '胸腔与躯干', short: '躯干', weight: 0.30, impact: '最大生命上限与携行承受力下降' },
  { id: 'leftArm', name: '左前臂与手部', short: '左臂', weight: 0.16, impact: '撬锁、钉板加固与双手翻找速度下降' },
  { id: 'rightArm', name: '右前臂与主手', short: '右臂', weight: 0.16, impact: '近战武器挥砍伤害与出手频率下降' },
  { id: 'leftLeg', name: '左大腿与膝踝', short: '左腿', weight: 0.14, impact: '步行与冲刺移动速度下降' },
  { id: 'rightLeg', name: '右大腿与膝踝', short: '右腿', weight: 0.14, impact: '潜行稳态与紧急闪避距离下降' },
];

export const WOUND_TYPES = {
  none: { id: 'none', name: '组织完好', bleed: 0, pain: 0 },
  scratch: { id: 'scratch', name: '表皮抓伤', bleed: 0.35, pain: 12 },
  laceration: { id: 'laceration', name: '深层撕裂', bleed: 0.85, pain: 28 },
  fracture: { id: 'fracture', name: '钝器骨裂', bleed: 0.15, pain: 45 },
};

export const STANCES = {
  sneak: { id: 'sneak', name: '潜行', speedMult: 0.68, noiseRadius: 4.5, detectMult: 0.55 },
  walk: { id: 'walk', name: '常速', speedMult: 1.0, noiseRadius: 11.0, detectMult: 1.0 },
  sprint: { id: 'sprint', name: '疾跑', speedMult: 1.42, noiseRadius: 26.0, detectMult: 1.65 },
};

export const WEATHER_PRESETS = {
  clear: { id: 'clear', name: '晴间多云', temp: 21, rain: 0, fog: 0, noiseDamp: 1.0, visionMult: 1.0 },
  fog: { id: 'fog', name: '阴霾浓雾', temp: 14, rain: 0.1, fog: 0.65, noiseDamp: 0.9, visionMult: 0.68 },
  rain: { id: 'rain', name: '冷雨倾盆', temp: 11, rain: 0.75, fog: 0.3, noiseDamp: 0.65, visionMult: 0.78 },
  storm: { id: 'storm', name: '雷暴夜雨', temp: 8, rain: 1.0, fog: 0.45, noiseDamp: 0.5, visionMult: 0.60 },
};

export const SURVIVAL_SKILLS = [
  { id: 'melee', name: '近战格斗', desc: '每级提升 8% 挥砍伤害与 4% 暴击率，降低挥击体力消耗' },
  { id: 'aiming', name: '枪械射击与装填', desc: '每级提升 10% 远程射击精度与暴击伤害，降低受恐慌影响' },
  { id: 'sneak', name: '潜行步法', desc: '每级降低 7% 脚步声传播半径与尸群视线察觉率' },
  { id: 'carpentry', name: '木工与工事', desc: '每级提升 20% 门窗防暴木板耐久与拒马陷阱伤害' },
  { id: 'mechanics', name: '载具机械维修', desc: '每级提升 18% 车辆引擎修复效率与车载电瓶续航' },
  { id: 'firstAid', name: '战地临床急救', desc: '每级提升 15% 绷带止血恢复速度与夹板固定效率' },
  { id: 'farming', name: '营地农耕与烹饪', desc: '每级提升 20% 菜畦作物产量与热食心理恢复效果' },
  { id: 'scavenging', name: '废墟搜刮直觉', desc: '每级提升 12% 楼层翻找与尸骸搜刮稀有物资发现率' },
];

export const SURVIVOR_TRAITS = [
  { id: 'cats-eyes', name: '夜视敏锐', kind: 'positive', desc: '夜间与浓雾环境下视野范围 +25%，手电筒耗电降低' },
  { id: 'thick-skinned', name: '厚皮老茧', kind: 'positive', desc: '被感染体抓咬时产生深层撕裂伤的概率降低 30%' },
  { id: 'handy', name: '巧手木匠', kind: 'positive', desc: '钉板加固与布置陷阱速度加快，初始木工熟练度 +1' },
  { id: 'high-thirst', name: '易渴体质', kind: 'negative', desc: '高强度代谢导致饥饿与水分消耗加快 25%，需常备补给' },
  { id: 'nervous', name: '神经紧绷', kind: 'negative', desc: '面对尸群时恐慌值上升加快 25%，易影响射击精度' },
  { id: 'heavy-foot', name: '手重脚沉', kind: 'negative', desc: '翻找、施工与行动声响半径增加 15%，更易引来附近感染体' },
];

export function applySurvivorClass(state, classId = 'medic', buildings = []) {
  const pz = ensurePzState(state, buildings);
  const cls = SURVIVOR_CLASSES[classId] || SURVIVOR_CLASSES.medic;
  pz.survivorClass = cls.id;
  if (cls.id === 'medic' && pz.skills?.firstAid) {
    pz.skills.firstAid.level = Math.max(pz.skills.firstAid.level || 1, 3);
  } else if (cls.id === 'mechanic' && pz.skills?.carpentry) {
    pz.skills.carpentry.level = Math.max(pz.skills.carpentry.level || 1, 3);
  } else if (cls.id === 'athlete' && pz.skills?.sneak) {
    pz.skills.sneak.level = Math.max(pz.skills.sneak.level || 1, 2);
  }
  const traits = ['cats-eyes', 'thick-skinned'];
  if (cls.id === 'mechanic') traits.push('handy');
  if (cls.negativeTrait) traits.push(cls.negativeTrait);
  pz.traits = traits;
  return { cls, pz };
}

export const CRAFT_RECIPES = getCraftRecipes();

// Custom Game-Grade Vector SVG Icons (Zero Dashboard/Emoji Clichés)
export const SVG_MOODLE_ICONS = {
  bleeding: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 4C16 4 7 14.2 7 20.5C7 25.4 11 29 16 29C21 29 25 25.4 25 20.5C25 14.2 16 4 16 4Z" fill="#b82921" stroke="#ff9a8b" stroke-width="1.6"/><path d="M12 20.5C12 17.5 14.5 13.5 16 11" stroke="#ffccc4" stroke-width="1.6" stroke-linecap="round"/><circle cx="19.5" cy="22.5" r="2" fill="#ffccc4"/></svg>`,
  hungry: `<svg viewBox="0 0 32 32" fill="none"><rect x="8" y="7" width="16" height="19" rx="2.5" fill="#5c4328" stroke="#e5b567" stroke-width="1.6"/><path d="M8 12H24M8 21H24" stroke="#e5b567" stroke-width="1.3"/><ellipse cx="16" cy="7" rx="8" ry="2.2" fill="#3a2c1d" stroke="#e5b567" stroke-width="1.4"/><circle cx="16" cy="16.5" r="2.6" fill="#e5b567"/></svg>`,
  thirsty: `<svg viewBox="0 0 32 32" fill="none"><path d="M12.5 5H19.5V8.5L23.5 12.5V25C23.5 26.7 22.2 28 20.5 28H11.5C9.8 28 8.5 26.7 8.5 25V12.5L12.5 8.5V5Z" fill="#234854" stroke="#78d4e8" stroke-width="1.6"/><path d="M16 13.5C16 13.5 12.5 18 12.5 20.5C12.5 22.5 14.1 24 16 24C17.9 24 19.5 22.5 19.5 20.5C19.5 18 16 13.5 16 13.5Z" fill="#78d4e8"/></svg>`,
  panic: `<svg viewBox="0 0 32 32" fill="none"><path d="M3.5 16C6.8 10.2 11.2 7.5 16 7.5C20.8 7.5 25.2 10.2 28.5 16C25.2 21.8 20.8 24.5 16 24.5C11.2 24.5 6.8 21.8 3.5 16Z" fill="#3b1d22" stroke="#f0786c" stroke-width="1.6"/><circle cx="16" cy="16" r="5.2" fill="#c93b2f" stroke="#ffd2cc" stroke-width="1.4"/><circle cx="16" cy="16" r="2.1" fill="#120808"/><path d="M7 9L11 12M25 9L21 12" stroke="#f0786c" stroke-width="1.4" stroke-linecap="round"/></svg>`,
  tired: `<svg viewBox="0 0 32 32" fill="none"><path d="M21.5 6.5C15.5 7.2 11 12.2 11 18.2C11 22.2 13 25.7 16.2 27.6C10.2 27.2 5.5 22.2 5.5 16C5.5 9.8 10.5 4.8 16.7 4.8C18.4 4.8 20.1 5.4 21.5 6.5Z" fill="#464d66" stroke="#b8c4e8" stroke-width="1.6"/><path d="M19 11H25L19 17H25" stroke="#e5b567" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  overweight: `<svg viewBox="0 0 32 32" fill="none"><path d="M11 9V7C11 5.5 12.2 4.5 13.8 4.5H18.2C19.8 4.5 21 5.5 21 7V9" stroke="#e5b567" stroke-width="1.6"/><rect x="6.5" y="9" width="19" height="18" rx="3" fill="#4a3926" stroke="#e5b567" stroke-width="1.6"/><rect x="10" y="14" width="12" height="8" rx="1.5" fill="#2c2217" stroke="#c89d54" stroke-width="1.2"/><path d="M16 15.5V20.5M13.5 18.2L16 20.8L18.5 18.2" stroke="#ff9a8b" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  cold: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 4V28M6 10L26 22M26 10L6 22" stroke="#82d8f5" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="16" r="4" fill="#1c3b4a" stroke="#82d8f5" stroke-width="1.5"/></svg>`,
  infected: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="10" fill="#2d4219" stroke="#a6e25a" stroke-width="1.6"/><circle cx="13" cy="13" r="2.2" fill="#a6e25a"/><circle cx="19.5" cy="14.5" r="1.8" fill="#a6e25a"/><path d="M11 20C13 18 19 18 21 20" stroke="#a6e25a" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  stanceSneak: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 23.5L11.5 14L17.5 16.5L20.5 21H25.5C26.6 21 27.5 21.9 27.5 23V24.5H6.5V23.5H8Z" fill="#2b4c3f" stroke="#7ce0b8" stroke-width="1.6"/><path d="M5 27H27" stroke="#7ce0b8" stroke-width="1.4" stroke-dasharray="2.5 2.5"/></svg>`,
  stanceWalk: `<svg viewBox="0 0 32 32" fill="none"><path d="M9 24L11 11.5H17.5L19.5 18.5L25 20.5C26.2 21 27 22 27 23.2V25H7.5V24H9Z" fill="#3a453b" stroke="#c8b88a" stroke-width="1.6"/><path d="M7 27.2H27" stroke="#c8b88a" stroke-width="1.5"/></svg>`,
  stanceSprint: `<svg viewBox="0 0 32 32" fill="none"><path d="M11 22.5L14.5 10.5H20.5L21.5 17L27 19C28 19.4 28.5 20.4 28.5 21.5V23H9.5L11 22.5Z" fill="#593a22" stroke="#f0a854" stroke-width="1.6"/><path d="M4 14H10M3 18.5H8.5M5 26.5H26" stroke="#f0a854" stroke-width="1.6" stroke-linecap="round"/></svg>`,
};

export const SVG_HUD_ICONS = {
  stance: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none"><path d="M4 15.5L6.5 7.5H11L12.5 12L16.5 13.5V16.5H3.5V15.5H4Z" stroke="currentColor" stroke-width="1.6" fill="rgba(200,184,138,0.2)"/></svg>`,
  swing: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none"><path d="M15.5 3.5L16.5 4.5L7.5 13.5L5 14L5.5 11.5L14.5 2.5L15.5 3.5Z" stroke="currentColor" stroke-width="1.5" fill="rgba(232,107,92,0.25)"/><path d="M3.5 16.5L6.5 13.5M4.5 11L9 15.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  shout: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none"><path d="M3 8.5V11.5H6.5L11.5 15V5L6.5 8.5H3Z" stroke="currentColor" stroke-width="1.5" fill="rgba(240,168,84,0.22)"/><path d="M14 7.5C15.2 8.7 15.2 11.3 14 12.5M16.2 5.5C18.4 7.8 18.4 12.2 16.2 14.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  flashlight: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none"><path d="M3 8H9L12 5.5V14.5L9 12H3V8Z" stroke="currentColor" stroke-width="1.5" fill="rgba(240,210,120,0.25)"/><path d="M14.5 6.5L18 4.5M15 10H18.5M14.5 13.5L18 15.5" stroke="#f5d57a" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  craft: `<svg viewBox="0 0 28 28" width="24" height="24" fill="none"><path d="M7 21L17 11M14.5 6.5L21.5 13.5L19 16L12 9L14.5 6.5Z" stroke="#d4b475" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="21" r="2.2" fill="#e59b38"/></svg>`,
  zedSkull: `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" style="vertical-align:-1px"><circle cx="8" cy="7" r="5" fill="#7a1c18" stroke="#ff8a7a" stroke-width="1.3"/><circle cx="6.2" cy="6.8" r="1.1" fill="#ffd4cc"/><circle cx="9.8" cy="6.8" r="1.1" fill="#ffd4cc"/><path d="M6 11.5H10V13.5H6V11.5Z" fill="#7a1c18" stroke="#ff8a7a" stroke-width="1.1"/></svg>`,
  agentBadge: `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" style="vertical-align:-1px"><polygon points="8,1.5 14,5 14,11 8,14.5 2,11 2,5" fill="#1c443c" stroke="#7ce0b8" stroke-width="1.3"/><circle cx="8" cy="8" r="2.2" fill="#7ce0b8"/></svg>`,
  airdrop: `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" style="vertical-align:-1px"><path d="M3 7C3 4 13 4 13 7L10.5 10H5.5L3 7Z" fill="#b86b28" stroke="#ffd27a" stroke-width="1.2"/><rect x="5" y="10" width="6" height="4.5" fill="#5e3e1e" stroke="#ffd27a" stroke-width="1.2"/></svg>`,
  firearm: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none"><path d="M3 7H16.5V10.5H11L9.5 15.5H6L7.2 10.5H3V7Z" stroke="currentColor" stroke-width="1.5" fill="rgba(212,180,117,0.25)"/></svg>`,
  vehicle: `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" style="vertical-align:-1px"><rect x="2" y="6" width="12" height="5" rx="1" fill="#2a483c" stroke="#9ce0ae" stroke-width="1.2"/><circle cx="5" cy="12" r="1.8" fill="#111" stroke="#d4b475" stroke-width="1.1"/><circle cx="11" cy="12" r="1.8" fill="#111" stroke="#d4b475" stroke-width="1.1"/></svg>`,
};

export function renderAnatomicalSilhouetteSVG(parts = {}) {
  const stateOf = (id) => {
    const pt = parts[id];
    if (!pt || pt.wound === 'none') return 'ok';
    return pt.bandaged ? 'bandaged' : 'wounded';
  };
  const clsOf = (id) => {
    const st = stateOf(id);
    return st === 'ok' ? '' : st === 'bandaged' ? ' bandaged' : ' wounded';
  };
  const strokeOf = (id) => {
    const st = stateOf(id);
    return st === 'wounded' ? '#ff6454' : st === 'bandaged' ? '#f0b254' : '#74b888';
  };
  const fillOf = (id) => {
    const st = stateOf(id);
    return st === 'wounded' ? 'url(#woundGrad)' : st === 'bandaged' ? 'url(#bandagePattern)' : 'url(#healthyGrad)';
  };

  return `
  <div class="silhouette" title="点选流血部位，开始包扎">
    <span class="head${clsOf('head')}" style="display:none"></span>
    <span class="torso${clsOf('torso')}" style="display:none"></span>
    <span class="arm left${clsOf('leftArm')}" style="display:none"></span>
    <span class="arm right${clsOf('rightArm')}" style="display:none"></span>
    <span class="leg left${clsOf('leftLeg')}" style="display:none"></span>
    <span class="leg right${clsOf('rightLeg')}" style="display:none"></span>
    <svg class="anatomy-svg" viewBox="0 0 140 220" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="healthyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3c6e50" stop-opacity="0.52"/>
          <stop offset="100%" stop-color="#224230" stop-opacity="0.68"/>
        </linearGradient>
        <linearGradient id="woundGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d93829" stop-opacity="0.78"/>
          <stop offset="100%" stop-color="#7a1610" stop-opacity="0.88"/>
        </linearGradient>
        <pattern id="bandagePattern" width="8" height="8" patternTransform="rotate(35)" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="rgba(196, 142, 56, 0.55)"/>
          <line x1="0" y1="0" x2="0" y2="8" stroke="#f5d598" stroke-width="2.5" stroke-opacity="0.65"/>
        </pattern>
      </defs>

      <g stroke="rgba(168, 184, 156, 0.22)" stroke-width="0.75">
        <line x1="70" y1="6" x2="70" y2="214" stroke-dasharray="2 3"/>
        <line x1="10" y1="95" x2="130" y2="95" stroke-dasharray="2 3"/>
        <path d="M8 14V8H14 M126 8H132V14 M8 206V212H14 M126 212H132V206" fill="none" stroke="rgba(200, 184, 138, 0.55)" stroke-width="1.2"/>
      </g>

      <g class="anat-part" data-part="head" style="cursor:pointer">
        <path d="M70 14 C60 14 54 21 55 31 C55.5 38 59 43 63 45 L63 49 L77 49 L77 45 C81 43 84.5 38 85 31 C86 21 80 14 70 14 Z"
              fill="${fillOf('head')}" stroke="${strokeOf('head')}" stroke-width="1.6"/>
        <path d="M61 27 H79 M65 36 H75" stroke="${strokeOf('head')}" stroke-width="0.8" stroke-opacity="0.65"/>
      </g>

      <g class="anat-part" data-part="torso" style="cursor:pointer">
        <path d="M51 51 L89 51 L93 64 L88 115 L81 124 L59 124 L52 115 L47 64 Z"
              fill="${fillOf('torso')}" stroke="${strokeOf('torso')}" stroke-width="1.6"/>
        <path d="M70 54 V118 M56 64 Q70 69 84 64 M55 74 Q70 79 85 74 M56 84 Q70 89 84 84 M58 98 H82"
              fill="none" stroke="${strokeOf('torso')}" stroke-width="0.9" stroke-opacity="0.58"/>
      </g>

      <g class="anat-part" data-part="leftArm" style="cursor:pointer">
        <path d="M48 53 L36 58 L28 86 L23 116 L31 121 L38 92 L46 72 Z"
              fill="${fillOf('leftArm')}" stroke="${strokeOf('leftArm')}" stroke-width="1.6"/>
        <circle cx="34" cy="87" r="2.2" fill="${strokeOf('leftArm')}" fill-opacity="0.7"/>
        ${stateOf('leftArm') === 'wounded' ? `<circle cx="33" cy="88" r="9" fill="none" stroke="#ff6454" stroke-width="1.3" stroke-dasharray="3 2"/><path d="M27 83 L39 93 M29 92 L38 82" stroke="#ffd0c8" stroke-width="1.5"/>` : ''}
      </g>

      <g class="anat-part" data-part="rightArm" style="cursor:pointer">
        <path d="M92 53 L104 58 L112 86 L117 116 L109 121 L102 92 L94 72 Z"
              fill="${fillOf('rightArm')}" stroke="${strokeOf('rightArm')}" stroke-width="1.6"/>
        <circle cx="106" cy="87" r="2.2" fill="${strokeOf('rightArm')}" fill-opacity="0.7"/>
        ${stateOf('rightArm') === 'wounded' ? `<circle cx="107" cy="88" r="9" fill="none" stroke="#ff6454" stroke-width="1.3" stroke-dasharray="3 2"/>` : ''}
      </g>

      <g class="anat-part" data-part="leftLeg" style="cursor:pointer">
        <path d="M53 126 L68 126 L66 168 L64 202 L50 205 L52 168 Z"
              fill="${fillOf('leftLeg')}" stroke="${strokeOf('leftLeg')}" stroke-width="1.6"/>
        <circle cx="59" cy="165" r="2.5" fill="${strokeOf('leftLeg')}" fill-opacity="0.65"/>
      </g>

      <g class="anat-part" data-part="rightLeg" style="cursor:pointer">
        <path d="M72 126 L87 126 L88 168 L90 205 L76 202 L74 168 Z"
              fill="${fillOf('rightLeg')}" stroke="${strokeOf('rightLeg')}" stroke-width="1.6"/>
        <circle cx="81" cy="165" r="2.5" fill="${strokeOf('rightLeg')}" fill-opacity="0.65"/>
      </g>

      <text x="10" y="20" fill="rgba(200,184,138,0.75)" font-size="7.5" font-family="monospace">校医室</text>
      <text x="10" y="211" fill="rgba(116,184,136,0.75)" font-size="7.5" font-family="monospace">值守体征记录</text>
    </svg>
  </div>`;
}

export const CAMPUS_SPAWN_ZONES = [
  { id: 'z-courtyard', name: '八号宿舍东侧路口', x: 76, z: 396, count: 4, kind: 'walker' },
  { id: 'z-westplaza', name: '八号宿舍西侧林荫道', x: -12, z: 406, count: 3, kind: 'runner' },
  { id: 'z-dorm01', name: '一号宿舍北巷', x: 108, z: 332, count: 3, kind: 'walker' },
  { id: 'z-dorm02', name: '二号宿舍东侧', x: 209, z: 332, count: 3, kind: 'walker' },
  { id: 'z-dorm04', name: '四号宿舍连廊', x: 209, z: 416, count: 4, kind: 'runner' },
  { id: 'z-dorm06', name: '六号宿舍小广场', x: 209, z: 462, count: 4, kind: 'walker' },
  { id: 'z-dorm07', name: '七号宿舍南道', x: 158, z: 512, count: 5, kind: 'brute' },
  { id: 'z-dining', name: '南区食堂卸货区', x: -149, z: 482, count: 4, kind: 'walker' },
  { id: 'z-westroad', name: '西侧林荫大道', x: -58, z: 420, count: 3, kind: 'runner' },
];

export const BUILDING_LOOT_TABLE = getLootTables();


export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, Math.max(0, t));
}

export const DEFAULT_WORLD_DOORS = [
  { id: 'door-dorm-08-main', buildingId: 'dorm-08', name: '8号宿舍一楼正门', x: 23.5, z: 427.0, yaw: 0, open: true, hp: 140, maxHp: 140 },
  { id: 'door-dorm-08-bath', buildingId: 'dorm-08', name: '8号宿舍蓝砖浴室门', x: 21.0, z: 415.0, yaw: 0, open: true, hp: 90, maxHp: 90 },
  { id: 'door-dorm-08-study', buildingId: 'dorm-08', name: '8号宿舍书房隔门', x: 20.4, z: 418.7, yaw: Math.PI / 2, open: true, hp: 90, maxHp: 90 },
  { id: 'door-dining-01-main', buildingId: 'dining-01', name: '南区食堂堂食大门', x: -151.0, z: 436.6, yaw: 0, open: true, hp: 160, maxHp: 160 },
  { id: 'door-dining-01-freezer', buildingId: 'dining-01', name: '食堂步入式冷库厚钢门', x: -146.4, z: 429.6, yaw: 0, open: true, hp: 200, maxHp: 200 },
  { id: 'door-dorm-06-main', buildingId: 'dorm-06', name: '校医院急诊室大门', x: 207.8, z: 447.6, yaw: 0, open: true, hp: 150, maxHp: 150 },
  { id: 'door-dorm-05-main', buildingId: 'dorm-05', name: '实训军械车间大门', x: 106.5, z: 447.6, yaw: 0, open: true, hp: 180, maxHp: 180 },
  { id: 'door-dorm-02-main', buildingId: 'dorm-02', name: '综合图书分馆木门', x: 209.2, z: 356.6, yaw: 0, open: true, hp: 140, maxHp: 140 },
  { id: 'door-north-admin-main', buildingId: 'north-admin', name: '北区尚学行政主楼大门', x: 210.7, z: -327.8, yaw: 0, open: true, hp: 160, maxHp: 160 },
];

export function createInitialPzState(buildings = []) {
  const parts = {};
  for (const bp of BODY_PARTS) {
    parts[bp.id] = {
      hp: 100,
      wound: bp.id === 'leftArm' ? 'scratch' : 'none',
      bandaged: bp.id === 'leftArm',
      splinted: false,
      disinfected: true,
      dirtyBandage: false,
      infection: 0,
    };
  }
  const barricades = {};
  for (const b of buildings) {
    barricades[b.id] = {
      planks: b.id === 'dorm-08' ? 2 : 0,
      maxPlanks: 4,
      hp: b.id === 'dorm-08' ? 160 : 0,
      scavengedFloors: 0,
      maxFloors: b.floors || 6,
      generator: b.id === 'dorm-08',
      waterReserve: 100,
      cleared: b.id === 'dorm-08',
    };
  }
  return {
    version: 3,
    stance: 'walk',
    fatigue: 12,
    panic: 0,
    morale: 84,
    stress: 14,
    ammo: 16,
    maxAmmo: 30,
    magAmmo: 8,
    magSize: 8,
    reloadUntil: 0,
    survivorClass: "medic",
    permanentTrauma: 0,
    drivingVehicleId: null,
    bodyTemp: 36.8,
    wetness: 8,
    flashlightOn: false,
    weather: 'clear',
    dayNumber: 7,
    clockMinutes: 16 * 60 + 42,
    powerGrid: 'generator',
    waterGrid: 'reserve',
    safehouse: { id: 'dorm-08', waterReserve: 60, maxWater: 100, foodReserve: 50, maxFood: 100, generatorFuel: 60, maxFuel: 100, needsRepair: false, powerOutage: false, waterOutage: false },
    npcQuest: { id: 'linche-supply-chain', npcId: 'supply', npcName: '林澈', step: 1, scavengeCount: 0, scavengeTarget: 3, delivered: false, completed: false },
    factionRep: { camp: 0, raiders: 0 },
    worldMigration: { zoneId: 'south_dorm', zoneName: '南区宿舍群', lastMigratedDay: 7, shiftedCount: 0 },
    weaponMods: { spiked: false, electro: false, armorLining: false, suppressor: false },
    skills: {
      melee: { level: 1, xp: 20 },
      aiming: { level: 1, xp: 25 },
      sneak: { level: 1, xp: 15 },
      carpentry: { level: 1, xp: 30 },
      mechanics: { level: 1, xp: 20 },
      firstAid: { level: 1, xp: 10 },
      farming: { level: 1, xp: 15 },
      scavenging: { level: 1, xp: 25 },
    },
    vehicles: [
      { id: 'veh-ambulance', name: '校医院救护车 #01', kind: 'ambulance', x: 54, z: 373, hp: 82, maxHp: 100, fuel: 68, maxFuel: 100, siren: false },
      { id: 'veh-patrol', name: '安保防暴巡逻车 #04', kind: 'patrol', x: 88, z: 388, hp: 90, maxHp: 100, fuel: 52, maxFuel: 100, siren: false },
      { id: 'veh-van', name: '后勤厢式货车 #09', kind: 'van', x: 16, z: 428, hp: 45, maxHp: 100, fuel: 35, maxFuel: 100, siren: false },
    ],
    crops: [
      { id: 'crop-1', name: '八号院速生马铃薯畦', x: 57, z: 369, growth: 100, watered: true },
      { id: 'crop-2', name: '止血草药育苗箱', x: 60, z: 369, growth: 85, watered: true },
    ],
    traits: ['cats-eyes', 'thick-skinned', 'handy', 'high-thirst'],
    traps: [
      { id: 'trap-init-1', kind: 'spike', name: '钢刺拒马', x: 52, z: 382, hp: 120, maxHp: 120 },
    ],
    airdrops: [
      { id: 'drop-1', name: '军方空投补给箱 #07', x: 70, z: 392, looted: false, items: ['medkit:1', 'food:3', 'battery:2', 'scrap:4'] },
    ],
    metaEvent: { kind: 'none', label: '街区平静', timer: 0 },
    noiseLevel: 6,
    noiseRipples: [],
    bloodDecals: [],
    lastShoutAt: -10,
    lastSwingAt: -10,
    lastShoveAt: -10,
    kills: 0,
    doors: structuredClone(DEFAULT_WORLD_DOORS),
    parts,
    barricades,
    zombies: spawnCampusZombies(),
    rivalAgents: createDefaultRivalAgents(),
  };
}

export function spawnCampusZombies() {
  const list = [];
  let seq = 1;
  for (const zone of CAMPUS_SPAWN_ZONES) {
    for (let i = 0; i < zone.count; i++) {
      const angle = (i / zone.count) * Math.PI * 2 + (seq * 0.37);
      const dist = 3.5 + (i % 3) * 2.8;
      const isBrute = zone.kind === 'brute' && i === 0;
      const isRunner = zone.kind === 'runner' && i % 2 === 0;
      const maxHp = isBrute ? 130 : isRunner ? 55 : 75;
      list.push({
        id: 'cz-' + (seq++),
        name: isBrute ? '重甲宿管感染体' : isRunner ? '田径队疾行尸' : '游荡感染学生',
        kind: isBrute ? 'brute' : isRunner ? 'runner' : 'walker',
        x: Math.round((zone.x + Math.cos(angle) * dist) * 10) / 10,
        z: Math.round((zone.z + Math.sin(angle) * dist) * 10) / 10,
        homeX: zone.x,
        homeZ: zone.z,
        hp: maxHp,
        maxHp,
        state: 'idle',
        yaw: angle,
        moving: true,
        knockedDown: 0,
        wanderTimer: (seq % 5) * 0.7,
        wanderX: Math.round((zone.x + Math.cos(angle + 1.2) * dist) * 10) / 10,
        wanderZ: Math.round((zone.z + Math.sin(angle + 1.2) * dist) * 10) / 10,
        crippled: false,
        stunned: 0,
        targetX: null,
        targetZ: null,
        attackCooldown: 0,
        respawnAt: 0,
      });
    }
  }
  return list;
}

export function createDefaultRivalAgents() {
  return [
    {
      id: 'agent-alpha',
      name: 'AI特遣员·陈默',
      faction: '北辰搜救小队',
      stance: 'walk',
      diplomacy: 'ally', // ally | neutral | hostile | following
      x: 84,
      z: 378,
      homeX: 84,
      homeZ: 378,
      yaw: 0.5,
      moving: true,
      patrolPhase: 0.2,
      hp: 92,
      maxHp: 100,
      weapon: '脉冲电击棍',
      intent: '巡查宿舍防线并掩护幸存者，可呼叫结盟跟随',
      kills: 3,
      lootCount: 5,
      hostile: false,
      cooldown: 0,
    },
    {
      id: 'agent-bravo',
      name: 'AI拾荒者·夜枭',
      faction: '独行猎人',
      stance: 'sneak',
      diplomacy: 'neutral',
      x: 36,
      z: 412,
      homeX: 36,
      homeZ: 412,
      yaw: -0.8,
      moving: true,
      patrolPhase: 2.1,
      hp: 85,
      maxHp: 100,
      weapon: '合金长刃',
      intent: '潜行搜寻空投补给箱与楼宇物资，可交易或招募',
      kills: 5,
      lootCount: 8,
      hostile: false,
      cooldown: 0,
    },
    {
      id: 'agent-charlie',
      name: 'AI掠夺者·赤蝎',
      faction: '废墟拾荒匪帮',
      stance: 'walk',
      diplomacy: 'hostile',
      x: 145,
      z: 438,
      homeX: 145,
      homeZ: 438,
      yaw: 1.4,
      moving: true,
      patrolPhase: 4.0,
      hp: 88,
      maxHp: 100,
      weapon: '改装狼牙管钳',
      intent: '封锁东侧宿舍连廊并争抢空投箱，靠近会主动交火',
      kills: 4,
      lootCount: 9,
      hostile: true,
      cooldown: 0,
    },
  ];
}

export function ensurePzState(state, buildings = []) {
  if (!state.pz || !state.pz.parts) {
    state.pz = createInitialPzState(buildings);
  }
  // Ensure v3+ nested fields (safehouse / outage / npcQuest / factionRep / worldMigration) are backfilled without altering version
  const defaults = createInitialPzState(buildings);
  const nestedKeys = ['safehouse', 'npcQuest', 'factionRep', 'worldMigration', 'metaEvent', 'weaponMods'];
  for (const [k, v] of Object.entries(defaults)) {
    if (state.pz[k] === undefined || state.pz[k] === null) {
      state.pz[k] = v;
    } else if (nestedKeys.includes(k) && typeof v === 'object' && !Array.isArray(v)) {
      for (const [nk, nv] of Object.entries(v)) {
        if (state.pz[k][nk] === undefined) state.pz[k][nk] = nv;
      }
    }
  }
  return state.pz;
}

export function grantSkillXp(state, skillId, amount = 10) {
  const pz = ensurePzState(state);
  const sk = pz.skills[skillId] ||= { level: 1, xp: 0 };
  sk.xp += amount;
  let leveled = false;
  while (sk.xp >= sk.level * 50 && sk.level < 5) {
    sk.xp -= sk.level * 50;
    sk.level += 1;
    leveled = true;
  }
  return { level: sk.level, xp: sk.xp, leveled };
}

export function formatPzClock(pz) {
  const mins = Math.floor(pz?.clockMinutes ?? (16 * 60 + 42)) % 1440;
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  const isNight = mins >= 20 * 60 || mins < 6 * 60;
  return { timeStr: `${hh}:${mm}`, isNight, dayNumber: pz?.dayNumber || 7 };
}

export function getNightGameplayMods(state) {
  const pz = ensurePzState(state);
  const { isNight } = formatPzClock(pz);
  const flashlightOn = !!pz.flashlightOn;
  const powerOutage = !!pz.safehouse?.powerOutage;
  // 夜晚僵尸视觉探测半径 ×0.6；开启手电时探测半径上升至 ×1.35
  const zombieDetectMult = flashlightOn ? 1.35 : (isNight ? 0.6 : 1.0);
  // 夜晚无手电时玩家有效射程与瞄准精度下降；停电时夜间黑暗进一步削弱照明
  const outagePenalty = (isNight && powerOutage && !flashlightOn) ? 0.85 : 1.0;
  const playerRangeMult = (isNight ? (flashlightOn ? 0.92 : 0.65) : 1.0) * outagePenalty;
  const playerAimMult = (isNight ? (flashlightOn ? 0.92 : 0.72) : 1.0) * outagePenalty;
  return { isNight, flashlightOn, powerOutage, zombieDetectMult, playerRangeMult, playerAimMult };
}

export function panicMoodle(pz) {
  if ((pz.panic || 0) >= 60) {
    return { id: 'panic-high', level: 'danger', severity: 4, icon: '👁️', svg: SVG_MOODLE_ICONS.panic, title: '极度恐慌', short: '心率飙升', desc: '周围尸群逼近！心跳剧烈加速，暴击率与命中稳定性下降。' };
  } else if ((pz.panic || 0) >= 25) {
    return { id: 'panic-low', level: 'warn', severity: 2, icon: '👁️', svg: SVG_MOODLE_ICONS.panic, title: '神经紧绷', short: '察觉威胁', desc: '察觉到附近感染体气息，保持潜行或拉开距离。' };
  }
}

export function computeMoodles(state, carryWeight = 0, maxWeight = 25) {
  const p = state.player || {};
  const pz = ensurePzState(state);
  const moodles = [];

  // 1. Bleeding check
  const bleedingParts = Object.entries(pz.parts || {}).filter(([, v]) => v.wound !== 'none' && !v.bandaged);
  if (bleedingParts.length > 0) {
    const sites = BODY_PARTS.filter(part => bleedingParts.some(([id]) => id === part.id)).map(({ id, short }) => ({ id, short }));
    moodles.push({
      sites,
      id: 'bleeding',
      level: bleedingParts.length >= 2 ? 'critical' : 'danger',
      severity: bleedingParts.length >= 2 ? 4 : 3,
      icon: '🩸',
      svg: SVG_MOODLE_ICONS.bleeding,
      title: '流血不止',
      short: '伤口出血',
      desc: `${sites.map(site => site.short).join('、')}正在失血！按 [C] 用洁净绷带包扎。`,
    });
  }

  // 2. Wound infection check
  const infectedParts = Object.entries(pz.parts || {}).filter(([, v]) => (v.infection || 0) >= 20);
  if (infectedParts.length > 0 || (p.infection || 0) >= 20) {
    moodles.push({
      id: 'infected',
      level: 'danger',
      severity: 3,
      icon: '☣️',
      svg: SVG_MOODLE_ICONS.infected,
      title: '伤口发炎感染',
      short: '需清创消毒',
      desc: '伤口出现化脓发热迹象！请按 [C] 执行「清创消毒」或使用战地急救包。',
    });
  }

  // 3. Hunger check
  const food = p.food ?? 70;
  if (food < 25) {
    moodles.push({ id: 'hungry', level: 'danger', severity: 3, icon: '🥫', svg: SVG_MOODLE_ICONS.hungry, title: '饥肠辘辘', short: '急需进食', desc: '饱食度极低，近战挥砍力量下降 25%，请尽快进食罐头或口粮。' });
  } else if (food < 50) {
    moodles.push({ id: 'pecky', level: 'warn', severity: 2, icon: '🥫', svg: SVG_MOODLE_ICONS.hungry, title: '有些饥饿', short: '轻微饥饿', desc: '肚子开始抗议，及时补充豆类罐头可维持充沛体力。' });
  }

  // 4. Thirst check
  const water = p.water ?? 75;
  if (water < 25) {
    moodles.push({ id: 'thirsty', level: 'danger', severity: 3, icon: '💧', svg: SVG_MOODLE_ICONS.thirsty, title: '极度干渴', short: '严重脱水', desc: '严重脱水导致精力恢复减半，请立即饮用瓶装水。' });
  } else if (water < 55) {
    moodles.push({ id: 'parched', level: 'warn', severity: 2, icon: '💧', svg: SVG_MOODLE_ICONS.thirsty, title: '口干舌燥', short: '轻度缺水', desc: '喉咙发干，精力恢复速度略微放缓。' });
  }

  // 5. Hypothermia / Wetness check
  if ((pz.bodyTemp || 36.8) < 35.8 || (pz.wetness || 0) >= 65) {
    moodles.push({
      id: 'cold',
      level: (pz.bodyTemp || 36.8) < 35.2 ? 'danger' : 'warn',
      severity: (pz.bodyTemp || 36.8) < 35.2 ? 3 : 2,
      icon: '❄️',
      svg: SVG_MOODLE_ICONS.cold,
      title: (pz.bodyTemp || 36.8) < 35.8 ? '失温寒颤' : '浑身湿透',
      short: `${(pz.bodyTemp || 36.8).toFixed(1)}°C / 湿度${Math.round(pz.wetness || 0)}%`,
      desc: '冷雨或夜间低温导致体温流失，攻速与移速下降，请穿戴工作外套或进入室内避寒。',
    });
  }

  // 6. Panic check
  const panic = panicMoodle(pz);
  if (panic) moodles.push(panic);

  // 7. Fatigue check
  if ((pz.fatigue || 0) >= 70) {
    moodles.push({ id: 'tired', level: 'danger', severity: 3, icon: '💤', svg: SVG_MOODLE_ICONS.tired, title: '筋疲力尽', short: '极度困倦', desc: '长期奔波未休整，移动速度与挥砍频率显著下降，请回宿舍休整。' });
  } else if ((pz.fatigue || 0) >= 40) {
    moodles.push({ id: 'drowsy', level: 'warn', severity: 2, icon: '💤', svg: SVG_MOODLE_ICONS.tired, title: '略显疲态', short: '肌肉酸痛', desc: '肌肉酸痛，高强度冲刺消耗更多精力。' });
  }

  // 8. Heavy Load check
  if (carryWeight > maxWeight * 0.85) {
    moodles.push({
      id: 'overweight',
      level: carryWeight > maxWeight ? 'danger' : 'warn',
      severity: carryWeight > maxWeight ? 4 : 2,
      icon: '🎒',
      svg: SVG_MOODLE_ICONS.overweight,
      title: carryWeight > maxWeight ? '严重超载' : '行囊沉重',
      short: `${carryWeight.toFixed(1)}kg`,
      desc: `当前负重 ${carryWeight.toFixed(1)}/${maxWeight} kg，移动脚步声变大且消耗额外精力。`,
    });
  }

  // 9. Stance / Stealth indicator
  const st = STANCES[pz.stance || 'walk'] || STANCES.walk;
  moodles.push({
    id: 'stance',
    level: pz.stance === 'sneak' ? 'good' : pz.stance === 'sprint' ? 'warn' : 'neutral',
    severity: pz.stance === 'sprint' ? 2 : 1,
    icon: pz.stance === 'sneak' ? '👣' : pz.stance === 'sprint' ? '⚡' : '🚶',
    svg: pz.stance === 'sneak' ? SVG_MOODLE_ICONS.stanceSneak : pz.stance === 'sprint' ? SVG_MOODLE_ICONS.stanceSprint : SVG_MOODLE_ICONS.stanceWalk,
    title: `姿态：${st.name}`,
    short: `${st.name} ${Math.round(pz.noiseLevel || st.noiseRadius)}m`,
    desc: `当前声源半径 ${Math.round(pz.noiseLevel || st.noiseRadius)}m（按 [X] 潜行，[F] 战术手电，[K] 手工制作，[空格] 挥砍）。`,
  });

  return moodles;
}

export function emitNoiseRipple(state, x, z, radius, label = '声响') {
  const pz = ensurePzState(state);
  const w = WEATHER_PRESETS[pz.weather || 'clear'] || WEATHER_PRESETS.clear;
  const cls = SURVIVOR_CLASSES[pz.survivorClass || 'medic'];
  const classNoiseMult = cls?.noiseMult || 1;
  const effectiveRadius = Math.round(radius * (w.noiseDamp || 1) * classNoiseMult);
  pz.noiseLevel = Math.max(pz.noiseLevel || 0, effectiveRadius);
  pz.noiseRipples.push({ x, z, radius: effectiveRadius, maxRadius: effectiveRadius, age: 0, label });
  if (pz.noiseRipples.length > 10) pz.noiseRipples.shift();
  const hordeRadius = effectiveRadius >= 16 ? Math.round(effectiveRadius * 1.35) : effectiveRadius;
  let alertedCount = 0;
  for (const zed of pz.zombies) {
    if (zed.hp <= 0) continue;
    const d = Math.hypot(zed.x - x, zed.z - z);
    if (d <= hordeRadius) {
      zed.state = d <= effectiveRadius * 0.6 ? 'chase' : 'alert';
      zed.targetX = x;
      zed.targetZ = z;
      alertedCount++;
    }
  }
  return { effectiveRadius, hordeRadius, alertedCount };
}

export function bandagePart(state, partId, consumeBandageFn) {
  const pz = ensurePzState(state);
  const part = pz.parts[partId];
  if (!part) return { ok: false, message: '部位不存在。' };
  if (part.wound === 'none' && part.hp >= 99) return { ok: false, message: '该部位完好无损，无需包扎。' };
  if (part.bandaged && !part.dirtyBandage) return { ok: false, message: '该部位已经用洁净绷带妥善包扎。' };
  const used = consumeBandageFn();
  if (!used.ok) return used;
  part.bandaged = true;
  part.dirtyBandage = false;
  const aidBonus = (pz.skills?.firstAid?.level || 1) * 4;
  part.hp = Math.min(100, part.hp + 16 + aidBonus);
  grantSkillXp(state, 'firstAid', 18);
  return { ok: true, message: `已用洁净绷带包扎${BODY_PARTS.find(b => b.id === partId)?.short || partId}，止住动脉失血并恢复体征（急救熟练度 +18）。` };
}

export function disinfectOrSplintPart(state, partId, mode, consumeItemFn) {
  const pz = ensurePzState(state);
  const part = pz.parts[partId];
  if (!part) return { ok: false, message: '部位不存在。' };
  const shortName = BODY_PARTS.find(b => b.id === partId)?.short || partId;

  if (mode === 'disinfect') {
    const used = consumeItemFn('water');
    if (!used.ok) return used;
    part.disinfected = true;
    part.infection = 0;
    part.dirtyBandage = false;
    state.player.infection = Math.max(0, (state.player.infection || 0) - 15);
    grantSkillXp(state, 'firstAid', 15);
    return { ok: true, message: `已对${shortName}创面进行无菌冲洗与清创消毒，清除伤口感染隐患。` };
  }
  if (mode === 'splint') {
    const used = consumeItemFn('scrap');
    if (!used.ok) return used;
    part.splinted = true;
    if (part.wound === 'fracture') part.wound = 'scratch';
    part.hp = Math.min(100, part.hp + 22);
    grantSkillXp(state, 'firstAid', 24);
    return { ok: true, message: `已用金属夹板与绷带固定${shortName}骨裂处，肢体活动能力大幅恢复！` };
  }
  return { ok: false, message: '未知的临床处置方式。' };
}

export function craftSurvivalRecipe(state, recipeId, consumeItemsFn, grantItemFn, options = {}) {
  const _reqRec = CRAFT_RECIPES.find(r => r.id === recipeId);
  if (options.requireBench && _reqRec && (_reqRec.category === 'weapon' || recipeId === 'reload-ammo')) {
    const bench = options.benchPos || { x: -102, z: 465 };
    const dist = Math.hypot((state.player?.x || 0) - bench.x, (state.player?.z || 0) - bench.z);
    if (!options.nearBench && dist > 18) {
      return { ok: false, message: `「${_reqRec.name}」属于高阶军械改装，请前往实训车间维修工具柜旁（当前距维修台 ${Math.round(dist)}m）操作！` };
    }
  }
  const pz = ensurePzState(state);
  const recipe = CRAFT_RECIPES.find(r => r.id === recipeId);
  if (!recipe) return { ok: false, message: '未知的制作配方。' };

  const consumed = consumeItemsFn(recipe.costs);
  if (!consumed.ok) return consumed;

  const p = state.player;
  const skResult = grantSkillXp(state, recipe.xpSkill || 'carpentry', 25);

  if (recipeId === 'rip-bandage') {
    grantItemFn('bandage', 3);
    return { ok: true, message: `手工裁切完成：获得「洁净绷带 ×3」（${recipe.xpSkill} Lv.${skResult.level}）。` };
  }
  if (recipeId === 'field-medkit') {
    grantItemFn('medkit', 1);
    return { ok: true, message: `组装完成：获得「小型急救包 ×1」，可用于重度创伤清创与缝合。` };
  }
  if (recipeId === 'purify-water') {
    grantItemFn('water', 2);
    return { ok: true, message: `净水过滤完成：获得「瓶装饮用水 ×2」。` };
  }
  if (recipeId === 'mod-spiked-weapon') {
    pz.weaponMods.spiked = true;
    const w = state.bag.find(i => i.equipped && ['knife', 'wrench'].includes(i.type));
    if (w) w.dur = Math.min(100, w.dur + 35);
    return { ok: true, message: `改装成功！主手武器已加装「狼牙倒刺」，近战挥砍伤害永久 +6 且恢复耐久！` };
  }
  if (recipeId === 'mod-electro-weapon') {
    pz.weaponMods.electro = true;
    const w = state.bag.find(i => i.equipped && ['knife', 'wrench'].includes(i.type));
    if (w) w.dur = Math.min(100, w.dur + 25);
    return { ok: true, message: `改装成功！主手武器已加装「高压脉冲电容」，命中感染体附加 +10 电弧伤害与麻痹减速！` };
  }
  if (recipeId === 'reinforce-coat') {
    pz.weaponMods.armorLining = true;
    const coat = state.bag.find(i => i.type === 'coat');
    if (coat) coat.dur = 100;
    return { ok: true, message: `改装成功！工作外套已嵌入「防咬复合钢片内衬」，感染体抓咬伤害减免 +25%！` };
  }
  if (recipeId === 'deploy-spike-trap') {
    pz.traps.push({
      id: 'trap-' + Date.now(),
      kind: 'spike',
      name: '钢刺拒马',
      x: Math.round(p.x * 10) / 10,
      z: Math.round(p.z * 10) / 10,
      hp: 140,
      maxHp: 140,
    });
    emitNoiseRipple(state, p.x, p.z, 14, '架设拒马敲击声');
    return { ok: true, message: `已在当前坐标 (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) 架设「钢刺拒马路障」，可刺穿并致残踩中的感染体！` };
  }
  if (recipeId === 'deploy-acoustic-decoy') {
    pz.traps.push({
      id: 'decoy-' + Date.now(),
      kind: 'decoy',
      name: '声学诱饵弹',
      x: Math.round(p.x * 10) / 10,
      z: Math.round(p.z * 10) / 10,
      hp: 60,
      maxHp: 60,
      timer: 14,
    });
    emitNoiseRipple(state, p.x, p.z, 48, '高频闹钟诱饵声');
    return { ok: true, message: `已投掷「声学闹钟诱饵弹」！高频蜂鸣正吸引 48 米内的尸群向诱饵聚拢！` };
  }
  if (recipeId === 'mod-suppressor') {
    pz.weaponMods.suppressor = true;
    return { ok: true, message: `改装成功！9mm 手枪已加装「机油滤芯消音器」，远程射击声波半径从 55m 降至 14m！` };
  }
  if (recipeId === 'reload-ammo') {
    pz.ammo = Math.min(pz.maxAmmo || 30, (pz.ammo || 0) + 10);
    return { ok: true, ammo: pz.ammo, message: `复装完成：压制了 10 发 9mm 手枪实弹（当前弹药 ${pz.ammo}/${pz.maxAmmo || 30}）。` };
  }
  if (recipeId === 'cook-hot-stew') {
    p.food = Math.min(100, (p.food ?? 70) + 38);
    p.water = Math.min(100, (p.water ?? 70) + 28);
    pz.bodyTemp = Math.min(37.2, (pz.bodyTemp || 36.5) + 1.2);
    pz.morale = Math.min(100, (pz.morale || 80) + 25);
    pz.stress = Math.max(0, (pz.stress || 20) - 25);
    return { ok: true, message: `享用了热气腾腾的「肉蔬浓汤」：饱食、水分与体温大幅回升，心理压抑一扫而空！` };
  }
  if (recipeId === 'plant-courtyard-crop') {
    const crop = {
      id: 'crop-' + Date.now(),
      name: '速生马铃薯菜畦 #' + ((pz.crops?.length || 0) + 1),
      x: Math.round((p.x + 1.8) * 10) / 10,
      z: Math.round((p.z + 1.2) * 10) / 10,
      growth: 100,
      watered: true,
    };
    pz.crops.push(crop);
    return { ok: true, crop, message: `已在 (${crop.x}, ${crop.z}) 开垦并灌溉「${crop.name}」，可随时收获新鲜食材！` };
  }
  return { ok: false, message: '未知配方效果。' };
}

export function triggerCampusMetaEvent(state, eventKind = 'airdrop') {
  const pz = ensurePzState(state);
  const p = state.player;
  if (eventKind === 'helicopter') {
    pz.metaEvent = { kind: 'helicopter', label: '🚁 搜救直升机低空盘旋（全区尸潮受惊迁徙）', timer: 25 };
    emitNoiseRipple(state, p.x + 12, p.z + 8, 68, '直升机螺旋桨轰鸣');
    return { ok: true, message: '【突发动态事件】一架搜救直升机掠过南生活区上空！68 米螺旋桨轰鸣惊动了全区尸群！' };
  }
  if (eventKind === 'airdrop') {
    const dropX = Math.round((p.x + 10) * 10) / 10;
    const dropZ = Math.round((p.z + 9) * 10) / 10;
    const drop = {
      id: 'drop-' + Date.now(),
      name: '军方空投补给箱 #' + Math.floor(10 + Math.random() * 89),
      x: dropX,
      z: dropZ,
      looted: false,
      items: ['medkit:1', 'food:3', 'water:3', 'battery:2', 'scrap:4'],
    };
    pz.airdrops.push(drop);
    pz.metaEvent = { kind: 'airdrop', label: `📦 ${drop.name} 已降落 (${dropX}, ${dropZ})`, timer: 40 };
    emitNoiseRipple(state, dropX, dropZ, 32, '空投信号弹破空声');
    return { ok: true, drop, message: `【军方空投】${drop.name} 已伞降至 (${dropX}, ${dropZ})！走近右键即可开启，小心其他 AI 智能体争抢！` };
  }
  if (eventKind === 'weather') {
    const order = ['clear', 'fog', 'rain', 'storm'];
    const idx = (order.indexOf(pz.weather || 'clear') + 1) % order.length;
    pz.weather = order[idx];
    const w = WEATHER_PRESETS[pz.weather];
    return { ok: true, weather: pz.weather, message: `【气象变化】校园天气转为「${w.name}」（气温 ${w.temp}°C，能见度 ${Math.round(w.visionMult * 100)}%，声波传播 ${Math.round(w.noiseDamp * 100)}%）。` };
  }
  return { ok: false, message: '未知动态事件。' };
}

export function lootAirdropCrate(state, dropId, grantItemFn) {
  const pz = ensurePzState(state);
  const drop = (pz.airdrops || []).find(d => d.id === dropId);
  if (!drop) return { ok: false, message: '未找到该空投补给箱。' };
  if (drop.looted) return { ok: false, message: '该空投补给箱已被搜刮一空。' };
  drop.looted = true;
  const gained = [];
  for (const spec of drop.items) {
    const [type, qtyStr] = spec.split(':');
    const qty = Number(qtyStr) || 1;
    if (grantItemFn(type, qty)) gained.push(`${type}:${qty}`);
  }
  grantSkillXp(state, 'scavenging', 35);
  return { ok: true, gained, message: `成功开启「${drop.name}」` };
}

export function barricadeBuilding(state, building, consumeScrapFn) {
  const pz = ensurePzState(state, [building]);
  const entry = pz.barricades[building.id] ||= { planks: 0, maxPlanks: 4, hp: 0, scavengedFloors: 0, maxFloors: building.floors || 6, cleared: false };
  const carpMult = 1 + ((pz.skills?.carpentry?.level || 1) - 1) * 0.2;
  const fullHp = Math.round(entry.maxPlanks * 80 * carpMult);
  const needsRepair = !!entry.needsRepair || (entry.planks > 0 && entry.hp < Math.round(entry.planks * 80 * carpMult));
  if (entry.planks >= entry.maxPlanks && !needsRepair) {
    return { ok: false, message: `${building.name || building.id} 一楼门窗已钉满 4 层防暴木板/钢板，固若金汤。` };
  }
  const used = consumeScrapFn(2);
  if (!used.ok) return used;
  const isRepairOnly = entry.planks >= entry.maxPlanks;
  if (!isRepairOnly) entry.planks += 1;
  entry.hp = isRepairOnly ? fullHp : Math.round(entry.planks * 80 * carpMult);
  entry.needsRepair = false;
  grantSkillXp(state, 'carpentry', 22);
  emitNoiseRipple(state, building.entrance[0], building.entrance[2], 22, '敲击声');
  return {
    ok: true,
    repaired: isRepairOnly || needsRepair,
    message: isRepairOnly
      ? `已消耗 2 份金属废料修复 ${building.name || building.id} 受损防暴门板（耐久恢复至 ${entry.hp}）。`
      : `叮当敲击！消耗 2 份金属废料加固了 ${building.name || building.id} 门窗（当前防线 ${entry.planks}/${entry.maxPlanks} 层 · 耐久 ${entry.hp}，木工经验 +22）。`,
  };
}

// 基地事件（最小版）：夜间或高噪音触发“尸群试探”，借现有噪音聚合引尸向安全屋；门板与拒马降低损失，事后需修理
export function triggerBaseHordeProbe(state, { safehouseId = 'dorm-08', safehousePos = { x: 60, z: 377 }, reason = 'night' } = {}) {
  const pz = ensurePzState(state);
  const noiseRes = emitNoiseRipple(state, safehousePos.x, safehousePos.z, 36, '尸群试探');
  const alertedCount = noiseRes.alertedCount || 0;
  const entry = pz.barricades[safehouseId] ||= { planks: 0, maxPlanks: 4, hp: 0, scavengedFloors: 0, maxFloors: 6, cleared: false };

  let pressure = 40 + alertedCount * 15;
  // 1. 安全屋附近拒马吸收部分冲击并损耗耐久
  const nearSpikes = (pz.traps || []).filter(tr => tr.kind === 'spike' && Math.hypot(tr.x - safehousePos.x, tr.z - safehousePos.z) <= 18 && tr.hp > 0);
  let spikeAbsorbed = 0;
  for (const sp of nearSpikes) {
    const absorb = Math.min(pressure * 0.4, 30);
    spikeAbsorbed += absorb;
    pressure -= absorb;
    sp.hp = Math.max(0, sp.hp - 35);
    sp.needsRepair = sp.hp < (sp.maxHp || 120);
  }
  pz.traps = (pz.traps || []).filter(tr => tr.kind !== 'spike' || tr.hp > 0);

  // 2. 安全屋门板承伤；无门板时产生防线突破损失
  let barricadeDamage = 0;
  let breachDamage = 0;
  if (entry.planks > 0 && entry.hp > 0) {
    barricadeDamage = Math.min(entry.hp, Math.round(pressure));
    entry.hp = Math.max(0, entry.hp - barricadeDamage);
    const carpMult = 1 + ((pz.skills?.carpentry?.level || 1) - 1) * 0.2;
    entry.planks = Math.max(0, Math.ceil(entry.hp / (80 * carpMult)));
    entry.needsRepair = true;
    pressure = Math.max(0, pressure - barricadeDamage);
  }
  if (pressure > 0 && entry.planks === 0) {
    breachDamage = Math.round(pressure * 0.35);
    entry.needsRepair = true;
  }

  pz.safehouse ||= { id: safehouseId, waterReserve: 60, maxWater: 100, foodReserve: 50, maxFood: 100, needsRepair: false };
  pz.safehouse.needsRepair = true;
  if (breachDamage > 0) {
    pz.safehouse.foodReserve = Math.max(0, (pz.safehouse.foodReserve ?? 50) - 10);
    pz.safehouse.waterReserve = Math.max(0, (pz.safehouse.waterReserve ?? 60) - 10);
  }
  pz.probeCooldown = 120;
  pz.metaEvent = {
    kind: 'horde_probe',
    label: `⚠️ 尸群试探安全屋（引来 ${alertedCount} 只 · 门板损 ${barricadeDamage} / 拒马挡 ${Math.round(spikeAbsorbed)} · 需修理）`,
    timer: 30,
  };
  pz.lastBaseProbe = {
    reason,
    safehouseId,
    alertedCount,
    spikeAbsorbed: Math.round(spikeAbsorbed),
    barricadeDamage,
    breachDamage,
    needsRepair: true,
  };
  return {
    ok: true,
    ...pz.lastBaseProbe,
    message: `【基地事件·尸群试探】${reason === 'noise' ? '持续高噪音' : '夜幕降临'}引来 ${alertedCount} 只感染体撞击安全屋！拒马吸收 ${Math.round(spikeAbsorbed)} 点冲击，门板受损 ${barricadeDamage} 点${breachDamage > 0 ? `，防线缺口造成 ${breachDamage} 点威胁损失` : '，防线成功守住'}（事件后需及时修理）。`,
  };
}

// 时间压力：食物/药品腐坏判定与每日演进
export function getConsumableEffectiveness(item) {
  if (!item) return { usable: false, mult: 0, degraded: false, reason: '物品不存在。' };
  const dur = item.dur ?? 100;
  if (item.type === 'food' && (item.spoiled || dur <= 0)) {
    return { usable: false, mult: 0, degraded: true, reason: '食物已腐坏变质，不可食用。' };
  }
  if ((item.type === 'medkit' || item.type === 'bandage') && (item.spoiled || dur <= 20)) {
    return { usable: true, mult: 0.5, degraded: true, reason: '药品受潮过期，疗效降至 50%。' };
  }
  return { usable: true, mult: 1.0, degraded: false, reason: '' };
}

export function advanceDailyTimePressure(state, daysAdvanced = 1) {
  const pz = ensurePzState(state);
  const days = Math.max(1, Math.floor(daysAdvanced));
  let spoiledFood = 0;
  let degradedMeds = 0;

  const decayList = (items = []) => {
    for (const it of items) {
      if (!it) continue;
      if (it.type === 'food') {
        const foodDecayPerDay = pz.safehouse?.powerOutage ? 50 : 34;
        it.dur = Math.max(0, (it.dur ?? 100) - foodDecayPerDay * days);
        if (it.dur <= 0) {
          it.spoiled = true;
          spoiledFood += it.qty || 1;
        }
      } else if (it.type === 'medkit' || it.type === 'bandage') {
        it.dur = Math.max(10, (it.dur ?? 100) - 20 * days);
        if (it.dur <= 20) {
          it.spoiled = true;
          degradedMeds += it.qty || 1;
        }
      }
    }
  };
  decayList(state.bag);
  for (const c of state.containers || []) decayList(c.items);

  const mods = getDifficultyMods(state);
  const pct = Math.round((mods.escalation - 1) * 100);
  const notice = `【封锁第 ${mods.day} 日演进】感染体伤害/探测增幅 +${pct}%（上限 +50%）` +
    (spoiledFood > 0 ? `；${spoiledFood} 份食物腐坏不可食用` : '') +
    (degradedMeds > 0 ? `；${degradedMeds} 份药品过期效用减半` : '') + '。';
  pz.dailyNotice = notice;
  if (Array.isArray(state.logs)) {
    state.logs.unshift({ at: Date.now(), text: notice });
    if (state.logs.length > 80) state.logs.length = 80;
  }
  return { ok: true, day: mods.day, escalation: mods.escalation, spoiledFood, degradedMeds, message: notice };
}

// 基地循环（最小闭环）：安全屋储水/食物消耗与补充 + 受损后必须修理
export function triggerUtilityOutage(state, kind = 'power') {
  const pz = ensurePzState(state);
  const sh = pz.safehouse ||= { id: 'dorm-08', waterReserve: 60, maxWater: 100, foodReserve: 50, maxFood: 100, generatorFuel: 60, maxFuel: 100, needsRepair: false, powerOutage: false, waterOutage: false };
  if (kind === 'power') {
    sh.generatorFuel = 0;
    sh.powerOutage = true;
    pz.powerGrid = 'outage';
    pz.powerOut = true;
    pz.metaEvent = { kind: 'power_outage', label: '⚡ 安全屋停电（夜间极暗 · 食物加速腐坏 · 需电池+废料修复）', timer: 30 };
    if (Array.isArray(state.logs)) state.logs.unshift({ at: Date.now(), text: '【停电事件】安全屋发电机燃料耗尽，照明中断且食物腐坏加速，需消耗通用电池×1 + 金属废料×1 修复。' });
    return { ok: true, kind: 'power', powerOutage: true };
  }
  sh.waterReserve = 0;
  sh.waterOutage = true;
  pz.waterGrid = 'dry';
  pz.metaEvent = { kind: 'water_outage', label: '🚰 安全屋停水（净水与水池中断 · 需废料修复管路）', timer: 30 };
  if (Array.isArray(state.logs)) state.logs.unshift({ at: Date.now(), text: '【停水事件】安全屋储水耗尽、管路干涸，室内净水与灌水暂停，需消耗金属废料×2 修复。' });
  return { ok: true, kind: 'water', waterOutage: true };
}

export function canUseSafehouseWater(state) {
  const pz = ensurePzState(state);
  if (pz.safehouse?.waterOutage) {
    return { ok: false, reason: '安全屋当前处于停水状态，管路干涸无法灌水，请先消耗金属废料修复供水！' };
  }
  return { ok: true };
}

export function repairUtilityOutage(state, kind, consumeItemsFn) {
  const pz = ensurePzState(state);
  const sh = pz.safehouse ||= { id: 'dorm-08', waterReserve: 60, maxWater: 100, foodReserve: 50, maxFood: 100, generatorFuel: 60, maxFuel: 100, needsRepair: false, powerOutage: false, waterOutage: false };
  const costs = kind === 'power'
    ? [{ type: 'battery', qty: 1 }, { type: 'scrap', qty: 1 }]
    : [{ type: 'scrap', qty: 2 }];
  const used = consumeItemsFn(costs);
  if (!used.ok) return used;
  if (kind === 'power') {
    sh.powerOutage = false;
    sh.generatorFuel = Math.max(sh.generatorFuel || 0, 60);
    pz.powerGrid = 'generator';
    pz.powerOut = false;
    return { ok: true, kind: 'power', generatorFuel: sh.generatorFuel, message: '已消耗通用电池×1 与金属废料×1 修复发电机，安全屋恢复供电（燃料 60%）。' };
  }
  sh.waterOutage = false;
  sh.waterReserve = Math.max(sh.waterReserve || 0, 50);
  pz.waterGrid = 'reserve';
  return { ok: true, kind: 'water', waterReserve: sh.waterReserve, message: '已消耗金属废料×2 修复供水管路，安全屋恢复储水与净水（储水 50%）。' };
}

export function consumeSafehouseDaily(state, days = 1) {
  const pz = ensurePzState(state);
  const sh = pz.safehouse ||= { id: 'dorm-08', waterReserve: 60, maxWater: 100, foodReserve: 50, maxFood: 100, generatorFuel: 60, maxFuel: 100, needsRepair: false, powerOutage: false, waterOutage: false };
  sh.waterReserve = Math.max(0, (sh.waterReserve ?? 60) - 15 * days);
  sh.foodReserve = Math.max(0, (sh.foodReserve ?? 50) - 12 * days);
  sh.generatorFuel = Math.max(0, (sh.generatorFuel ?? 60) - 20 * days);
  if (sh.generatorFuel <= 0 && !sh.powerOutage) triggerUtilityOutage(state, 'power');
  if (sh.waterReserve <= 0 && !sh.waterOutage) triggerUtilityOutage(state, 'water');
  const shortage = sh.waterReserve <= 0 || sh.foodReserve <= 0 || sh.generatorFuel <= 0;
  if (shortage && Array.isArray(state.logs)) {
    state.logs.unshift({ at: Date.now(), text: `【安全屋告急】储水 ${sh.waterReserve}% / 储粮 ${sh.foodReserve}% / 发电燃料 ${sh.generatorFuel}%，请尽快补给修复！` });
  }
  return { ok: true, waterReserve: sh.waterReserve, foodReserve: sh.foodReserve, generatorFuel: sh.generatorFuel, powerOutage: !!sh.powerOutage, waterOutage: !!sh.waterOutage, shortage };
}

// The register shares the HUD tally, not the position or distance of an actor.
export function countApproaching(pz) {
  let count = 0;
  for (const z of pz.zombies || []) {
    if (z.hp <= 0) continue;
    if (z.state === 'chase' || z.state === 'alert') count++;
  }
  return count;
}

// 第5轮 (1)：可读性“威胁与因果”面板数据汇总
export function computeThreatCausalSummary(state) {
  const pz = ensurePzState(state);
  const p = state.player || { x: 0, z: 0 };
  const lastRipple = (pz.noiseRipples || []).length ? pz.noiseRipples[pz.noiseRipples.length - 1] : null;
  const lastNoise = lastRipple
    ? { label: lastRipple.label || '声响', radius: Math.round(lastRipple.radius || 0) }
    : { label: '平静', radius: Math.round(pz.noiseLevel || 0) };
  let nearest = Infinity;
  for (const z of pz.zombies || []) {
    if (z.hp <= 0) continue;
    const d = Math.hypot((z.x ?? 0) - (p.x ?? 0), (z.z ?? 0) - (p.z ?? 0));
    if (d < nearest) nearest = d;
  }
  const woundCount = Object.values(pz.parts || {}).filter(pt => pt.wound && pt.wound !== 'none').length;
  return {
    lastNoise,
    approachingCount: countApproaching(pz),
    nearestZombieDist: Number.isFinite(nearest) ? Math.round(nearest * 10) / 10 : null,
    woundCount,
    infection: Math.round(p.infection || 0),
    permanentTrauma: pz.permanentTrauma || 0,
  };
}

// 第5轮 (2)：服务 NPC 最小日程（白天在岗 / 夜间休息）与林澈两步委托链
export function getNpcScheduleStatus(state, npcId = 'supply') {
  const pz = ensurePzState(state);
  const { isNight } = formatPzClock(pz);
  return isNight
    ? { npcId, onDuty: false, status: '夜间休息', scheduleText: '20:00–06:00 夜间休整（暂离岗位）' }
    : { npcId, onDuty: true, status: '白天在岗', scheduleText: '06:00–20:00 白天在岗值守' };
}

export function advanceNpcQuestScavenge(state, delta = 1) {
  const pz = ensurePzState(state);
  const q = pz.npcQuest ||= { id: 'linche-supply-chain', npcId: 'supply', npcName: '林澈', step: 1, scavengeCount: 0, scavengeTarget: 3, delivered: false, completed: false };
  if (q.completed || q.step !== 1) return { ok: true, quest: q, advanced: false };
  q.scavengeCount = Math.min(q.scavengeTarget, (q.scavengeCount || 0) + Math.max(1, delta));
  let advanced = false;
  if (q.scavengeCount >= q.scavengeTarget) {
    q.step = 2;
    advanced = true;
    if (Array.isArray(state.logs)) {
      state.logs.unshift({ at: Date.now(), text: '【委托推进】已完成林澈委托第 1 步（搜刮 3 次），请在白天向林澈交付补给！' });
    }
  }
  return { ok: true, quest: q, advanced };
}

export function deliverNpcQuestSupply(state, consumeItemFn, grantRewardFn) {
  const pz = ensurePzState(state);
  const q = pz.npcQuest ||= { id: 'linche-supply-chain', npcId: 'supply', npcName: '林澈', step: 1, scavengeCount: 0, scavengeTarget: 3, delivered: false, completed: false };
  if (q.completed) return { ok: false, message: '林澈的补给委托链已经全部完成。' };
  const sched = getNpcScheduleStatus(state, q.npcId);
  if (!sched.onDuty) return { ok: false, message: `${q.npcName}当前处于${sched.status}（20:00–06:00），请白天再交付补给。` };
  if (q.step < 2) return { ok: false, message: `请先完成第 1 步搜刮目标（当前 ${q.scavengeCount}/${q.scavengeTarget}）。` };
  const used = consumeItemFn();
  if (!used.ok) return used;
  if (grantRewardFn) grantRewardFn();
  q.delivered = true;
  q.completed = true;
  q.step = 3;
  adjustFactionReputation(state, 'camp', 20, '完成林澈补给委托链');
  if (Array.isArray(state.logs)) {
    state.logs.unshift({ at: Date.now(), text: '【委托完成】已向林澈交付补给，获得小型急救包×1、金属废料×3 与营地声望 +20！' });
  }
  return { ok: true, quest: q, message: '已向林澈交付补给，委托链全部完成！获得小型急救包×1、金属废料×3（营地声望 +20）。' };
}

// 第6轮 (1)：校区尸群按天/区域缓慢迁移 + 季节/天气对温度、饥饿与僵尸速度的影响
export const MIGRATION_ZONES = [
  { id: 'south_dorm', name: '南区宿舍群', x: 56, z: 382 },
  { id: 'dining_plaza', name: '南区食堂广场', x: -135, z: 432 },
  { id: 'clinic_yard', name: '校医院急诊院落', x: 185, z: 440 },
  { id: 'west_road', name: '西侧林荫大道', x: -58, z: 420 },
];

export function getSeasonWeatherMods(state) {
  const pz = ensurePzState(state);
  const day = pz.dayNumber || 7;
  const { isNight } = formatPzClock(pz);
  const w = WEATHER_PRESETS[pz.weather || 'clear'] || WEATHER_PRESETS.clear;
  let seasonId = 'early_autumn', seasonName = '早秋', nightTempPenalty = 0, hungerMult = 1.0, zombieSpeedMult = 1.0;
  if (day >= 25) {
    seasonId = 'early_winter'; seasonName = '初冬'; nightTempPenalty = 7; hungerMult = 1.25; zombieSpeedMult = 0.85;
  } else if (day >= 13) {
    seasonId = 'late_autumn'; seasonName = '深秋'; nightTempPenalty = 3.5; hungerMult = 1.12; zombieSpeedMult = 0.92;
  }
  if (w.id === 'storm' || w.id === 'rain') zombieSpeedMult = Math.round(zombieSpeedMult * 0.92 * 100) / 100;
  const effectiveTemp = Math.round((w.temp - (isNight ? nightTempPenalty : 0)) * 10) / 10;
  return { seasonId, seasonName, isNight, effectiveTemp, nightTempPenalty, hungerMult, zombieSpeedMult };
}

export function migrateCampusHordes(state, days = 1) {
  const pz = ensurePzState(state);
  const day = pz.dayNumber || 7;
  const zone = MIGRATION_ZONES[day % MIGRATION_ZONES.length];
  let shiftedCount = 0;
  const stepRatio = Math.min(0.45, 0.18 * Math.max(1, days));
  for (const zed of pz.zombies || []) {
    if (zed.hp <= 0 || zed.state === 'chase') continue;
    zed.homeX = Math.round(((zed.homeX ?? zed.x) + (zone.x - (zed.homeX ?? zed.x)) * stepRatio) * 10) / 10;
    zed.homeZ = Math.round(((zed.homeZ ?? zed.z) + (zone.z - (zed.homeZ ?? zed.z)) * stepRatio) * 10) / 10;
    if (zed.state === 'idle') {
      zed.targetX = zed.homeX;
      zed.targetZ = zed.homeZ;
    }
    shiftedCount++;
  }
  pz.worldMigration = { zoneId: zone.id, zoneName: zone.name, lastMigratedDay: day, shiftedCount };
  if (Array.isArray(state.logs)) {
    state.logs.unshift({ at: Date.now(), text: `【尸群迁徙】封锁第 ${day} 日，校区 ${shiftedCount} 只感染体正缓慢向「${zone.name}」方向聚集。` });
  }
  return { ok: true, ...pz.worldMigration };
}

// 第6轮 (2)：NPC 阵营最小声望系统（影响交易价格与服务可用性）
export function adjustFactionReputation(state, factionId = 'camp', delta = 0, reason = '') {
  const pz = ensurePzState(state);
  pz.factionRep ||= { camp: 0, raiders: 0 };
  const prev = pz.factionRep[factionId] ?? 0;
  const next = Math.max(-100, Math.min(100, prev + delta));
  pz.factionRep[factionId] = next;
  if (reason && Array.isArray(state.logs)) {
    state.logs.unshift({ at: Date.now(), text: `【阵营声望】${factionId === 'camp' ? '校园营地' : factionId}声望 ${delta >= 0 ? '+' : ''}${delta}（当前 ${next}，原因：${reason}）。` });
  }
  return { ok: true, factionId, prev, value: next };
}

export function getFactionTradeModifiers(state, factionId = 'camp') {
  const pz = ensurePzState(state);
  const rep = pz.factionRep?.[factionId] ?? 0;
  if (rep <= -20) {
    return { rep, tier: '敌对', priceMult: 1.35, serviceAvailable: false, reason: `营地声望过低 (${rep})，联络人拒绝提供交易与服务！` };
  }
  if (rep >= 20) {
    return { rep, tier: '友善', priceMult: 0.85, serviceAvailable: true, reason: '' };
  }
  return { rep, tier: '中立', priceMult: 1.0, serviceAvailable: true, reason: '' };
}

export function resupplySafehouse(state, kind, consumeItemFn) {
  const pz = ensurePzState(state);
  const sh = pz.safehouse ||= { id: 'dorm-08', waterReserve: 60, maxWater: 100, foodReserve: 50, maxFood: 100, needsRepair: false };
  if (kind !== 'water' && kind !== 'food') return { ok: false, message: '仅支持补充饮用水或食物。' };
  const used = consumeItemFn(kind, 1);
  if (!used.ok) return used;
  if (kind === 'water') sh.waterReserve = Math.min(sh.maxWater || 100, sh.waterReserve + 25);
  else sh.foodReserve = Math.min(sh.maxFood || 100, sh.foodReserve + 25);
  return { ok: true, waterReserve: sh.waterReserve, foodReserve: sh.foodReserve, message: `已向安全屋补充${kind === 'water' ? '储水 (+25)' : '储粮 (+25)'}。` };
}

export function canSafehouseRest(state) {
  const pz = ensurePzState(state);
  const shId = pz.safehouse?.id || 'dorm-08';
  const damaged = !!pz.safehouse?.needsRepair || !!pz.barricades?.[shId]?.needsRepair;
  if (damaged) {
    return { ok: false, reason: '安全屋门板在尸群试探中受损，必须先消耗金属废料修理防线后才能休整！' };
  }
  return { ok: true };
}

export function repairSafehouseDefenses(state, consumeScrapFn, building = { id: 'dorm-08', name: '宿舍 08', floors: 6, entrance: [60, 0, 377] }) {
  const pz = ensurePzState(state, [building]);
  const res = barricadeBuilding(state, building, consumeScrapFn);
  if (!res.ok) return res;
  for (const tr of pz.traps || []) {
    if (tr.kind === 'spike' && tr.hp < (tr.maxHp || 120)) {
      tr.hp = tr.maxHp || 120;
      tr.needsRepair = false;
    }
  }
  if (pz.safehouse) pz.safehouse.needsRepair = false;
  return { ...res, safehouseRepaired: true };
}

export function scavengeBuildingFloor(state, building, grantLootFn) {
  const pz = ensurePzState(state, [building]);
  const entry = pz.barricades[building.id] ||= { planks: 0, maxPlanks: 4, hp: 0, scavengedFloors: 0, maxFloors: building.floors || 6, cleared: false };
  if (entry.scavengedFloors >= entry.maxFloors) {
    return { ok: false, message: `${building.name || building.id} 全部 ${entry.maxFloors} 个楼层都已翻找完毕。` };
  }
  const nearZed = pz.zombies.find(z => z.hp > 0 && Math.hypot(z.x - building.entrance[0], z.z - building.entrance[2]) < 7);
  if (nearZed && entry.planks === 0) {
    return { ok: false, message: `门外游荡着「${nearZed.name}」！请先击退感染体或钉上防暴板再进入楼层搜刮。` };
  }
  entry.scavengedFloors += 1;
  const floorNum = entry.scavengedFloors;
  const table = BUILDING_LOOT_TABLE[building.type === 'dining' ? 'dining' : 'dormitory'];
  const gained = [];
  const scavBonus = ((pz.skills?.scavenging?.level || 1) - 1) * 0.08;
  let seed = (Date.now() ^ (floorNum * 2654435761)) >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  for (const row of table) {
    if (rand() <= Math.min(0.98, row.chance + scavBonus)) {
      const qty = row.min + Math.floor(rand() * (row.max - row.min + 1));
      if (grantLootFn(row.type, qty)) gained.push(`${row.type}:${qty}`);
    }
  }
  pz.fatigue = Math.min(100, (pz.fatigue || 0) + 4);
  grantSkillXp(state, 'scavenging', 20);
  emitNoiseRipple(state, building.entrance[0], building.entrance[2], 12, '室内翻箱倒柜声');
  return {
    ok: true,
    floor: floorNum,
    gained,
    message: `搜索了 ${building.name || building.id} 第 ${floorNum}/${entry.maxFloors} 层房间`,
  };
}

export function tickPzCampus(state, rpg, dt, isMoving, isFreeFn) {
  const pz = ensurePzState(state);
  const p = state.player;
  const core = rpg?.game?.state;
  if (!p || !core) return;

  // 1. Advance survival clock & weather thermoregulation
  pz.clockMinutes = (pz.clockMinutes ?? (16 * 60 + 42)) + dt * 0.8;
  if (typeof pz.lastShoveAt === "number") pz.lastShoveAt -= dt;
  if (typeof pz.lastSwingAt === "number") pz.lastSwingAt -= dt;
  if (typeof pz.lastDodgeAt === "number") pz.lastDodgeAt -= dt;
  if (typeof pz.invulnUntil === "number" && pz.invulnUntil > 0) pz.invulnUntil -= dt;
  if (pz.clockMinutes >= 1440) {
    pz.clockMinutes -= 1440;
    pz.dayNumber = (pz.dayNumber || 7) + 1;
    advanceDailyTimePressure(state, 1);
    consumeSafehouseDaily(state, 1);
    migrateCampusHordes(state, 1);
  }
  if (pz.metaEvent && pz.metaEvent.timer > 0) {
    pz.metaEvent.timer = Math.max(0, pz.metaEvent.timer - dt);
    if (pz.metaEvent.timer <= 0) pz.metaEvent = { kind: 'none', label: '街区平静', timer: 0 };
  }
  if ((pz.probeCooldown || 0) > 0) pz.probeCooldown = Math.max(0, pz.probeCooldown - dt);
  const clkNow = formatPzClock(pz);
  if ((pz.probeCooldown || 0) <= 0 && (pz.metaEvent?.kind === 'none' || !pz.metaEvent) && ((clkNow.isNight && (pz.noiseLevel || 0) >= 14) || (pz.noiseLevel || 0) >= 28)) {
    triggerBaseHordeProbe(state, { reason: (pz.noiseLevel || 0) >= 28 ? 'noise' : 'night' });
  }

  const w = WEATHER_PRESETS[pz.weather || 'clear'] || WEATHER_PRESETS.clear;
  const hasCoat = state.bag?.some(i => i.type === 'coat' && i.equipped);
  if (w.rain > 0) {
    pz.wetness = Math.min(100, (pz.wetness || 0) + dt * w.rain * (hasCoat ? 0.6 : 1.8));
  } else {
    pz.wetness = Math.max(0, (pz.wetness || 0) - dt * 0.9);
  }
  const seasonMods = getSeasonWeatherMods(state);
  const targetTemp = 36.8 - (seasonMods.effectiveTemp < 15 ? (15 - seasonMods.effectiveTemp) * (hasCoat ? 0.06 : 0.16) : 0) - (pz.wetness || 0) * 0.012;
  pz.bodyTemp = (pz.bodyTemp || 36.8) + (targetTemp - (pz.bodyTemp || 36.8)) * Math.min(1, dt * 0.5);

  // 2. Decay noise ripples & active acoustic decoy traps
  for (let i = pz.noiseRipples.length - 1; i >= 0; i--) {
    pz.noiseRipples[i].age += dt;
    if (pz.noiseRipples[i].age > 1.8) pz.noiseRipples.splice(i, 1);
  }
  for (let i = (pz.traps || []).length - 1; i >= 0; i--) {
    const tr = pz.traps[i];
    if (tr.kind === 'decoy') {
      tr.timer = (tr.timer ?? 10) - dt;
      if (Math.random() < dt * 1.5) emitNoiseRipple(state, tr.x, tr.z, 45, '声学诱饵蜂鸣');
      if (tr.timer <= 0) pz.traps.splice(i, 1);
    }
  }

  const sneakLvl = pz.skills?.sneak?.level || 1;
  const baseStance = STANCES[pz.stance || 'walk'] || STANCES.walk;
  const sneakNoiseFactor = pz.stance === 'sneak' ? Math.max(0.6, 1 - (sneakLvl - 1) * 0.07) : 1;
  const targetNoise = isMoving ? baseStance.noiseRadius * sneakNoiseFactor : 3.5;
  pz.noiseLevel = pz.noiseLevel + (targetNoise - pz.noiseLevel) * Math.min(1, dt * 3);

  if (isMoving && pz.stance === 'sneak') {
    grantSkillXp(state, 'sneak', dt * 2.5);
  }

  // 3. Bio-metabolism (difficulty + class negative trait)
  const clsBio = SURVIVOR_CLASSES[pz.survivorClass || 'medic'];
  const diffBio = getDifficultyMods(state);
  const traitNeedsMult = (clsBio?.needsMult || 1) * (diffBio?.needsMult || 1);
  const drainMult = (isMoving ? (pz.stance === 'sprint' ? 1.8 : 1.1) : 0.35) * traitNeedsMult;
  p.water = Math.max(0, (p.water ?? 72) - dt * 0.055 * drainMult);
  p.food = Math.max(0, (p.food ?? 67) - dt * 0.040 * drainMult * seasonMods.hungerMult);
  if (isMoving) {
    pz.fatigue = Math.min(100, (pz.fatigue || 0) + dt * (pz.stance === 'sprint' ? 0.14 : 0.04));
  } else {
    pz.fatigue = Math.max(0, (pz.fatigue || 0) - dt * 0.08);
  }

  // 4. Bleeding & Wound Infection tick
  let totalBleed = 0;
  for (const part of Object.values(pz.parts)) {
    if (part.wound !== 'none' && !part.bandaged) {
      const wt = WOUND_TYPES[part.wound] || WOUND_TYPES.scratch;
      totalBleed += wt.bleed;
      part.hp = Math.max(10, part.hp - wt.bleed * dt * 0.6);
      part.infection = Math.min(100, (part.infection || 0) + dt * 0.45);
    } else if (part.bandaged && part.hp < 100) {
      const healRate = 0.35 * (1 + ((pz.skills?.firstAid?.level || 1) - 1) * 0.15);
      part.hp = Math.min(100, part.hp + dt * healRate);
      if (part.hp >= 100) {
        part.wound = 'none';
        part.bandaged = false;
        part.splinted = false;
      }
    }
  }
  if (totalBleed > 0 && core.hp > 0) {
    core.hp = Math.max(0, core.hp - totalBleed * dt * 0.35);
    p.health = Math.round((core.hp / core.maxHp) * 100);
    if (core.hp <= 0 && !pz.knockoutPending) {
      pz.knockoutPending = { attacker: "失血过多", at: Date.now() };
    }
  }

  // 5. Campus Zombies AI (Continuous Shambling, Vision Cone Detection, Knockdown Pinning, Door Banging & Chase)
  let contact = false;
  let nearbyThreats = 0;
  const now = performance.now() / 1000;
  for (let zi = 0; zi < pz.zombies.length; zi++) {
    const zed = pz.zombies[zi];
    if (zed.hp <= 0) {
      zed.moving = false;
      if (zed.respawnAt && now >= zed.respawnAt) {
        zed.hp = zed.maxHp;
        zed.x = zed.homeX;
        zed.z = zed.homeZ;
        zed.state = 'idle';
        zed.crippled = false;
        zed.knockedDown = 0;
        zed.respawnAt = 0;
      }
      continue;
    }
    if (zed.attackCooldown > 0) zed.attackCooldown = Math.max(0, zed.attackCooldown - dt);
    if (zed.stunned > 0) zed.stunned = Math.max(0, zed.stunned - dt);

    const dist = Math.hypot(zed.x - p.x, zed.z - p.z);
    // PZ Stand-On-Downed-Zombie Pinning: if player stands on a knocked-down zombie (< 1.25m), it stays pinned!
    if ((zed.knockedDown || 0) > 0) {
      zed.moving = false;
      if (dist > 1.25) {
        zed.knockedDown = Math.max(0, zed.knockedDown - dt);
      }
      continue;
    }

    // Check Spike Trap collision
    for (let ti = (pz.traps || []).length - 1; ti >= 0; ti--) {
      const tr = pz.traps[ti];
      if (tr.kind === 'spike' && Math.hypot(zed.x - tr.x, zed.z - tr.z) <= 1.8) {
        zed.hp = Math.max(0, zed.hp - 55);
        zed.crippled = true;
        tr.hp -= 35;
        if (tr.hp <= 0) pz.traps.splice(ti, 1);
        if (zed.hp <= 0) {
          zed.state = 'dead';
          zed.moving = false;
          zed.respawnAt = now + 45;
          pz.kills = (pz.kills || 0) + 1;
        }
        break;
      }
    }
    if (zed.hp <= 0) continue;

    const diff = getDifficultyMods(state);
    const nightMods = getNightGameplayMods(state);
    pz.powerOut = diff.powerOut;
    const detectRange = 16.5 * baseStance.detectMult * (w.visionMult || 1) * nightMods.zombieDetectMult * diff.detectMult;
    // Zombies detect the player by sight (preferring front hemisphere of zombie's yaw) or hearing radius
    const toPlayerYaw = Math.atan2(p.x - zed.x, p.z - zed.z);
    const angleDiff = Math.abs(((toPlayerYaw - (zed.yaw || 0) + Math.PI) % (Math.PI * 2)) - Math.PI);
    const sightMult = angleDiff < 1.35 ? 1.0 : 0.48;

    if (dist <= detectRange * sightMult || dist <= pz.noiseLevel * 0.92) {
      zed.state = 'chase';
      zed.targetX = p.x;
      zed.targetZ = p.z;
    } else if (zed.state === 'chase' && dist > detectRange * 1.65) {
      // Lost line of sight: continue to last known player position ('alert')
      zed.state = 'alert';
    }

    if (dist < 22) nearbyThreats += (22 - dist) / 22;

    if ((zed.state === 'chase' || zed.state === 'alert') && !(zed.stunned > 0)) {
      const tx = zed.targetX ?? zed.homeX;
      const tz = zed.targetZ ?? zed.homeZ;
      const td = Math.hypot(tx - zed.x, tz - zed.z);
      if (td > 0.78) {
        const baseSpd = zed.kind === 'runner' ? 4.3 : zed.kind === 'brute' ? 2.3 : 2.95;
        const speed = (zed.crippled ? baseSpd * 0.42 : baseSpd) * seasonMods.zombieSpeedMult;
        const step = Math.min(td, speed * dt);
        const dirX = (tx - zed.x) / td;
        const dirZ = (tz - zed.z) / td;
        zed.yaw = lerpAngle(zed.yaw ?? 0, Math.atan2(dirX, dirZ), dt * 9.0);
        const nx = zed.x + dirX * step;
        const nz = zed.z + dirZ * step;
        // Check if blocked by a closed door in pz.doors
        const blockingDoor = (pz.doors || []).find(d => !d.open && Math.hypot(nx - d.x, nz - d.z) < 1.15);
        if (blockingDoor) {
          zed.moving = false;
          blockingDoor.hp = Math.max(0, (blockingDoor.hp ?? 100) - 18 * dt);
          if (Math.random() < dt * 2.0) emitNoiseRipple(state, blockingDoor.x, blockingDoor.z, 14, '丧尸撞门声');
          if (blockingDoor.hp <= 0) {
            blockingDoor.open = true;
            blockingDoor.hp = 40;
          }
        } else if (!isFreeFn || isFreeFn(nx, nz)) {
          zed.x = nx;
          zed.z = nz;
          zed.moving = true;
        } else if (isFreeFn && isFreeFn(nx, zed.z)) {
          zed.x = nx;
          zed.moving = true;
        } else if (isFreeFn && isFreeFn(zed.x, nz)) {
          zed.z = nz;
          zed.moving = true;
        } else {
          let steered = false;
          for (const angOff of [0.65, -0.65, 1.25, -1.25]) {
            const cA = Math.cos(angOff), sA = Math.sin(angOff);
            const sx = zed.x + (dirX * cA - dirZ * sA) * step;
            const sz = zed.z + (dirX * sA + dirZ * cA) * step;
            if (isFreeFn(sx, sz)) {
              zed.x = sx;
              zed.z = sz;
              zed.moving = true;
              steered = true;
              break;
            }
          }
          if (!steered) zed.moving = false;
        }
      } else {
        zed.moving = false;
        if (zed.state === 'alert') zed.state = 'idle';
      }
    } else if (zed.state === 'idle' && !(zed.stunned > 0)) {
      // Continuous PZ Shambler Wandering in idle state!
      zed.wanderTimer = (zed.wanderTimer ?? 0) - dt;
      if (zed.wanderTimer <= 0 || zed.wanderX === undefined) {
        const ang = (now * 0.73 + zi * 1.91) % (Math.PI * 2);
        const rad = 2.8 + (zi % 4) * 2.2;
        zed.wanderX = (zed.homeX ?? zed.x) + Math.cos(ang) * rad;
        zed.wanderZ = (zed.homeZ ?? zed.z) + Math.sin(ang) * rad;
        zed.wanderTimer = 3.2 + (zi % 5) * 1.1;
      }
      const wd = Math.hypot(zed.wanderX - zed.x, zed.wanderZ - zed.z);
      if (wd > 0.35) {
        const wSpd = zed.crippled ? 0.45 : 0.92;
        const step = Math.min(wd, wSpd * dt);
        const dx = (zed.wanderX - zed.x) / wd;
        const dz = (zed.wanderZ - zed.z) / wd;
        zed.yaw = lerpAngle(zed.yaw ?? 0, Math.atan2(dx, dz), dt * 5.5);
        const nx = zed.x + dx * step;
        const nz = zed.z + dz * step;
        if (!isFreeFn || isFreeFn(nx, nz)) {
          zed.x = nx;
          zed.z = nz;
          zed.moving = true;
        } else {
          zed.wanderTimer = 0;
          zed.moving = false;
        }
      } else {
        zed.moving = false;
      }
    }

    if (dist <= 1.88 && zed.attackCooldown <= 0 && !(zed.knockedDown > 0) && now >= (pz.invulnUntil || 0)) {
      zed.attackCooldown = 1.65;
      zed.yaw = lerpAngle(zed.yaw ?? 0, Math.atan2(p.x - zed.x, p.z - zed.z), 1);
      const rawDmg = zed.kind === 'brute' ? 14 : zed.kind === 'runner' ? 8 : 10;
      const stats = rpg.game.getCombatStats();
      const liningBonus = pz.weaponMods?.armorLining ? 0.25 : 0;
      const actualDmg = Math.max(3, Math.round(rawDmg * diff.dmgMult * (1 - Math.min(0.75, (stats.damageReduction || 0) + liningBonus))));
      if(core.hp>0) contact=true;
      core.hp = Math.max(0, core.hp - actualDmg);
      p.health = Math.round((core.hp / core.maxHp) * 100);
      pz.lastDamageAt = now;
      pz.lastHitAmount = actualDmg;
      if (core.hp <= 0 && !pz.knockoutPending) {
        pz.knockoutPending = { attacker: zed.name, dmg: actualDmg };
      }
      if (Math.random() < 0.22) {
        const pick = BODY_PARTS[Math.floor(Math.random() * BODY_PARTS.length)];
        const bp = pz.parts[pick.id];
        if (bp && bp.wound === 'none') {
          bp.wound = zed.kind === 'brute' ? 'laceration' : 'scratch';
          bp.bandaged = false;
          bp.hp = Math.max(25, bp.hp - 22);
        }
      }
    }
  }

  const targetPanic = Math.min(100, Math.round(nearbyThreats * 38));
  pz.panic = pz.panic + (targetPanic - pz.panic) * Math.min(1, dt * 2.5);

  // 5b. Vehicle sync & zombie ramming when driving
  if (pz.drivingVehicleId) {
    const veh = (pz.vehicles || []).find(v => v.id === pz.drivingVehicleId);
    if (veh && veh.fuel > 0 && veh.hp > 10) {
      veh.x = p.x;
      veh.z = p.z;
      if (isMoving) {
        veh.fuel = Math.max(0, veh.fuel - dt * 0.45);
        for (const zed of pz.zombies) {
          if (zed.hp > 0 && Math.hypot(zed.x - veh.x, zed.z - veh.z) <= 2.6) {
            zed.hp = Math.max(0, zed.hp - 85);
            zed.crippled = true;
            veh.hp = Math.max(10, veh.hp - 3);
            if (zed.hp <= 0) {
              zed.state = 'dead';
              zed.respawnAt = now + 50;
              pz.kills = (pz.kills || 0) + 1;
            }
          }
        }
      }
      if (veh.siren && Math.random() < dt * 1.5) emitNoiseRipple(state, veh.x, veh.z, 72, '车载防空警笛');
    } else {
      pz.drivingVehicleId = null;
    }
  }

  // 6. Rival AI Agents autonomous patrol, follower escort, smooth facing & zombie skirmish
  for (let ai = 0; ai < (pz.rivalAgents || []).length; ai++) {
    const ag = pz.rivalAgents[ai];
    if (ag.cooldown > 0) ag.cooldown = Math.max(0, ag.cooldown - dt);
    const ox = ag.x, oz = ag.z;
    if (ag.diplomacy === 'following') {
      const tx = p.x + 2.2, tz = p.z + 1.8;
      const pd = Math.hypot(tx - ag.x, tz - ag.z);
      if (pd > 2.4) {
        const dx = (tx - ag.x) / pd, dz = (tz - ag.z) / pd;
        ag.x += dx * 4.6 * dt;
        ag.z += dz * 4.6 * dt;
        ag.yaw = lerpAngle(ag.yaw ?? 0, Math.atan2(dx, dz), dt * 9.0);
      }
    }
    const nearestZed = pz.zombies
      .filter(z => z.hp > 0 && Math.hypot(z.x - ag.x, z.z - ag.z) < 18)
      .sort((a, b) => Math.hypot(a.x - ag.x, a.z - ag.z) - Math.hypot(b.x - ag.x, b.z - ag.z))[0];
    if (nearestZed) {
      const zd = Math.hypot(nearestZed.x - ag.x, nearestZed.z - ag.z);
      const dx = (nearestZed.x - ag.x) / (zd || 1), dz = (nearestZed.z - ag.z) / (zd || 1);
      ag.yaw = lerpAngle(ag.yaw ?? 0, Math.atan2(dx, dz), dt * 10.0);
      if (zd > 1.8 && ag.diplomacy !== 'following') {
        const nx = ag.x + dx * 3.6 * dt, nz = ag.z + dz * 3.6 * dt;
        if (!isFreeFn || isFreeFn(nx, nz)) { ag.x = nx; ag.z = nz; }
      } else if (zd <= 2.4 && ag.cooldown <= 0) {
        ag.cooldown = 1.1;
        nearestZed.hp = Math.max(0, nearestZed.hp - 24);
        if (nearestZed.hp <= 0) {
          nearestZed.state = 'dead';
          nearestZed.respawnAt = now + 45;
          ag.kills += 1;
        }
      }
    } else if (ag.diplomacy !== 'following') {
      // Autonomous patrol orbit around home sector
      ag.patrolPhase = (ag.patrolPhase ?? ai * 2.0) + dt * 0.42;
      const hx = ag.homeX ?? ag.x, hz = ag.homeZ ?? ag.z;
      const tx = hx + Math.cos(ag.patrolPhase) * 7.5;
      const tz = hz + Math.sin(ag.patrolPhase * 0.8) * 6.0;
      const td = Math.hypot(tx - ag.x, tz - ag.z);
      if (td > 0.3) {
        const dx = (tx - ag.x) / td, dz = (tz - ag.z) / td;
        const nx = ag.x + dx * 1.75 * dt, nz = ag.z + dz * 1.75 * dt;
        if (!isFreeFn || isFreeFn(nx, nz)) {
          ag.x = nx;
          ag.z = nz;
          ag.yaw = lerpAngle(ag.yaw ?? 0, Math.atan2(dx, dz), dt * 6.5);
        }
      }
    }
    ag.moving = Math.hypot(ag.x - ox, ag.z - oz) > 0.002;
  }
  return contact;
}


export function getAimedZombie(state, maxRange = 4.2) {
  const pz = ensurePzState(state);
  const p = state.player;
  if (!p) return null;
  const pYaw = p.yaw ?? 0;
  const fx = Math.sin(pYaw), fz = Math.cos(pYaw);
  const candidates = (pz.zombies || []).filter(z => z.hp > 0 && Math.hypot(z.x - p.x, z.z - p.z) <= maxRange);
  if (!candidates.length) return null;
  // Score candidates by alignment with facing angle & proximity to cursor/player
  let best = null, bestScore = -1e9;
  for (const z of candidates) {
    const dx = z.x - p.x, dz = z.z - p.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const align = (dx * fx + dz * fz) / dist; // -1..1
    const aimDist = (p.aimX !== undefined && p.aimZ !== undefined) ? Math.hypot(z.x - p.aimX, z.z - p.aimZ) : dist;
    // Strongly prefer zombies in front of the player (align > -0.25) or directly under the mouse aim cursor
    const score = align * 4.5 - dist * 0.65 - aimDist * 0.85;
    if (score > bestScore) {
      bestScore = score;
      best = z;
    }
  }
  return best;
}

export function performCampusShoveOrStomp(state, rpg, isFreeFn = null) {
  const pz = ensurePzState(state);
  const p = state.player;
  const now = performance.now() / 1000;
  if (now - (pz.lastShoveAt ?? -10) < 0.42) {
    return { ok: false, message: '推搡/踩踏动作冷却中，请保持步法节奏！' };
  }
  pz.lastShoveAt = now;

  // 1) Check for knocked-down zombie at feet (<= 2.4m) -> Perform PZ Head Stomp (Zero weapon wear!)
  const downed = (pz.zombies || [])
    .filter(z => z.hp > 0 && (z.knockedDown || 0) > 0 && Math.hypot(z.x - p.x, z.z - p.z) <= 2.4)
    .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];

  if (downed) {
    p.yaw = Math.atan2(downed.x - p.x, downed.z - p.z);
    const meleeLvl = pz.skills?.melee?.level || 1;
    const dmg = 38 + (meleeLvl - 1) * 7;
    downed.hp = Math.max(0, downed.hp - dmg);
    emitNoiseRipple(state, p.x, p.z, 7.5, '重踏颅骨声');
    grantSkillXp(state, 'melee', 16);
    if (downed.hp <= 0) {
      downed.state = 'dead';
      downed.knockedDown = 0;
      downed.respawnAt = now + 45;
      pz.kills = (pz.kills || 0) + 1;
      rpg?.game?.rewardWorldKill?.({ type: downed.kind, zone: 'outskirts', eventId: 'stomp-' + Date.now(), elite: downed.kind === 'brute', boss: false });
      rpg?.refresh?.();
      return { ok: true, mode: 'stomp', killed: true, target: downed, dmg, message: `靴底猛踏处决（-${dmg}，零武器磨损）！彻底踩碎了倒地的「${downed.name}」！` };
    }
    return { ok: true, mode: 'stomp', killed: false, target: downed, dmg, message: `重踏倒地的「${downed.name}」造成 ${dmg} 点钝击伤害（剩余 ${Math.ceil(downed.hp)} HP，站在其身上可阻止其爬起）！` };
  }

  // 2) Otherwise Shove / Push standing zombie within 2.85m -> Knockback + Knockdown!
  const target = getAimedZombie(state, 2.85);
  emitNoiseRipple(state, p.x, p.z, 6.0, '推搡肉搏声');
  if (!target) {
    return { ok: false, mode: 'shove', message: '向前猛推扑空！2.8 米内没有感染体（按住右键瞄准并配合 [空格] 可推倒近身感染体）。' };
  }

  const dx = target.x - p.x, dz = target.z - p.z;
  const dist = Math.hypot(dx, dz) || 1;
  p.yaw = Math.atan2(dx, dz);
  const pushDist = target.kind === 'brute' ? 0.95 : 1.75;
  const nx = target.x + (dx / dist) * pushDist;
  const nz = target.z + (dz / dist) * pushDist;
  if (!isFreeFn || isFreeFn(nx, nz)) {
    target.x = nx;
    target.z = nz;
  }
  target.knockedDown = target.kind === 'brute' ? 1.8 : 3.4;
  target.attackCooldown = 1.6;
  target.state = 'chase';
  target.targetX = p.x;
  target.targetZ = p.z;
  grantSkillXp(state, 'melee', 10);
  return {
    ok: true,
    mode: 'shove',
    killed: false,
    target,
    message: `双手猛力推翻了「${target.name}」（击退 ${pushDist}m 并推倒在地 ${target.knockedDown.toFixed(1)}s）！走上去按 [空格] 可直接踩踏处决！`,
  };
}

export function toggleCampusDoor(state, doorId = null) {
  const pz = ensurePzState(state);
  const p = state.player;
  const doors = pz.doors || (pz.doors = structuredClone(DEFAULT_WORLD_DOORS));
  let door = doorId ? doors.find(d => d.id === doorId) : null;
  if (!door && p) {
    door = doors
      .filter(d => Math.hypot(d.x - p.x, d.z - p.z) <= 4.2)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  }
  if (!door) return { ok: false, message: '附近 4 米内没有可开关的房门。' };
  door.open = !door.open;
  if (p) p.yaw = Math.atan2(door.x - p.x, door.z - p.z);
  emitNoiseRipple(state, door.x, door.z, 4.5, door.open ? '推门声' : '关门落锁声');
  return {
    ok: true,
    door,
    open: door.open,
    message: door.open
      ? `已推开「${door.name}」：室内外通道已打通，可直接步行走入或走出房间！`
      : `已关上「${door.name}」：已阻断门外感染体视线与行进路线！`,
  };
}

export function performCampusMeleeSwing(state, rpg) {
  const pz = ensurePzState(state);
  const p = state.player;
  const now = performance.now() / 1000;
  const eqWep = state.bag.find(i => i.equipped && ['knife', 'wrench', 'baton', 'shockbaton', 'steelblade', 'arcblade', 'rescuehook', 'pulsespear'].includes(i.type));
  const wProfile = eqWep?.type === 'wrench'
    ? { cd: 0.78, sta: 12, dmgMult: 1.32, kb: 0.85, stun: 0.65, label: '重锤猛击' }
    : eqWep?.type === 'knife'
    ? { cd: 0.42, sta: 6, dmgMult: 0.94, kb: 0.35, stun: 0.28, label: '快刀劈刺' }
    : { cd: 0.55, sta: 8, dmgMult: 1.0, kb: 0.45, stun: 0.35, label: '近战挥击' };
  if (now - (pz.lastSwingAt ?? -10) < wProfile.cd) {
    return { ok: false, message: '刚刚挥出武器，正在收招调整重心。' };
  }
  if ((p.stamina ?? 100) < wProfile.sta) {
    return { ok: false, message: `体力不足（需要 ${wProfile.sta} 耐力），请喘息片刻或后撤拉开距离！` };
  }
  pz.lastSwingAt = now;
  const stats = rpg.game.getCombatStats();
  const range = 4.2;
  const aimed = getAimedZombie(state, range);
  emitNoiseRipple(state, p.x, p.z, 9.5, '近战挥击声');

  if (!aimed) {
    return { ok: false, message: '挥空了！面前没有感染体（请面朝目标走近后再挥砍，或按 [空格] 推搡近身敌人）。' };
  }
  const live = [aimed];
  p.yaw = Math.atan2(aimed.x - p.x, aimed.z - p.z);

  let mult = 1.0 + ((pz.skills?.melee?.level || 1) - 1) * 0.08;
  if ((p.food ?? 70) < 25) mult *= 0.75;
  if ((pz.fatigue ?? 0) >= 70) mult *= 0.75;
  if (pz.parts?.rightArm?.wound && pz.parts.rightArm.wound !== 'none' && !pz.parts.rightArm.bandaged) mult *= 0.8;

  const modBonus = (pz.weaponMods?.spiked ? 6 : 0) + (pz.weaponMods?.electro ? 10 : 0);
  const dmg = Math.max(8, Math.round((stats.damage || 22) * mult * wProfile.dmgMult + modBonus));
  const target = live[0];
  p.stamina = Math.max(0, (p.stamina ?? 100) - wProfile.sta);
  if (rpg?.game?.state) rpg.game.state.energy = Math.max(0, (rpg.game.state.energy ?? 100) - wProfile.sta);
  target.hp = Math.max(0, target.hp - dmg);
  target.state = 'chase';
  target.targetX = p.x;
  target.targetZ = p.z;
  target.stunned = Math.max(target.stunned || 0, pz.weaponMods?.electro ? 1.6 : wProfile.stun);
  const kdx = target.x - p.x, kdz = target.z - p.z, klen = Math.hypot(kdx, kdz) || 1;
  target.x += (kdx / klen) * wProfile.kb;
  target.z += (kdz / klen) * wProfile.kb;
  pz.bloodDecals.push({ x: target.x, z: target.z, r: target.hp <= 0 ? 0.72 : 0.44 });
  if (pz.bloodDecals.length > 40) pz.bloodDecals.shift();

  grantSkillXp(state, 'melee', 18);

  const weaponRow = state.bag.find(i => i.equipped && ['knife', 'wrench', 'baton', 'shockbaton', 'steelblade', 'arcblade', 'rescuehook', 'pulsespear'].includes(i.type));
  if (weaponRow && weaponRow.dur > 5) {
    weaponRow.dur = Math.max(5, Math.round((weaponRow.dur - 0.6) * 10) / 10);
  }

  const modTag = pz.weaponMods?.electro ? ' [脉冲电弧麻痹]' : pz.weaponMods?.spiked ? ' [狼牙撕裂]' : '';

  if (target.hp <= 0) {
    target.state = 'dead';
    target.respawnAt = now + 45;
    pz.kills = (pz.kills || 0) + 1;
    grantSkillXp(state, 'melee', 25);
    rpg.game.rewardWorldKill({ type: target.kind, zone: 'outskirts', eventId: 'campus-zed-' + Date.now() + '-' + Math.random(), elite: target.kind === 'brute', boss: false });
    rpg.refresh();
    return { ok: true, killed: true, target, dmg, message: `致命一击（-${dmg}${modTag}）！击毙了「${target.name}」，搜出可用废料与配给券！` };
  }
  return { ok: true, killed: false, target, dmg, message: `挥武器重击「${target.name}」造成 ${dmg} 点伤害${modTag}（剩余生命 ${Math.ceil(target.hp)}/${target.maxHp}）！` };
}



export function performCampusDodgeRoll(state, moveDx = 0, moveDz = 0, isFreeFn = null) {
  const pz = ensurePzState(state);
  const p = state.player;
  const now = performance.now() / 1000;
  if (now - (pz.lastDodgeAt ?? -10) < 1.05) {
    return { ok: false, message: '翻滚闪避冷却中！' };
  }
  const dodgeCost = SURVIVOR_CLASSES[pz.survivorClass || "medic"]?.dodgeSta ?? 16;
  if ((p.stamina ?? 100) < dodgeCost) {
    return { ok: false, message: '体力不足，无法翻滚闪避！' };
  }
  pz.lastDodgeAt = now;
  pz.invulnUntil = now + 0.42;
  p.stamina = Math.max(0, (p.stamina ?? 100) - dodgeCost);
  let dx = moveDx, dz = moveDz;
  const len = Math.hypot(dx, dz);
  if (len > 1e-4) {
    dx /= len;
    dz /= len;
  } else {
    const y = p.yaw ?? 0;
    dx = Math.sin(y);
    dz = Math.cos(y);
  }
  p.yaw = Math.atan2(dx, dz);
  let moved = 0;
  for (let step = 0.4; step <= 3.2; step += 0.4) {
    const nx = p.x + dx * 0.4;
    const nz = p.z + dz * 0.4;
    if (!isFreeFn || isFreeFn(nx, nz)) {
      p.x = nx;
      p.z = nz;
      moved += 0.4;
    } else {
      break;
    }
  }
  emitNoiseRipple(state, p.x, p.z, 5.5, '战术翻滚声');
  return { ok: true, moved, message: `战术翻滚闪避（消耗 ${dodgeCost} 体力，获得 0.4s 无敌帧）！` };
}

export function fireCampusWeapon(state, rpg) {
  const pz = ensurePzState(state);
  const p = state.player;
  const nowS = performance.now() / 1000;
  if ((pz.reloadUntil || 0) > nowS) {
    return { ok: false, message: `正在更换 9mm 弹匣（剩余 ${(pz.reloadUntil - nowS).toFixed(1)} 秒）...` };
  }
  if ((pz.ammo || 0) <= 0) {
    return { ok: false, message: '备弹已耗尽！请按 [K] 在实训车间维修台复装 9mm 实弹。' };
  }
  if (pz.magAmmo === undefined) pz.magAmmo = Math.min(8, pz.ammo);
  if (pz.magAmmo <= 0) {
    pz.reloadUntil = nowS + 2.2;
    pz.magAmmo = Math.min(pz.magSize || 8, pz.ammo);
    emitNoiseRipple(state, p.x, p.z, 7.5, '手枪换弹金属声');
    return { ok: false, reloading: true, message: '弹匣打空！正在退匣换弹（耗时 2.2 秒，发出 7.5m 声响）...' };
  }
  pz.magAmmo -= 1;
  pz.ammo -= 1;
  const suppressed = !!pz.weaponMods?.suppressor;
  const noiseRad = suppressed ? 14 : 55;
  emitNoiseRipple(state, p.x, p.z, noiseRad, suppressed ? '微声手枪射击' : '9mm手枪轰鸣');

  const nightMods = getNightGameplayMods(state);
  const range = Math.round(18.5 * nightMods.playerRangeMult * 10) / 10;
  const target = getAimedZombie(state, range);

  if (!target) {
    const nightNote = nightMods.isNight && !nightMods.flashlightOn ? '（夜间黑暗导致有效射程缩至 ' + range + ' 米）' : '';
    return { ok: false, ammo: pz.ammo, range, aimMult: nightMods.playerAimMult, message: `开火击空！${range} 米射程内没有感染体${nightNote}（剩余弹药 ${pz.ammo} 发，枪声传出 ${noiseRad} 米）。` };
  }
  p.yaw = Math.atan2(target.x - p.x, target.z - p.z);
  const aimLvl = pz.skills?.aiming?.level || 1;
  const baseDmg = 52 + (aimLvl - 1) * 8;
  const panicPenalty = (pz.panic || 0) >= 60 ? 0.8 : 1.0;
  const dmg = Math.round(baseDmg * panicPenalty * nightMods.playerAimMult);
  target.hp = Math.max(0, target.hp - dmg);
  target.state = 'chase';
  target.targetX = p.x;
  target.targetZ = p.z;
  grantSkillXp(state, 'aiming', 22);

  const supTag = suppressed ? ' [消音精准点射]' : ' [9mm实弹轰击]';
  if (target.hp <= 0) {
    target.state = 'dead';
    target.looted = false;
    target.respawnAt = performance.now() / 1000 + 60;
    pz.kills = (pz.kills || 0) + 1;
    grantSkillXp(state, 'aiming', 25);
    rpg.game.rewardWorldKill({ type: target.kind, zone: 'outskirts', eventId: 'campus-shot-' + Date.now(), elite: target.kind === 'brute', boss: false });
    rpg.refresh();
    return { ok: true, killed: true, ammo: pz.ammo, target, dmg, message: `精准爆头（-${dmg}${supTag}）！远程击毙「${target.name}」（剩余弹药 ${pz.ammo} 发，右键尸骸可搜刮或焚烧）！` };
  }
  return { ok: true, killed: false, ammo: pz.ammo, target, dmg, message: `举枪射击命中「${target.name}」造成 ${dmg} 点伤害${supTag}（目标剩余 ${Math.ceil(target.hp)} HP，余弹 ${pz.ammo} 发）！` };
}

export function interactCampusVehicle(state, vehicleId, action = 'toggle_drive', consumeScrapFn = null) {
  const pz = ensurePzState(state);
  const veh = (pz.vehicles || []).find(v => v.id === vehicleId) || pz.vehicles?.[0];
  if (!veh) return { ok: false, message: '附近没有可用载具。' };

  if (action === 'toggle_drive') {
    if (pz.drivingVehicleId === veh.id) {
      pz.drivingVehicleId = null;
      return { ok: true, driving: false, vehicle: veh, message: `已熄火并离开「${veh.name}」，恢复徒步行动。` };
    }
    if (veh.hp <= 15 || veh.fuel <= 0) {
      return { ok: false, message: `「${veh.name}」引擎受损或燃油耗尽，请先维修或加注燃油！` };
    }
    pz.drivingVehicleId = veh.id;
    state.player.x = veh.x;
    state.player.z = veh.z;
    emitNoiseRipple(state, veh.x, veh.z, 26, '引擎点火轰鸣');
    return { ok: true, driving: true, vehicle: veh, message: `已进入并启动「${veh.name}」（油量 ${Math.round(veh.fuel)}% · 车况 ${Math.round(veh.hp)}%）：移速提升至 200%，可直接撞飞沿途感染体！` };
  }
  if (action === 'repair') {
    if (consumeScrapFn) {
      const used = consumeScrapFn(2);
      if (!used.ok) return used;
    }
    const mechLvl = pz.skills?.mechanics?.level || 1;
    veh.hp = Math.min(veh.maxHp, veh.hp + 25 + mechLvl * 5);
    veh.fuel = Math.min(veh.maxFuel, veh.fuel + 20);
    grantSkillXp(state, 'mechanics', 28);
    return { ok: true, vehicle: veh, message: `已完成「${veh.name}」引擎检修与电瓶维护（车况恢复至 ${Math.round(veh.hp)}%，油量 ${Math.round(veh.fuel)}%，机械经验 +28）！` };
  }
  if (action === 'siren') {
    veh.siren = !veh.siren;
    if (veh.siren) emitNoiseRipple(state, veh.x, veh.z, 72, '车载防空警笛');
    return { ok: true, siren: veh.siren, message: veh.siren ? `已拉响「${veh.name}」高分贝车载警笛（72 米全区聚尸声源）！` : `已关闭「${veh.name}」车载警笛。` };
  }
  return { ok: false, message: '未知的载具操作。' };
}

export function tendCampusCrop(state, cropId, grantItemFn) {
  const pz = ensurePzState(state);
  const crop = (pz.crops || []).find(c => c.id === cropId) || pz.crops?.[0];
  if (!crop) return { ok: false, message: '未找到该菜畦。' };
  if (crop.growth < 100) {
    crop.growth = 100;
    crop.watered = true;
    grantSkillXp(state, 'farming', 18);
    return { ok: true, harvested: false, message: `已为「${crop.name}」浇水施肥，作物已提前成熟（农耕经验 +18）！` };
  }
  crop.growth = 35;
  const farmLvl = pz.skills?.farming?.level || 1;
  const foodQty = 1 + Math.floor(farmLvl / 2);
  grantItemFn('food', foodQty);
  grantItemFn('bandage', 1);
  grantSkillXp(state, 'farming', 30);
  return { ok: true, harvested: true, message: `收获了成熟的「${crop.name}」：获得新鲜口粮 ×${foodQty}、止血草药敷料 ×1（农耕经验 +30）！` };
}

export function handleZombieCorpse(state, zedId, mode = 'loot', grantItemFn = () => true) {
  const pz = ensurePzState(state);
  const zed = pz.zombies.find(z => z.id === zedId) || pz.zombies.find(z => z.hp <= 0);
  if (!zed || zed.hp > 0) return { ok: false, message: '目标感染体尚未倒地。' };
  if (mode === 'burn') {
    zed.respawnAt = performance.now() / 1000 + 120;
    zed.burned = true;
    pz.morale = Math.min(100, (pz.morale || 80) + 6);
    return { ok: true, message: `已对「${zed.name}」尸骸进行火化防疫处理，消除了尸臭感染与假死复生隐患！` };
  }
  if (zed.looted) return { ok: false, message: '这具感染体尸骸已经被翻找过了。' };
  zed.looted = true;
  pz.ammo = Math.min(pz.maxAmmo || 30, (pz.ammo || 0) + 4);
  grantItemFn('scrap', 1);
  grantSkillXp(state, 'scavenging', 18);
  return { ok: true, message: `翻找了「${zed.name}」的随身遗物：搜出 9mm 备用弹药 ×4、金属废料 ×1！` };
}

export function createMcpBridge({
  getState,
  getRpg,
  getLayout,
  getVisibleDrops,
  moveTo,
  toggleStance,
  toggleFlashlight,
  shout,
  swing,
  fireWeapon,
  interactVehicle,
  tendCrop,
  handleCorpse,
  bandage,
  clinicalTreat,
  craftRecipe,
  triggerEvent,
  lootAirdrop,
  setAgentDiplomacy,
  barricade,
  scavengeFloor,
  enterBuilding,
  exitBuilding,
  interactIndoor,
  switchScene,
  walkToPortal,
  switchModelLod,
  shoveOrStomp,
  toggleDoor,
}) {
  return {
    protocolVersion: '2025-06-18',
    serverInfo: { name: 'campus-afterlight-pz-mcp', version: '3.0.0' },
    listTools() {
      return [
        { name: 'observe_surroundings', description: '获取受视野与听觉限制的角色体征、体温、天气、Moodles、可见尸群、空投箱、拒马陷阱与其他AI智能体状态' },
        { name: 'set_stance', description: '切换移动姿态 (sneak: 潜行静音, walk: 常速步行, sprint: 快速冲刺)' },
        { name: 'toggle_flashlight', description: '开关战术手电筒光锥 [F]（提升夜间与浓雾视野，但光线会吸引前方感染体）' },
        { name: 'move_to', description: '寻路前往校园指定坐标、空投箱或建筑入口' },
        { name: 'melee_swing', description: '挥舞主手武器攻击 4.2 米内的最近感染体' },
        { name: 'shout_lure', description: '大声呼喊制造 38 米声源波纹，引开或聚拢周围街区的尸群' },
        { name: 'bandage_wound', description: '使用洁净绷带包扎指定受伤部位 (head/torso/leftArm/rightArm/leftLeg/rightLeg)' },
        { name: 'clinical_treat', description: '执行深度临床处置 (mode: disinfect 清创消毒 / splint 夹板固定骨裂)' },
        { name: 'craft_recipe', description: '执行手工制作、武器改装或架设拒马陷阱/声学诱饵弹 (rip-bandage / field-medkit / mod-spiked-weapon / mod-electro-weapon / deploy-spike-trap / deploy-acoustic-decoy)' },
        { name: 'barricade_building', description: '消耗 2 份金属废料在建筑入口钉置防暴木板/钢板 (最多 4 层)' },
        { name: 'scavenge_building_floor', description: '进入已清理的宿舍或食堂逐层翻找罐头、饮用水与零件' },
        { name: 'loot_airdrop', description: '开启附近的军方空投补给箱获取高级急救包与口粮电池' },
        { name: 'set_agent_diplomacy', description: '与同局 AI 智能体交互 (follow: 招募跟随护卫 / ally: 结盟互助 / hostile: 宣战交火)' },
        { name: 'trigger_meta_event', description: '触发全图动态生存事件 (airdrop: 呼叫军方空投 / helicopter: 搜救直升机盘旋引尸 / weather: 切换气象)' },
        { name: 'fire_weapon', description: '使用 9mm 手枪远程射击 18.5 米内的感染体 [R]（受射击技能与消音器改装影响）' },
        { name: 'interact_vehicle', description: '驾驶、检修校园载具或拉响车载警笛 (toggle_drive / repair / siren)' },
        { name: 'tend_crop', description: '照料或收获营地速生菜畦与草药苗床' },
        { name: 'handle_corpse', description: '翻找倒地感染体尸骸获取弹药废料，或焚烧尸骸防疫 (loot / burn)' },
        { name: 'enter_building', description: '推门进入指定校园楼宇的 3D 剖面室内场景 (支持 1F-6F 楼层切换与室内探索)' },
        { name: 'exit_building', description: '推门离开当前 3D 室内场景，返回户外校园街道' },
        { name: 'interact_indoor_prop', description: '在 3D 室内场景中与家具设施交互 (翻找寝室衣柜/冷库、铁架床睡眠、盥洗池灌水、上下楼或出门)' },
        { name: 'switch_scene', description: '一键切换全校 12 大 3D 场景 (south_camp / central_lab / north_acad / west_stadium / outskirts / reactor / indoor_living / indoor_bathroom / indoor_cafeteria / indoor_clinic / indoor_workshop / indoor_library)' },
        { name: 'walk_to_portal', description: '寻路走向 10 处地图边界或建筑门廊并在抵达后自动交互切入目标场景' },
        { name: 'switch_model_lod', description: '切换全校 3D 模型包精度 (rebuilt: 默认分层剖面GLB / detail: 55.1MB全校高精度顶点色GLB / three_buildings: 1.98MB三主楼独立GLB)' },
        { name: 'shove_or_stomp', description: 'PZ 经典近身推搡与踩踏 [空格]：推翻近身站立感染体或重踏倒地感染体（零武器磨损）' },
        { name: 'toggle_door', description: '开关附近的 3D 物理房门 [E]，打通或阻断室内外无缝通行与丧尸视线' },
      ];
    },
    observe(agentId = 'player') {
      const s = getState();
      const rpg = getRpg();
      const pz = ensurePzState(s);
      const p = s.player;
      const clk = formatPzClock(pz);
      return {
        agentId,
        timestamp: Date.now(),
        environment: {
          day: clk.dayNumber,
          time: clk.timeStr,
          isNight: clk.isNight,
          weather: pz.weather,
          powerGrid: pz.powerGrid,
          waterGrid: pz.waterGrid,
          metaEvent: pz.metaEvent,
        },
        position: { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, zone: rpg?.zone || 'campus' },
        vitals: {
          hp: Math.ceil(rpg?.game?.state?.hp || p.health),
          maxHp: rpg?.game?.state?.maxHp || 100,
          stamina: Math.round(rpg?.game?.state?.energy || p.stamina),
          hunger: Math.round(100 - (p.food ?? 70)),
          thirst: Math.round(100 - (p.water ?? 75)),
          fatigue: Math.round(pz.fatigue || 0),
          panic: Math.round(pz.panic || 0),
          bodyTemp: Number((pz.bodyTemp || 36.8).toFixed(1)),
          wetness: Math.round(pz.wetness || 0),
          flashlightOn: !!pz.flashlightOn,
          stance: pz.stance,
          noiseRadius: Math.round(pz.noiseLevel || 6),
        },
        weaponMods: structuredClone(pz.weaponMods),
        skills: structuredClone(pz.skills),
        bodyParts: structuredClone(pz.parts),
        visibleZombies: pz.zombies
          .filter(z => z.hp > 0 && Math.hypot(z.x - p.x, z.z - p.z) <= 45)
          .map(z => ({ id: z.id, name: z.name, kind: z.kind, x: z.x, z: z.z, hp: z.hp, maxHp: z.maxHp, state: z.state, crippled: !!z.crippled, distance: Math.round(Math.hypot(z.x - p.x, z.z - p.z) * 10) / 10 })),
        ammo: pz.ammo ?? 16,
        drivingVehicleId: pz.drivingVehicleId || null,
        vehicles: structuredClone(pz.vehicles || []),
        crops: structuredClone(pz.crops || []),
        traps: structuredClone(pz.traps || []),
        airdrops: structuredClone(getVisibleDrops ? getVisibleDrops() : pz.airdrops || []),
        rivalAgents: (pz.rivalAgents || []).map(a => ({ ...a, distance: Math.round(Math.hypot(a.x - p.x, a.z - p.z) * 10) / 10 })),
        buildings: getLayout().buildings.map(b => ({
          id: b.id,
          type: b.type,
          entrance: b.entrance,
          distance: Math.round(Math.hypot(b.entrance[0] - p.x, b.entrance[2] - p.z) * 10) / 10,
          barricadePlanks: pz.barricades[b.id]?.planks || 0,
          scavengedFloors: pz.barricades[b.id]?.scavengedFloors || 0,
          maxFloors: b.floors,
        })),
      };
    },
    act(toolName, args = {}) {
      if (toolName === 'observe_surroundings') return { ok: true, observation: this.observe(args.agentId) };
      if (toolName === 'set_stance') return toggleStance(args.stance);
      if (toolName === 'toggle_flashlight') return toggleFlashlight ? toggleFlashlight() : { ok: false };
      if (toolName === 'move_to') { moveTo(Number(args.x), Number(args.z), args.label || 'MCP目标点'); return { ok: true, message: `开始移动至 (${args.x}, ${args.z})` }; }
      if (toolName === 'melee_swing') return swing();
      if (toolName === 'shout_lure') return shout();
      if (toolName === 'bandage_wound') return bandage(args.part || 'leftArm');
      if (toolName === 'clinical_treat') return clinicalTreat ? clinicalTreat(args.part || 'leftArm', args.mode || 'disinfect') : { ok: false };
      if (toolName === 'craft_recipe') return craftRecipe ? craftRecipe(args.recipeId || 'rip-bandage') : { ok: false };
      if (toolName === 'barricade_building') return barricade(args.buildingId || 'dorm-08');
      if (toolName === 'scavenge_building_floor') return scavengeFloor(args.buildingId || 'dorm-08');
      if (toolName === 'loot_airdrop') {
        if (!lootAirdrop) return { ok: false };
        if (!getVisibleDrops) return lootAirdrop(args.dropId || 'drop-1');
        const live = getVisibleDrops();
        const drop = args.dropId === undefined ? live[0] : live.find(d => d.id === args.dropId);
        return drop?.near ? lootAirdrop(drop.id) : { ok: false, message: '走近补给箱再开箱。' };
      }
      if (toolName === 'set_agent_diplomacy') return setAgentDiplomacy ? setAgentDiplomacy(args.agentId || 'agent-alpha', args.mode || 'following') : { ok: false };
      if (toolName === 'trigger_meta_event') {
        const result = triggerEvent ? triggerEvent(args.kind || 'airdrop') : { ok: false };
        // Keep the public landing report, not the private inventory row.
        return getVisibleDrops && result.drop ? { ok: result.ok, message: result.message } : result;
      }
      if (toolName === 'fire_weapon') return fireWeapon ? fireWeapon() : { ok: false };
      if (toolName === 'interact_vehicle') return interactVehicle ? interactVehicle(args.vehicleId || 'veh-ambulance', args.action || 'toggle_drive') : { ok: false };
      if (toolName === 'tend_crop') return tendCrop ? tendCrop(args.cropId || 'crop-1') : { ok: false };
      if (toolName === 'handle_corpse') return handleCorpse ? handleCorpse(args.zedId, args.mode || 'loot') : { ok: false };
      if (toolName === 'enter_building') return enterBuilding ? enterBuilding(args.buildingId || 'dorm-08', args.floor || 1, args.roomMode || 'auto') : { ok: false };
      if (toolName === 'exit_building') return exitBuilding ? exitBuilding() : { ok: false };
      if (toolName === 'interact_indoor_prop') return interactIndoor ? interactIndoor(args.propId || 'indoor-exit') : { ok: false };
      if (toolName === 'switch_scene') return switchScene ? switchScene(args.sceneId || 'south_camp') : { ok: false };
      if (toolName === 'walk_to_portal') return walkToPortal ? walkToPortal(args.portalId || 'edge-north-lab') : { ok: false };
      if (toolName === 'switch_model_lod') return switchModelLod ? switchModelLod(args.lod || 'rebuilt') : { ok: false };
      if (toolName === 'shove_or_stomp') return shoveOrStomp ? shoveOrStomp() : performCampusShoveOrStomp(getState(), getRpg());
      if (toolName === 'toggle_door') return toggleDoor ? toggleDoor(args.doorId) : toggleCampusDoor(getState(), args.doorId);
      return { ok: false, message: '未知的 MCP 工具指令: ' + toolName };
    },
  };
}
